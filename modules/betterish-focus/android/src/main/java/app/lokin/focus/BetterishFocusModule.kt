package app.lokin.focus

import android.app.NotificationManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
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
class BetterishFocusModule : Module() {
  companion object {
    // The launcher aliases the `withMoodIcons` config plugin writes into the manifest. The name of
    // each is `<package>.<alias>`. They all open MainActivity, and MainActivity itself is never
    // switched, so deep links, shortcuts and widgets keep pointing at the real class.
    val ICON_ALIASES = linkedMapOf(
      "default" to "IconDefault",
      "blazing" to "IconBlazing",
      "warm" to "IconWarm",
      "shivering" to "IconShivering",
      "asleep" to "IconAsleep",
    )
  }

  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private val nm: NotificationManager
    get() = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  override fun definition() = ModuleDefinition {
    Name("BetterishFocus")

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

    // Asks the launcher to place one of Betterish's home screen widgets. The person confirms on a system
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

    // True when battery saver leaves Betterish alone, so pings and alarms are not held back.
    Function("isIgnoringBattery") {
      (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)
    }

    // The system "Let Betterish run in the background?" dialog. Falls back to the full list.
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

    // Switches the launcher icon to a flame mood. The new alias goes on first and the old ones off
    // after, with DONT_KILL_APP, so Betterish is never without a launcher entry. Some phones still close
    // the app for a moment, which is why the JS side only calls this while Betterish is in the background.
    Function("setIconMood") { mood: String ->
      if (!ICON_ALIASES.containsKey(mood)) return@Function false
      val pm = ctx.packageManager
      try {
        pm.setComponentEnabledSetting(iconComponent(mood), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
        for (other in ICON_ALIASES.keys) {
          if (other != mood) {
            pm.setComponentEnabledSetting(iconComponent(other), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
          }
        }
        true
      } catch (e: Exception) {
        false
      }
    }

    // The launcher entries that are switched on now, as a comma list of moods. One is right. More than one
    // (two icons on the home screen) or none is a broken state the JS side repairs. A component left at its
    // manifest default counts as on only for `default`, which the manifest enables.
    Function("iconMood") {
      val pm = ctx.packageManager
      val on = ArrayList<String>()
      for (mood in ICON_ALIASES.keys) {
        val state = try { pm.getComponentEnabledSetting(iconComponent(mood)) } catch (e: Exception) { PackageManager.COMPONENT_ENABLED_STATE_DEFAULT }
        if (state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED || (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && mood == "default")) on.add(mood)
      }
      on.joinToString(",")
    }
  }

  private fun iconComponent(mood: String): ComponentName = ComponentName(ctx.packageName, "${ctx.packageName}.${ICON_ALIASES.getValue(mood)}")
}
