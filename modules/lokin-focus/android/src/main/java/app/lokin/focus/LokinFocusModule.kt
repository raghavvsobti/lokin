package app.lokin.focus

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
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

    Function("isAirplaneOn") {
      Settings.Global.getInt(ctx.contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0
    }

    Function("openAirplaneSettings") {
      // The airplane mode screen itself. The quick internet panel on Android 12 and later has no airplane switch.
      ctx.startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}
