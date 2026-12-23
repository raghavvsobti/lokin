package app.lokin.ring

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class BetterishRingModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  override fun definition() = ModuleDefinition {
    Name("BetterishRing")

    Function("setRings") { json: String -> Rings.replace(ctx, json) }

    // The flame, the lines and the roasts, as one JSON table. Kept until it is replaced.
    Function("setStyle") { json: String -> RingStyle.save(ctx, json) }

    Function("status") {
      val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      mapOf(
        "fullScreen" to (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent()),
        "exact" to (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()),
      )
    }

    AsyncFunction("openFullScreenSettings") {
      val i = if (Build.VERSION.SDK_INT >= 34) Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${ctx.packageName}"))
      else Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    }

    // The phone's own sounds, and a channel for the one an alarm or reminder picked.
    AsyncFunction("sounds") { Sounds.list(ctx) }
    Function("noteChannel") { uri: String, name: String -> Sounds.channel(ctx, uri, name, false, true) }
    Function("preview") { uri: String, alarm: Boolean -> Sounds.preview(ctx, uri, alarm); Unit }
    Function("stopPreview") { Sounds.stop(); Unit }

    Function("test") { title: String ->
      Rings.ring(ctx, JSONObject().put("id", "test").put("title", title).put("body", "This is how your alarms ring").put("url", "betterish://Alarms").put("vibrate", true).put("snoozeMin", 5).put("snoozeLeft", 1))
    }
  }
}
