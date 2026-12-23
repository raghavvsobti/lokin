package app.lokin.scroll

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What Betterish's screen needs from Scroll lock: is it switched on, save the settings, read the counts. */
class BetterishScrollModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  override fun definition() = ModuleDefinition {
    Name("BetterishScroll")

    // True once the person has turned the service on in Settings, Accessibility.
    Function("isOn") {
      val mine = ComponentName(ctx, ScrollGuardService::class.java)
      val on = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: ""
      on.split(':').any { ComponentName.unflattenFromString(it) == mine }
    }

    Function("setConfig") { json: String -> ScrollStore.setConfig(ctx, json) }

    // Off for real: the permission itself goes. True when the service was running to do it.
    Function("turnOff") { ScrollGuardService.turnOff() }

    Function("read") { ScrollStore.readJson(ctx) }

    // Try-it-out actions from the settings sheet: streak0, streakNew, today.
    Function("test") { action: String -> ScrollStore.test(ctx, action) }

    AsyncFunction("openAccessibility") {
      ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    }

    // App info, where a sideloaded app is allowed "restricted settings" on Android 13 and later.
    AsyncFunction("openAppInfo") {
      ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    }
  }
}
