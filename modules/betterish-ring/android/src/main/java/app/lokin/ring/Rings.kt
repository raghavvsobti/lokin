package app.lokin.ring

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Planned rings live in one list on the phone. Only the soonest is handed to Android at a time, as an
 * alarm clock, so it survives Doze. When it fires the next one is set. A reboot sets it again.
 */
object Rings {
  private const val PREFS = "lokin_ring"
  const val CH = "lokin-ring-v1"
  const val CH_NOVIB = "lokin-ring-novib-v1"
  const val NOTE_ID = 7071
  private const val RING_MS = 10 * 60_000L

  fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun list(ctx: Context): MutableList<JSONObject> {
    val arr = try { JSONArray(prefs(ctx).getString("rings", "[]")) } catch (_: Exception) { JSONArray() }
    return (0 until arr.length()).map { arr.getJSONObject(it) }.toMutableList()
  }

  fun save(ctx: Context, l: List<JSONObject>) {
    val arr = JSONArray()
    l.sortedBy { it.optLong("at") }.forEach { arr.put(it) }
    prefs(ctx).edit().putString("rings", arr.toString()).apply()
  }

  /** Replace the planned rings with the app's new plan. Snoozes keep running. */
  @Synchronized
  fun replace(ctx: Context, json: String) {
    val now = System.currentTimeMillis()
    val incoming = try { JSONArray(json) } catch (_: Exception) { JSONArray() }
    val keep = list(ctx).filter { it.optBoolean("snoozed") && it.optLong("at") > now }
    val next = keep.toMutableList()
    for (i in 0 until incoming.length()) { val o = incoming.getJSONObject(i); if (o.optLong("at") > now) next.add(o) }
    save(ctx, next.take(400))
    arm(ctx)
  }

  @Synchronized
  fun add(ctx: Context, o: JSONObject) { val l = list(ctx); l.add(o); save(ctx, l); arm(ctx) }

  private fun pi(ctx: Context): PendingIntent {
    val i = Intent(ctx, RingReceiver::class.java).setAction("app.lokin.ring.FIRE")
    return PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  /** Hand the soonest ring to Android, or clear it when there is none. */
  fun arm(ctx: Context) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val now = System.currentTimeMillis()
    val next = list(ctx).filter { it.optLong("at") > now - 60_000 }.minByOrNull { it.optLong("at") }
    if (next == null) { am.cancel(pi(ctx)); return }
    val at = maxOf(next.optLong("at"), now + 1000)
    val show = PendingIntent.getActivity(ctx, 2, ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent(), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    try {
      am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pi(ctx))
    } catch (_: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(ctx))
    }
  }

  /** Rings that are due now. They leave the list. */
  @Synchronized
  fun takeDue(ctx: Context): List<JSONObject> {
    val now = System.currentTimeMillis()
    val l = list(ctx)
    val due = l.filter { it.optLong("at") <= now + 2000 }
    save(ctx, l.filter { it.optLong("at") > now + 2000 })
    // A ring missed by more than 30 minutes (phone off) is old news.
    return due.filter { now - it.optLong("at") < 30 * 60_000L }
  }

  fun channels(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    val aa = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    for ((id, vib) in listOf(CH to true, CH_NOVIB to false)) {
      if (nm.getNotificationChannel(id) != null) continue
      nm.createNotificationChannel(NotificationChannel(id, if (vib) "Alarms ringing" else "Alarms ringing, no vibration", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "The full screen ring for alarms"
        setSound(sound, aa)
        enableVibration(vib)
        if (vib) vibrationPattern = longArrayOf(0, 900, 700, 900, 700)
        setBypassDnd(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      })
    }
  }

  fun extras(i: Intent, o: JSONObject): Intent = i
    .putExtra("id", o.optString("id")).putExtra("title", o.optString("title")).putExtra("body", o.optString("body"))
    .putExtra("url", o.optString("url")).putExtra("vibrate", o.optBoolean("vibrate", true))
    .putExtra("snoozeMin", o.optInt("snoozeMin", 5)).putExtra("snoozeLeft", o.optInt("snoozeLeft", 0))
    .putExtra("topic", o.optString("topic")).putExtra("line", o.optString("line")).putExtra("used", o.optInt("used", 0))
    .putExtra("sound", o.optString("sound")).putExtra("soundName", o.optString("soundName"))

  /** One line under the title: the roast after a snooze, else the alarm's own line, else one for what it is for. */
  private fun said(ctx: Context, o: JSONObject): String {
    val topic = o.optString("topic").ifBlank { "general" }
    return RingStyle.roast(ctx, topic, o.optInt("used", 0)) ?: o.optString("line").ifBlank { null }
      ?: RingStyle.quote(ctx, topic).ifBlank { null } ?: o.optString("body").ifBlank { "Betterish is calling" }
  }

  /** Start ringing: a loud, repeating notification that opens the ring screen over everything. */
  fun ring(ctx: Context, o: JSONObject) {
    channels(ctx)
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val screen = extras(Intent(ctx, RingActivity::class.java), o).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
    val full = PendingIntent.getActivity(ctx, 3, screen, flags)
    val stop = PendingIntent.getBroadcast(ctx, 4, extras(Intent(ctx, RingAction::class.java).setAction("stop"), o), flags)
    val snooze = PendingIntent.getBroadcast(ctx, 5, extras(Intent(ctx, RingAction::class.java).setAction("snooze"), o), flags)
    val icon = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName).takeIf { it != 0 } ?: ctx.applicationInfo.icon
    val vib = o.optBoolean("vibrate", true)
    val ch = Sounds.channel(ctx, o.optString("sound"), o.optString("soundName"), true, vib) ?: if (vib) CH else CH_NOVIB
    val b = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, ch) else @Suppress("DEPRECATION") Notification.Builder(ctx))
      .setSmallIcon(icon)
      .setContentTitle(o.optString("title").ifBlank { "Alarm" })
      .setContentText(said(ctx, o))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setContentIntent(full)
      .setFullScreenIntent(full, true)
      .addAction(Notification.Action.Builder(null, "Stop", stop).build())
    if (o.optInt("snoozeLeft", 0) > 0) b.addAction(Notification.Action.Builder(null, "Snooze ${o.optInt("snoozeMin", 5)} min", snooze).build())
    if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(RING_MS)
    val n = b.build()
    n.flags = n.flags or Notification.FLAG_INSISTENT
    try { nm.notify(NOTE_ID, n) } catch (_: SecurityException) { }
    // Opening the screen straight away works when the phone is idle; otherwise the notification shows it.
    try { ctx.startActivity(screen) } catch (_: Exception) { }
  }

  fun stop(ctx: Context) {
    (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTE_ID)
  }

  fun snooze(ctx: Context, i: Intent) {
    stop(ctx)
    val left = i.getIntExtra("snoozeLeft", 0)
    if (left <= 0) return
    val gap = i.getIntExtra("snoozeMin", 5)
    add(ctx, JSONObject()
      .put("id", "${i.getStringExtra("id")}+snooze").put("at", System.currentTimeMillis() + gap * 60_000L)
      .put("title", i.getStringExtra("title")).put("body", i.getStringExtra("body")).put("url", i.getStringExtra("url"))
      .put("vibrate", i.getBooleanExtra("vibrate", true)).put("snoozeMin", gap).put("snoozeLeft", left - 1).put("snoozed", true)
      .put("topic", i.getStringExtra("topic") ?: "").put("line", i.getStringExtra("line") ?: "").put("used", i.getIntExtra("used", 0) + 1)
      .put("sound", i.getStringExtra("sound") ?: "").put("soundName", i.getStringExtra("soundName") ?: ""))
  }
}
