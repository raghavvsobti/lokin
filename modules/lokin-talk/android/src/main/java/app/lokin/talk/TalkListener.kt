package app.lokin.talk

import android.app.Notification
import android.os.Build
import android.os.Bundle
import android.os.Parcelable
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

/**
 * Reads WhatsApp and Botim notifications, and nothing else. A call notification with a running timer
 * marks a call; when it goes away the call is over. A message notification from one person marks a text.
 * Message text is never read. Group chats are skipped.
 */
class TalkListener : NotificationListenerService() {
  private fun appOf(pkg: String): String? = when {
    pkg == "com.whatsapp" || pkg == "com.whatsapp.w4b" -> "whatsapp"
    pkg.startsWith("im.thebot") -> "botim"
    else -> null
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val app = appOf(sbn.packageName) ?: return
    try { posted(app, sbn) } catch (_: Exception) { }
  }

  override fun onNotificationRemoved(sbn: StatusBarNotification) {
    if (appOf(sbn.packageName) == null) return
    try { removed(sbn) } catch (_: Exception) { }
  }

  private fun posted(app: String, sbn: StatusBarNotification) {
    val n = sbn.notification
    val x = n.extras ?: return
    if (isCall(n, x)) {
      if (!Talk.opt(this, "apps")) return
      if (!ongoing(n, x)) return
      val name = callName(x) ?: return
      val start = if (x.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER) && n.`when` in 1..System.currentTimeMillis()) n.`when` else sbn.postTime
      val text = (x.getCharSequence(Notification.EXTRA_TEXT) ?: "").toString().lowercase()
      val a = active()
      val prev = a.optJSONObject(sbn.key)
      val o = JSONObject().put("app", app).put("name", name).put("start", prev?.optLong("start") ?: start).put("video", prev?.optBoolean("video") == true || text.contains("video"))
      a.put(sbn.key, o)
      save(a)
      return
    }
    if ((n.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
    if (n.category != Notification.CATEGORY_MESSAGE && x.getParcelableArray(Notification.EXTRA_MESSAGES) == null) return
    if (!Talk.opt(this, "apps")) return
    if (x.getBoolean("android.isGroupConversation") || x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE) != null) return
    val who = sender(x) ?: return
    val row = Talk.match(this, who, null) ?: return
    // One row per person, app and minute: WhatsApp posts the same chat again as messages arrive.
    val minute = sbn.postTime / 60_000L
    Talk.push(this, JSONObject().put("t", "text").put("key", "$app:${row.id}:$minute").put("app", app).put("pid", row.id).put("at", sbn.postTime))
  }

  private fun removed(sbn: StatusBarNotification) {
    val a = active()
    val o = a.optJSONObject(sbn.key) ?: return
    a.remove(sbn.key)
    save(a)
    val start = o.optLong("start")
    val dur = (System.currentTimeMillis() - start) / 1000L
    Talk.callEnded(this, "${o.optString("app")}:$start", o.optString("app"), o.optString("name"), null, start, dur, o.optBoolean("video"), null)
  }

  private fun isCall(n: Notification, x: Bundle): Boolean =
    n.category == Notification.CATEGORY_CALL || x.getInt("android.callType", 0) != 0

  /** Answered and running, not ringing. */
  private fun ongoing(n: Notification, x: Bundle): Boolean {
    if (x.getInt("android.callType", 0) == 2) return true
    if (x.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER)) return true
    val text = (x.getCharSequence(Notification.EXTRA_TEXT) ?: "").toString().lowercase()
    return (n.flags and Notification.FLAG_ONGOING_EVENT) != 0 && (text.contains("ongoing") || text.contains("on call") || text.contains("in call"))
  }

  private fun callName(x: Bundle): String? {
    if (Build.VERSION.SDK_INT >= 28) {
      @Suppress("DEPRECATION") val p = x.getParcelable<Parcelable>("android.callPerson") as? android.app.Person
      p?.name?.toString()?.takeIf { it.isNotBlank() }?.let { return it }
    }
    return x.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.takeIf { it.isNotBlank() }
  }

  private fun sender(x: Bundle): String? {
    val msgs = x.getParcelableArray(Notification.EXTRA_MESSAGES)
    val last = msgs?.lastOrNull() as? Bundle
    if (last != null) {
      if (Build.VERSION.SDK_INT >= 28) {
        @Suppress("DEPRECATION") val p = last.getParcelable<Parcelable>("sender_person") as? android.app.Person
        p?.name?.toString()?.takeIf { it.isNotBlank() }?.let { return it }
      }
      last.getCharSequence("sender")?.toString()?.takeIf { it.isNotBlank() }?.let { return it }
    }
    return x.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.takeIf { it.isNotBlank() }
  }

  private fun active(): JSONObject = try { JSONObject(Talk.prefs(this).getString("active", "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
  private fun save(o: JSONObject) { Talk.prefs(this).edit().putString("active", o.toString()).apply() }
}
