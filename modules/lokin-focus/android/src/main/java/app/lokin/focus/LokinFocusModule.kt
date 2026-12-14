package app.lokin.focus

import android.app.NotificationManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Turns Do Not Disturb on and off for a Zen session. Needs Do Not Disturb access, which the person
 * turns on in phone settings. Android does not let an app switch airplane mode, so that part only
 * reads the state and opens the system screen. Nothing leaves the phone.
 */
class LokinFocusModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private val nm: NotificationManager
    get() = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  override fun definition() = ModuleDefinition {
    Name("LokinFocus")

    Function("hasDndAccess") { nm.isNotificationPolicyAccessGranted }

    Function("openDndAccess") {
      val i = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
    }

    // The current interruption filter: 1 all, 2 priority, 3 none, 4 alarms only, 0 unknown.
    Function("getDnd") { nm.currentInterruptionFilter }

    // Priority only when on, everything when off. Does nothing without access.
    Function("setDnd") { on: Boolean ->
      if (nm.isNotificationPolicyAccessGranted) {
        nm.setInterruptionFilter(if (on) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL)
      }
    }

    // Asks the launcher to place one of lokin's home screen widgets. The person confirms on a system
    // card. False when the launcher cannot do it, so the app shows the manual steps instead.
    Function("pinWidget") { name: String ->
      val mgr = AppWidgetManager.getInstance(ctx)
      if (mgr.isRequestPinAppWidgetSupported) {
        mgr.requestPinAppWidget(ComponentName(ctx.packageName, "${ctx.packageName}.widget.$name"), null, null)
      } else {
        false
      }
    }

    // How many of this widget sit on the home screens right now.
    Function("widgetCount") { name: String ->
      AppWidgetManager.getInstance(ctx).getAppWidgetIds(ComponentName(ctx.packageName, "${ctx.packageName}.widget.$name")).size
    }

    // True when battery saver leaves lokin alone, so pings and alarms are not held back.
    Function("isIgnoringBattery") {
      (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)
    }

    // The system "Let lokin run in the background?" dialog. Falls back to the full list.
    Function("requestIgnoreBattery") {
      try {
        val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${ctx.packageName}"))
        ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (e: Exception) {
        ctx.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    Function("isAirplaneOn") {
      Settings.Global.getInt(ctx.contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0
    }

    Function("openAirplaneSettings") {
      // The airplane mode screen itself. The quick internet panel on Android 12 and later has no airplane switch.
      ctx.startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}
