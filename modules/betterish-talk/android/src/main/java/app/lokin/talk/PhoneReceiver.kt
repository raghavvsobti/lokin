package app.lokin.talk

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.provider.CallLog
import android.telephony.TelephonyManager

/** A phone call ended: read the newest call log row and hand it to `Talk.callEnded`. */
class PhoneReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
    val p = Talk.prefs(ctx)
    val was = p.getString("phoneState", TelephonyManager.EXTRA_STATE_IDLE)
    p.edit().putString("phoneState", state).apply()
    if (state != TelephonyManager.EXTRA_STATE_IDLE || was != TelephonyManager.EXTRA_STATE_OFFHOOK) return
    if (!Talk.opt(ctx, "calls")) return
    if (ctx.checkSelfPermission(Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return
    val done = goAsync()
    // The phone writes the call log row a moment after the call ends.
    Handler(Looper.getMainLooper()).postDelayed({
      try { latest(ctx) } catch (_: Exception) { } finally { done.finish() }
    }, 2500)
  }

  private fun latest(ctx: Context) {
    val cols = arrayOf(CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.DATE, CallLog.Calls.DURATION, CallLog.Calls.TYPE)
    ctx.contentResolver.query(CallLog.Calls.CONTENT_URI, cols, null, null, "${CallLog.Calls.DATE} DESC")?.use { c ->
      if (!c.moveToFirst()) return
      val id = c.getLong(0)
      val p = Talk.prefs(ctx)
      if (p.getLong("lastCallId", -1) == id) return
      p.edit().putLong("lastCallId", id).apply()
      val dur = c.getLong(4)
      val at = c.getLong(3)
      if (dur <= 0 || System.currentTimeMillis() - at > 6 * 3600_000L) return
      val dir = if (c.getInt(5) == CallLog.Calls.OUTGOING_TYPE) "out" else "in"
      Talk.callEnded(ctx, "phone:$id", "phone", c.getString(2), c.getString(1), at, dur, false, dir)
    }
  }
}
