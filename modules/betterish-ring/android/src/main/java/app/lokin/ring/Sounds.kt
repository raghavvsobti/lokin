package app.lokin.ring

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * The phone's own sounds, for alarms that ring with one of their own. Android ties a sound to a
 * channel for good, so every sound in use gets its own channel.
 */
object Sounds {
  private const val PREVIEW_MS = 8000L
  private val KINDS = listOf("alarm" to RingtoneManager.TYPE_ALARM, "ringtone" to RingtoneManager.TYPE_RINGTONE, "notification" to RingtoneManager.TYPE_NOTIFICATION)

  private val main = Handler(Looper.getMainLooper())
  private var playing: Ringtone? = null

  private fun each(ctx: Context, type: Int, fn: (Uri, String) -> Unit) {
    try {
      val rm = RingtoneManager(ctx)
      rm.setType(type)
      rm.cursor.use { c ->
        while (c.moveToNext()) {
          val uri = rm.getRingtoneUri(c.position) ?: continue
          fn(uri, c.getString(RingtoneManager.TITLE_COLUMN_INDEX) ?: continue)
        }
      }
    } catch (_: Exception) { }
  }

  /** Every sound on the phone: its address, its name and which list it comes from. */
  fun list(ctx: Context): String {
    val out = JSONArray()
    val seen = HashSet<String>()
    for ((kind, type) in KINDS) each(ctx, type) { uri, name ->
      if (seen.add(uri.toString())) out.put(JSONObject().put("uri", uri.toString()).put("name", name).put("kind", kind))
    }
    return out.toString()
  }

  private fun opens(ctx: Context, uri: Uri): Boolean =
    try { ctx.contentResolver.openAssetFileDescriptor(uri, "r")?.use { true } ?: false } catch (_: Exception) { false }

  /**
   * The saved sound, if this phone still has it. Addresses differ from phone to phone, so after a move
   * the same name is looked up. Null means: ring with the phone's default.
   */
  private fun find(ctx: Context, saved: String, name: String): Uri? {
    val uri = Uri.parse(saved)
    var same: Uri? = null
    var byName: Uri? = null
    for ((_, type) in KINDS) each(ctx, type) { u, n ->
      if (u.toString() == saved && (name.isBlank() || n == name)) same = u
      if (byName == null && name.isNotBlank() && n == name) byName = u
    }
    val hit = same ?: byName ?: if (name.isBlank()) uri else null
    return hit?.takeIf { opens(ctx, it) }
  }

  /** The channel that plays this sound, made when needed. Null when there is no such sound here. */
  fun channel(ctx: Context, saved: String?, name: String?, ring: Boolean, vibrate: Boolean): String? {
    if (Build.VERSION.SDK_INT < 26 || saved.isNullOrBlank() || saved == "default") return null
    try {
      val label = name ?: ""
      val uri = find(ctx, saved, label) ?: return null
      val hash = UUID.nameUUIDFromBytes(uri.toString().toByteArray()).toString().replace("-", "").take(16)
      val id = "lokin-${if (ring) "ring" else "note"}-$hash-${if (vibrate) "v" else "n"}"
      val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (nm.getNotificationChannel(id) != null) return id
      val usage = if (ring) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION
      val aa = AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
      val title = (if (ring) "Alarm" else "Reminder") + (if (label.isBlank()) "" else ": $label") + (if (vibrate) "" else ", no vibration")
      nm.createNotificationChannel(NotificationChannel(id, title, NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(uri, aa)
        enableVibration(vibrate)
        if (vibrate) vibrationPattern = if (ring) longArrayOf(0, 900, 700, 900, 700) else longArrayOf(0, 250, 250, 250)
        if (ring) setBypassDnd(true)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      })
      return if (nm.getNotificationChannel(id) != null) id else null
    } catch (_: Exception) {
      return null
    }
  }

  /** Play a sound for a few seconds. An empty address plays the phone's default alarm. */
  fun preview(ctx: Context, uri: String, alarm: Boolean) = main.post {
    halt()
    try {
      val from = if (uri.isBlank() || uri == "default") RingtoneManager.getDefaultUri(if (alarm) RingtoneManager.TYPE_ALARM else RingtoneManager.TYPE_NOTIFICATION) else Uri.parse(uri)
      val r = RingtoneManager.getRingtone(ctx.applicationContext, from) ?: return@post
      r.audioAttributes = AudioAttributes.Builder().setUsage(if (alarm) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
      playing = r
      r.play()
      main.postDelayed({ if (playing === r) halt() }, PREVIEW_MS)
    } catch (_: Exception) { }
  }

  fun stop() = main.post { halt() }

  private fun halt() {
    try { playing?.stop() } catch (_: Exception) { }
    playing = null
  }
}
