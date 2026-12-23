package app.lokin.usage

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reads how long each app was on screen, from Android's usage events. Needs Usage access,
 * which the person turns on in phone settings. Nothing leaves the phone.
 */
class BetterishUsageModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  override fun definition() = ModuleDefinition {
    Name("BetterishUsage")

    Function("hasAccess") { hasAccess() }

    AsyncFunction("openAccessSettings") {
      val i = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
      true
    }

    // Foreground time per app between two instants, from resume and pause events.
    AsyncFunction("usageBetween") { startMs: Double, endMs: Double ->
      if (!hasAccess()) return@AsyncFunction emptyList<Map<String, Any>>()
      val usm = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val start = startMs.toLong()
      val end = endMs.toLong()
      val events = usm.queryEvents(start, end)
      val open = HashMap<String, Long>()
      val total = HashMap<String, Long>()
      val opens = HashMap<String, Int>()
      val e = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(e)
        val pkg = e.packageName ?: continue
        when (e.eventType) {
          RESUMED -> {
            if (!open.containsKey(pkg)) { open[pkg] = e.timeStamp; opens[pkg] = (opens[pkg] ?: 0) + 1 }
          }
          PAUSED, STOPPED -> {
            val from = open.remove(pkg)
            if (from != null) total[pkg] = (total[pkg] ?: 0L) + (e.timeStamp - from)
          }
        }
      }
      // An app still on screen counts up to the end of the window.
      val stop = minOf(end, System.currentTimeMillis())
      for ((pkg, from) in open) total[pkg] = (total[pkg] ?: 0L) + maxOf(0L, stop - from)

      val pm = ctx.packageManager
      val self = ctx.packageName
      total.filter { it.value >= 1000L }.mapNotNull { (pkg, ms) ->
        val info = try { pm.getApplicationInfo(pkg, 0) } catch (_: PackageManager.NameNotFoundException) { null }
        // Launchers and system UI are not "apps you used".
        if (info == null || pm.getLaunchIntentForPackage(pkg) == null) return@mapNotNull null
        if (pkg == defaultHome(pm)) return@mapNotNull null
        mapOf(
          "pkg" to pkg,
          "label" to pm.getApplicationLabel(info).toString(),
          "category" to categoryOf(info),
          "ms" to ms.toDouble(),
          "opens" to (opens[pkg] ?: 0),
          "self" to (pkg == self),
        )
      }.sortedByDescending { it["ms"] as Double }
    }
  }

  private fun hasAccess(): Boolean {
    val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  private fun defaultHome(pm: PackageManager): String? {
    val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    return pm.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
  }

  private fun categoryOf(info: ApplicationInfo): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return "Other"
    return when (info.category) {
      ApplicationInfo.CATEGORY_GAME -> "Games"
      ApplicationInfo.CATEGORY_VIDEO -> "Video"
      ApplicationInfo.CATEGORY_AUDIO -> "Music"
      ApplicationInfo.CATEGORY_IMAGE -> "Photos"
      ApplicationInfo.CATEGORY_SOCIAL -> "Social"
      ApplicationInfo.CATEGORY_NEWS -> "News"
      ApplicationInfo.CATEGORY_MAPS -> "Maps"
      ApplicationInfo.CATEGORY_PRODUCTIVITY -> "Work"
      else -> "Other"
    }
  }

  private companion object {
    // ACTIVITY_RESUMED and ACTIVITY_PAUSED on Q+, the same values as MOVE_TO_FOREGROUND/BACKGROUND before.
    const val RESUMED = 1
    const val PAUSED = 2
    const val STOPPED = 23
  }
}
