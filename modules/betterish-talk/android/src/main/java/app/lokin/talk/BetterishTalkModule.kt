package app.lokin.talk

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.CallLog
import android.provider.Settings
import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Calls and texts with Squad, read on the phone. Each source is off until the person turns it on. */
class BetterishTalkModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private fun has(p: String) = ctx.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

  override fun definition() = ModuleDefinition {
    Name("BetterishTalk")

    Function("status") {
      mapOf(
        "callLog" to (has(Manifest.permission.READ_CALL_LOG) && has(Manifest.permission.READ_PHONE_STATE)),
        "sms" to has(Manifest.permission.READ_SMS),
        "listener" to ((Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners") ?: "").split(":").any { it.startsWith(ctx.packageName + "/") }),
      )
    }

    AsyncFunction("openListenerSettings") {
      val i = if (android.os.Build.VERSION.SDK_INT >= 30)
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, ComponentName(ctx, TalkListener::class.java).flattenToString())
      else Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")
      try { ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {
        ctx.startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      true
    }

    Function("setRoster") { json: String -> Talk.prefs(ctx).edit().putString("roster", json).apply() }
    Function("setOptions") { json: String -> Talk.prefs(ctx).edit().putString("options", json).apply() }
    Function("drain") { Talk.drain(ctx) }
    Function("skips") { Talk.skips(ctx).toList() }

    AsyncFunction("readCalls") { sinceMs: Double ->
      if (!has(Manifest.permission.READ_CALL_LOG)) return@AsyncFunction emptyList<Map<String, Any?>>()
      val out = ArrayList<Map<String, Any?>>()
      val cols = arrayOf(CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.DATE, CallLog.Calls.DURATION, CallLog.Calls.TYPE)
      ctx.contentResolver.query(CallLog.Calls.CONTENT_URI, cols, "${CallLog.Calls.DATE} > ? AND ${CallLog.Calls.DURATION} > 0", arrayOf(sinceMs.toLong().toString()), "${CallLog.Calls.DATE} ASC")?.use { c ->
        while (c.moveToNext()) {
          out.add(mapOf(
            "id" to c.getLong(0).toString(), "number" to (c.getString(1) ?: ""), "name" to c.getString(2),
            "at" to c.getLong(3).toDouble(), "dur" to c.getLong(4).toDouble(),
            "dir" to (if (c.getInt(5) == CallLog.Calls.OUTGOING_TYPE) "out" else "in"),
          ))
        }
      }
      out
    }

    // Who texted and when. The body column is never asked for.
    AsyncFunction("readSms") { sinceMs: Double ->
      if (!has(Manifest.permission.READ_SMS)) return@AsyncFunction emptyList<Map<String, Any?>>()
      val out = ArrayList<Map<String, Any?>>()
      val cols = arrayOf(Telephony.Sms._ID, Telephony.Sms.ADDRESS, Telephony.Sms.DATE)
      ctx.contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI, cols, "${Telephony.Sms.DATE} > ?", arrayOf(sinceMs.toLong().toString()), "${Telephony.Sms.DATE} ASC")?.use { c ->
        while (c.moveToNext()) out.add(mapOf("id" to c.getLong(0).toString(), "number" to (c.getString(1) ?: ""), "at" to c.getLong(2).toDouble()))
      }
      out
    }
  }
}
