package app.lokin.talk

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Shared state for the parts that run while Betterish is closed: the Squad roster, the switches,
 * the queue of things seen, and the notifications. Everything stays on the phone.
 */
object Talk {
  private const val PREFS = "lokin_talk"
  private const val CHANNEL = "lokin-talk"
  private const val MAX_QUEUE = 500

  fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /* ---------- matching (same rules as src/features/squad/talk-match.ts) ---------- */

  fun norm(s: String?): String {
    if (s == null) return ""
    val b = StringBuilder()
    for (ch in s.lowercase()) b.append(if (Character.isLetterOrDigit(ch)) ch else ' ')
    return b.toString().trim().replace(Regex("\\s+"), " ")
  }

  fun digits(s: String?): String = s?.filter { it.isDigit() } ?: ""
  fun last9(s: String?): String { val d = digits(s); return if (d.length > 9) d.substring(d.length - 9) else d }

  /** A name that is only a phone number, as WhatsApp shows unsaved people. */
  fun isNumber(s: String?): Boolean { if (s == null) return false; val t = s.replace(Regex("[\\s+()\\-.]"), ""); return t.length >= 7 && t.all { it.isDigit() } }

  data class Row(val id: String, val name: String, val names: List<String>, val phones: List<String>)

  fun roster(ctx: Context): List<Row> {
    val raw = prefs(ctx).getString("roster", "[]") ?: "[]"
    val arr = try { JSONArray(raw) } catch (_: Exception) { JSONArray() }
    return (0 until arr.length()).map { i ->
      val o = arr.getJSONObject(i)
      Row(o.getString("id"), o.optString("name"), list(o.optJSONArray("names")), list(o.optJSONArray("phones")))
    }
  }

  private fun list(a: JSONArray?): List<String> = if (a == null) emptyList() else (0 until a.length()).map { a.getString(it) }

  /** The Squad person this name or number belongs to, or null. */
  fun match(ctx: Context, name: String?, phone: String?): Row? {
    val rows = roster(ctx)
    val p = last9(phone ?: if (isNumber(name)) name else null)
    if (p.length >= 7) rows.firstOrNull { r -> r.phones.contains(p) }?.let { return it }
    if (isNumber(name)) return null
    val n = norm(name)
    if (n.isEmpty()) return null
    rows.firstOrNull { r -> r.names.contains(n) }?.let { return it }
    val near = rows.filter { r -> r.names.any { a -> a.isNotEmpty() && (n.startsWith("$a ") || a.startsWith("$n ")) } }
    return if (near.size == 1) near[0] else null
  }

  /* ---------- switches ---------- */

  fun opt(ctx: Context, key: String): Boolean {
    val raw = prefs(ctx).getString("options", "{}") ?: "{}"
    return try { JSONObject(raw).optBoolean(key, false) } catch (_: Exception) { false }
  }

  /* ---------- queue ---------- */

  @Synchronized
  fun push(ctx: Context, e: JSONObject) {
    val p = prefs(ctx)
    val arr = try { JSONArray(p.getString("queue", "[]")) } catch (_: Exception) { JSONArray() }
    val key = e.optString("key")
    for (i in 0 until arr.length()) if (arr.getJSONObject(i).optString("key") == key) return
    arr.put(e)
    val out = if (arr.length() > MAX_QUEUE) JSONArray().also { n -> for (i in arr.length() - MAX_QUEUE until arr.length()) n.put(arr.get(i)) } else arr
    p.edit().putString("queue", out.toString()).apply()
  }

  @Synchronized
  fun drain(ctx: Context): String {
    val p = prefs(ctx)
    val s = p.getString("queue", "[]") ?: "[]"
    p.edit().putString("queue", "[]").apply()
    return s
  }

  fun skips(ctx: Context): Set<String> = prefs(ctx).getStringSet("skips", emptySet()) ?: emptySet()
  fun addSkip(ctx: Context, key: String) { val p = prefs(ctx); p.edit().putStringSet("skips", skips(ctx) + key).apply() }
  private fun asked(ctx: Context): Set<String> = prefs(ctx).getStringSet("asked", emptySet()) ?: emptySet()

  /* ---------- after a call ---------- */

  /**
   * A call ended. A Squad person: queue it and ask for a note. A saved contact outside Squad, a minute or
   * longer: queue it and ask once whether to add them. Anyone else: nothing is kept.
   */
  fun callEnded(ctx: Context, key: String, app: String, name: String?, phone: String?, startMs: Long, durSec: Long, video: Boolean, dir: String?) {
    if (durSec < 5) return
    val row = match(ctx, name, phone)
    val e = JSONObject().put("t", "call").put("key", key).put("app", app).put("at", startMs).put("dur", durSec)
    if (video) e.put("video", true)
    if (dir != null) e.put("dir", dir)
    if (row != null) {
      e.put("pid", row.id).put("name", row.name)
      push(ctx, e)
      notify(ctx, key.hashCode(), "You spoke with ${first(row.name)} for ${mins(durSec)}", "Add a note to the log?",
        "betterish://Person?id=${Uri.encode(row.id)}&call=${Uri.encode(key)}", null)
      return
    }
    if (!opt(ctx, "suggest") || durSec < 60 || name.isNullOrBlank() || isNumber(name)) return
    val sk = suggestKey(name, phone)
    e.put("name", name)
    if (phone != null) e.put("phone", phone)
    push(ctx, e)
    if (skips(ctx).contains(sk) || asked(ctx).contains(sk)) return
    prefs(ctx).edit().putStringSet("asked", asked(ctx) + sk).apply()
    notify(ctx, sk.hashCode(), "You spoke with ${name.trim()} for ${mins(durSec)}", "Add ${first(name)} to Squad?",
      "betterish://People?suggest=${Uri.encode(sk)}", sk)
  }

  /** Same key as `suggestKey` in talk-match.ts. */
  fun suggestKey(name: String?, phone: String?): String { val p = last9(phone); return if (p.length >= 7) "p:$p" else "n:${norm(name)}" }

  private fun first(name: String): String = name.trim().split(Regex("\\s+")).firstOrNull() ?: name

  fun mins(sec: Long): String = when {
    sec < 60 -> "$sec sec"
    sec < 3600 -> "${(sec + 30) / 60} min"
    else -> { val h = sec / 3600; val m = (sec % 3600 + 30) / 60; if (m == 0L) "$h h" else "$h h $m min" }
  }

  private fun notify(ctx: Context, id: Int, title: String, body: String, url: String, skipKey: String?) {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "After a call", NotificationManager.IMPORTANCE_DEFAULT).apply {
        description = "Asks for a note after you talk to someone in Squad"
      })
    }
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(ctx.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val tap = PendingIntent.getActivity(ctx, id, open, flags)
    val icon = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName).takeIf { it != 0 } ?: ctx.applicationInfo.icon
    val b = (if (Build.VERSION.SDK_INT >= 26) android.app.Notification.Builder(ctx, CHANNEL) else @Suppress("DEPRECATION") android.app.Notification.Builder(ctx))
      .setSmallIcon(icon).setContentTitle(title).setContentText(body).setContentIntent(tap).setAutoCancel(true)
    if (skipKey != null) {
      b.addAction(android.app.Notification.Action.Builder(null, "Add to Squad", tap).build())
      val nn = Intent(ctx, NotNowReceiver::class.java).putExtra("key", skipKey).putExtra("id", id)
      b.addAction(android.app.Notification.Action.Builder(null, "Not now", PendingIntent.getBroadcast(ctx, id, nn, flags)).build())
    } else {
      b.addAction(android.app.Notification.Action.Builder(null, "Add a note", tap).build())
    }
    try { nm.notify(id, b.build()) } catch (_: SecurityException) { }
  }
}
