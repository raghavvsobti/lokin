package app.lokin.scroll

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Scroll lock. Watches only the apps picked in lokin, and in them only one thing: whether the
 * Reels or Shorts player is on screen, found by the player's view id. Each new video in that
 * player counts one. While there is room left it shows the running count. Once the day's limit
 * is spent it covers the player and offers the way out.
 */
class ScrollGuardService : AccessibilityService(), SharedPreferences.OnSharedPreferenceChangeListener {
  private var cfg = ScrollStore.OFF
  private var overlays: Overlays? = null
  private val handler = Handler(Looper.getMainLooper())

  /** The watched app whose player is on screen now, or null. */
  private var inPlayer: ScrollStore.App? = null
  private var lastPlayerAt = 0L
  private var lastCheckAt = 0L
  /** The player's page number at rest. A change is one more video. -1 until it is known. */
  private var page = -1
  private var lastBurstAt = 0L
  private var missing = false

  private val poll = object : Runnable {
    override fun run() {
      look(true)
      if (inPlayer != null) handler.postDelayed(this, POLL_MS)
    }
  }
  private val confirmGone = Runnable {
    missing = false
    if (playerOf(rootInActiveWindow) == null) leavePlayer()
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    overlays = Overlays(this) { leave() }
    ScrollStore.prefs(this).registerOnSharedPreferenceChangeListener(this)
    reload()
  }

  override fun onSharedPreferenceChanged(prefs: SharedPreferences?, key: String?) {
    if (key == ScrollStore.KEY_CONFIG) reload()
  }

  /** Take the settings as they are now. The system is told to send events for the picked apps only. */
  private fun reload() {
    cfg = ScrollStore.config(this)
    val info = serviceInfo ?: AccessibilityServiceInfo()
    info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED or AccessibilityEvent.TYPE_VIEW_SCROLLED or AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
    info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC
    info.flags = AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
    info.notificationTimeout = 80
    // Off, or nothing picked: listen to lokin alone, which is to say to nothing.
    info.packageNames = if (cfg.on && cfg.apps.isNotEmpty()) cfg.apps.map { it.pkg }.toTypedArray() else arrayOf(packageName)
    serviceInfo = info
    if (!cfg.on) leavePlayer() else if (inPlayer != null) render()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || !cfg.on) return
    try {
      if (event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) onScroll(event)
      else look(event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED)
    } catch (_: Exception) {
      // Another app's screen can vanish between the event and the look. Next event tries again.
    }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    try { ScrollStore.prefs(this).unregisterOnSharedPreferenceChangeListener(this) } catch (_: Exception) {}
    handler.removeCallbacksAndMessages(null)
    overlays?.hideAll()
    super.onDestroy()
  }

  /** The watched app whose player is visible in this window, or null. */
  private fun playerOf(root: AccessibilityNodeInfo?): ScrollStore.App? {
    val pkg = root?.packageName?.toString() ?: return null
    val app = cfg.apps.firstOrNull { it.pkg == pkg } ?: return null
    for (id in app.ids) {
      val found = (try { root.findAccessibilityNodeInfosByViewId("$pkg:id/$id") } catch (_: Exception) { null }) ?: continue
      if (found.any { it.isVisibleToUser }) return app
    }
    return null
  }

  /** Is a player on screen? Video playing fires changes many times a second, so looks are spaced out. */
  private fun look(force: Boolean) {
    val now = SystemClock.uptimeMillis()
    if (!force && now - lastCheckAt < CHECK_GAP_MS) return
    lastCheckAt = now
    val root = rootInActiveWindow
    val app = playerOf(root)
    if (app != null) {
      handler.removeCallbacks(confirmGone)
      missing = false
      enterPlayer(app)
      return
    }
    if (inPlayer == null) return
    // Another app in front: gone for sure. Same app without the player: it flickers between
    // videos, so look once more before believing it.
    val pkg = root?.packageName?.toString()
    if (pkg != null && cfg.apps.none { it.pkg == pkg }) { leavePlayer(); return }
    if (!missing) {
      missing = true
      handler.postDelayed(confirmGone, GONE_MS)
    }
  }

  private fun enterPlayer(app: ScrollStore.App) {
    val now = SystemClock.uptimeMillis()
    val fresh = inPlayer == null
    inPlayer = app
    if (fresh) {
      page = -1
      // Opening the player shows a video: that one counts. Popping out and straight back does not count it twice.
      if (now - lastPlayerAt > REENTER_MS) ScrollStore.add(this, app.pkg)
      handler.removeCallbacks(poll)
      handler.postDelayed(poll, POLL_MS)
    }
    lastPlayerAt = now
    if (fresh) render()
  }

  private fun leavePlayer() {
    if (inPlayer != null) lastPlayerAt = SystemClock.uptimeMillis()
    inPlayer = null
    missing = false
    handler.removeCallbacks(poll)
    handler.removeCallbacks(confirmGone)
    overlays?.hideAll()
  }

  /** A scroll in a watched app. Only the player's own pager counts: comments and captions scroll too. */
  private fun onScroll(e: AccessibilityEvent) {
    if (inPlayer == null) look(true)
    val app = inPlayer ?: return
    val id = e.source?.viewIdResourceName ?: return
    if (app.ids.none { id == "${app.pkg}:id/$it" }) return
    lastPlayerAt = SystemClock.uptimeMillis()
    val from = e.fromIndex
    val to = e.toIndex
    if (from >= 0 && to >= 0) {
      // At rest the pager reports one page. Mid swipe it reports two, and that is not a new video yet.
      if (from != to) return
      if (page == -1) { page = from; return }
      if (from == page) return
      page = from
      count(app)
      return
    }
    // No page numbers from this player: one swipe is a burst of scroll events, so count the burst once.
    val now = SystemClock.uptimeMillis()
    val newBurst = now - lastBurstAt > BURST_MS
    lastBurstAt = now
    if (newBurst) count(app)
  }

  private fun count(app: ScrollStore.App) {
    ScrollStore.add(this, app.pkg)
    render()
  }

  /** The count while there is room, the wall once the limit is spent. */
  private fun render() {
    val app = inPlayer ?: return
    val total = ScrollStore.total(this)
    if (total > cfg.limit) overlays?.showWall(app.name, cfg.limit)
    else if (cfg.counter) overlays?.showPill(total, cfg.limit)
    else overlays?.hideAll()
  }

  /** The wall's button: go back out of the player. If Back lands on the player again, go home. */
  private fun leave() {
    performGlobalAction(GLOBAL_ACTION_BACK)
    handler.postDelayed({
      if (playerOf(rootInActiveWindow) != null) performGlobalAction(GLOBAL_ACTION_HOME)
      look(true)
    }, 900)
  }

  companion object {
    private const val CHECK_GAP_MS = 300L
    private const val POLL_MS = 1000L
    private const val GONE_MS = 450L
    private const val REENTER_MS = 4000L
    private const val BURST_MS = 700L
  }
}
