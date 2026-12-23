package app.lokin.scroll

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Scroll lock. Watches only the apps picked in Betterish, and in them only one thing: whether the
 * Reels or Shorts player is on screen, found by the player's view id. Each new video in that
 * player counts one.
 *
 * The aim is to make the scroll less sweet, not only to end it. So before the limit:
 *  - the flame rides along with the count and burns down as it climbs,
 *  - the screen fades as the flame dies,
 *  - breathers cover the player for a few seconds: on coming back to it, and every few videos
 *    once the flame is low. A scroll that keeps getting interrupted stops being automatic.
 *
 * Past the day's limit the player is covered, and what the wall offers depends on the mode:
 *  - strict: nothing. It opens again tomorrow.
 *  - medium: one more video after a wait. The wait grows by a minute each time.
 *  - easy: three more, every other time at the wall.
 * Taking extras burns the streak. Leaving at the wall keeps it.
 *
 * Two things are never held against the count: a video a friend sent, and a video that was
 * looked up on purpose. A look-up that turns into swiping is a scroll trap: the swipes are
 * counted after all and the offer is gone for the day.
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

  /** The video on screen was sent by a friend. */
  private var shared = false
  /**
   * A look-up pass runs until this moment: the person said they came for one video. 0 when none.
   * It outlives leaving the player, so searching and opening a second video does not ask again.
   */
  private var lookupUntil = 0L
  private val lookup: Boolean get() = lookupUntil != 0L
  /** No "Looking something up?" before this moment. Asked once, it stays quiet for a while whatever the answer. */
  private var askQuietUntil = 0L
  /** The last entry into the player counted its video. A scroll event that caused the entry must not count it again. */
  private var enteredCounted = false
  private var lookupSwipes = 0
  /** When the wait for medium's one more began. 0 when no wait is running. */
  private var waitFrom = 0L
  /** The wall that is up now may hand out easy's three more. */
  private var easyOffer = false
  /** The wall is what the cover shows now. */
  private var walled = false
  /** A breather covers the player until this moment. 0 when none is up. */
  private var bumpUntil = 0L
  private var bumpTitle = ""
  private var bumpAsk = false
  private var coverSeq = 0
  private var coverKey = ""
  private var coverGif: String? = null
  private var wallTitle = ""
  /** Watching time not yet written down, and when it was last measured. */
  private var pendingMs = 0L
  private var lastTickAt = 0L

  private val poll = object : Runnable {
    override fun run() {
      look(true)
      clock()
      if (lookup && SystemClock.uptimeMillis() >= lookupUntil) { lookupUntil = 0L; render() }
      if (inPlayer != null) handler.postDelayed(this, POLL_MS)
    }
  }
  private val confirmGone = Runnable {
    missing = false
    if (playerOf(rootInActiveWindow) == null) leavePlayer()
  }
  private val clearChip = Runnable { overlays?.hideChip() }
  private val tick: Runnable = Runnable {
    val app = inPlayer
    if (app != null && overlays?.coverUp == true) {
      if (bumpUntil > 0L) bump(app) else if (walled) wall(app, ScrollStore.total(this))
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    running = this
    overlays = Overlays(this)
    ScrollStore.prefs(this).registerOnSharedPreferenceChangeListener(this)
    reload()
  }

  override fun onSharedPreferenceChanged(prefs: SharedPreferences?, key: String?) {
    if (key == ScrollStore.KEY_CONFIG) reload()
    if (key == ScrollStore.KEY_POKE) {
      // A test action changed the numbers underneath. Start from a clean slate.
      waitFrom = 0L
      lookupUntil = 0L
      askQuietUntil = 0L
      lastVisitEndAt = 0L
      bumpUntil = 0L
      if (walled) { walled = false; overlays?.hideCover() }
      if (inPlayer != null) render()
    }
  }

  /** Take the settings as they are now. The system is told to send events for the picked apps only. */
  private fun reload() {
    cfg = ScrollStore.config(this)
    val info = serviceInfo ?: AccessibilityServiceInfo()
    info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED or AccessibilityEvent.TYPE_VIEW_SCROLLED or AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
    info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC
    info.flags = AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
    info.notificationTimeout = 80
    // Off, or nothing picked: listen to Betterish alone, which is to say to nothing.
    overlays?.onPill = if (cfg.ai) ({ openAi() }) else null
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
    if (running === this) running = null
    try { ScrollStore.prefs(this).unregisterOnSharedPreferenceChangeListener(this) } catch (_: Exception) {}
    flushClock()
    handler.removeCallbacksAndMessages(null)
    overlays?.hideAll()
    super.onDestroy()
  }

  private fun seen(root: AccessibilityNodeInfo, pkg: String, ids: List<String>): Boolean {
    for (id in ids) {
      val found = (try { root.findAccessibilityNodeInfosByViewId("$pkg:id/$id") } catch (_: Exception) { null }) ?: continue
      if (found.any { it.isVisibleToUser }) return true
    }
    return false
  }

  /** The watched app whose player is visible in this window, or null. */
  private fun playerOf(root: AccessibilityNodeInfo?): ScrollStore.App? {
    val pkg = root?.packageName?.toString() ?: return null
    val app = cfg.apps.firstOrNull { it.pkg == pkg } ?: return null
    return if (seen(root, pkg, app.ids)) app else null
  }

  /** True when the video on screen carries the marks of one a friend sent, and those are let through. */
  private fun sharedOn(root: AccessibilityNodeInfo?, app: ScrollStore.App): Boolean =
    cfg.shared && root != null && app.shared.isNotEmpty() && seen(root, app.pkg, app.shared)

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
      val was = shared
      shared = sharedOn(root, app)
      val fresh = inPlayer == null
      enterPlayer(app)
      if (!fresh && was != shared) render()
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

  /** Count watching time. Only while the video itself can be seen: time behind a cover is not watching. */
  private fun clock() {
    val now = SystemClock.uptimeMillis()
    if (inPlayer != null && overlays?.coverUp != true && lastTickAt > 0L) pendingMs += minOf(now - lastTickAt, 2 * POLL_MS)
    lastTickAt = now
    if (pendingMs >= FLUSH_MS) flushClock()
  }

  private fun flushClock() {
    val s = (pendingMs / 1000L).toInt()
    if (s <= 0) return
    pendingMs -= s * 1000L
    ScrollStore.addSecs(this, s)
  }

  private fun enterPlayer(app: ScrollStore.App) {
    val now = SystemClock.uptimeMillis()
    val fresh = inPlayer == null
    inPlayer = app
    lastPlayerAt = now
    if (!fresh) return
    enteredCounted = false
    lastTickAt = now
    handler.removeCallbacks(poll)
    handler.postDelayed(poll, POLL_MS)
    ScrollStore.tally(this, "enters")
    if (lookup && now >= lookupUntil) lookupUntil = 0L
    val away = now - lastVisitEndAt
    // During a look-up, opening a video is free: that is what the pass is for. The page number is
    // kept, so a swipe to another video is still seen as a swipe.
    if (lookup || shared || away <= REENTER_MS) { render(); return }
    // Opening the player shows a video: that one counts. Popping out and straight back does not
    // count it twice.
    page = -1
    enteredCounted = true
    ScrollStore.add(this, app.pkg)
    // A visit is coming back after a real gap. Some players drop out of sight between videos:
    // that is not a new visit, and must not bring a breather or a question with every video.
    val newVisit = away > VISIT_GAP_MS
    val visit = if (newVisit) ScrollStore.bumpVisits(this) else ScrollStore.bumpVisitsPeek(this)
    render()
    if (walled || !newVisit) return
    val ask = app.ask && cfg.lookup && now >= askQuietUntil && !ScrollStore.trapped(this)
    if (ask) askQuietUntil = now + ASK_QUIET_MS
    // Coming back for more is the habit itself. From the second visit, a pause before the feed:
    // a few seconds is enough for "do I want this?" to get a word in.
    if (cfg.bumps && visit >= 2) {
      startBump(app, line("enter", "Back again? Visit {visit} today."), minOf(2 + visit, 8) * 1000L, ask)
    } else if (ask) {
      chip("Looking something up? Tap here", ASK_MS) { startLookup(app) }
    }
  }

  private var lastVisitEndAt = 0L

  private fun leavePlayer() {
    if (inPlayer != null) lastVisitEndAt = SystemClock.uptimeMillis()
    clock()
    flushClock()
    inPlayer = null
    lastTickAt = 0L
    missing = false
    shared = false
    easyOffer = false
    walled = false
    bumpUntil = 0L
    handler.removeCallbacks(poll)
    handler.removeCallbacks(confirmGone)
    handler.removeCallbacks(clearChip)
    handler.removeCallbacks(tick)
    overlays?.hideAll()
  }

  /** A scroll in a watched app. Only the player's own pager counts: comments and captions scroll too. */
  private fun onScroll(e: AccessibilityEvent) {
    if (inPlayer == null) {
      look(true)
      // This scroll is what brought the player into view, and the entry counted its video.
      if (enteredCounted) { enteredCounted = false; lastBurstAt = SystemClock.uptimeMillis(); return }
    }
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
      next(app)
      return
    }
    // No page numbers from this player: one swipe is a burst of scroll events, so count the burst once.
    val now = SystemClock.uptimeMillis()
    val newBurst = now - lastBurstAt > BURST_MS
    lastBurstAt = now
    if (newBurst) next(app)
  }

  /** A new video came up in the player. */
  private fun next(app: ScrollStore.App) {
    shared = sharedOn(rootInActiveWindow, app)
    ScrollStore.tally(this, "swipes")
    if (lookup) {
      lookupSwipes += 1
      if (lookupSwipes <= LOOKUP_FREE) { render(); return }
      // The scroll trap: came for one thing, kept swiping. Those swipes count after all.
      lookupUntil = 0L
      ScrollStore.setTrapped(this)
      ScrollStore.add(this, app.pkg, lookupSwipes)
      lookupSwipes = 0
      render()
      if (!walled) startBump(app, line("trap", "That turned into scrolling. Counting again."), 5000L, false)
      return
    }
    if (shared) { render(); return }
    val total = ScrollStore.add(this, app.pkg)
    render()
    if (walled || !cfg.bumps) return
    // The lower the flame, the more often the scroll is broken, and the longer each break.
    val m = mood(total)
    val every = when (m) { "warm" -> 6; "shivering" -> 3; else -> 0 }
    if (every > 0 && total % every == 0) startBump(app, line("bump", "Breathe. {n} today."), if (m == "warm") 4000L else 6000L, false)
  }

  /** The person says they came for one video. The one on screen was counted on the way in and is handed back. */
  private fun startLookup(app: ScrollStore.App) {
    ScrollStore.add(this, app.pkg, -1)
    lookupUntil = SystemClock.uptimeMillis() + LOOKUP_MS
    askQuietUntil = lookupUntil
    lookupSwipes = 0
    bumpUntil = 0L
    handler.removeCallbacks(clearChip)
    handler.removeCallbacks(tick)
    overlays?.hideChip()
    render()
  }

  private fun chip(label: String, ms: Long, tap: (() -> Unit)?) {
    overlays?.showChip(label, tap)
    handler.removeCallbacks(clearChip)
    handler.postDelayed(clearChip, ms)
  }

  /** How the flame feels about today: bright with plenty left, asleep once the day is spent. */
  private fun mood(total: Int): String {
    val limit = maxOf(1, cfg.limit)
    return when {
      total >= limit -> "asleep"
      total * 4 >= limit * 3 -> "shivering"
      total * 5 >= limit * 2 -> "warm"
      else -> "blazing"
    }
  }

  private fun minutes(): Int = ((ScrollStore.secs(this) * 1000L + pendingMs) / 60_000L).toInt()

  /** One of the lines for this moment, with today's numbers written in. */
  private fun line(kind: String, fallback: String): String {
    val list = cfg.lines[kind]
    val raw = if (list.isNullOrEmpty()) fallback else list.random()
    return raw.replace("{n}", ScrollStore.total(this).toString())
      .replace("{min}", maxOf(1, minutes()).toString())
      .replace("{visit}", ScrollStore.bumpVisitsPeek(this).toString())
      .replace("{streak}", ScrollStore.streak(this).toString())
  }

  /** A fresh showing of the cover: a new key, and a GIF picked for it if the phone has any. */
  private fun newCover() {
    coverSeq += 1
    coverKey = "c$coverSeq"
    coverGif = if (cfg.gifs.isEmpty()) null else cfg.gifs.random()
  }

  private fun facts(): String {
    val n = ScrollStore.total(this)
    val m = minutes()
    return if (m >= 1) "$n today. $m min you will not get back." else "$n today."
  }

  /** Cover the player for a few seconds. Leaving is always one tap away. Going on means waiting. */
  private fun startBump(app: ScrollStore.App, title: String, ms: Long, ask: Boolean) {
    newCover()
    bumpTitle = title
    bumpAsk = ask
    bumpUntil = SystemClock.uptimeMillis() + ms
    overlays?.hideChip()
    bump(app)
  }

  private fun bump(app: ScrollStore.App) {
    val left = bumpUntil - SystemClock.uptimeMillis()
    if (left <= 0) {
      bumpUntil = 0L
      overlays?.hideCover()
      render()
      return
    }
    val actions = ArrayList<Overlays.Action>()
    actions.add(Overlays.Action("Leave ${app.name}", true, true) { leave() })
    if (bumpAsk) actions.add(Overlays.Action("I’m looking something up", false, true) { overlays?.hideCover(); startLookup(app) })
    actions.add(Overlays.Action("Back to ${app.name} in ${(left + 999) / 1000}", false, false) {})
    overlays?.showCover(coverKey, cfg.looks[mood(ScrollStore.total(this))], coverGif, bumpTitle, facts(), actions)
    handler.removeCallbacks(tick)
    handler.postDelayed(tick, 1000)
  }

  /** The flame, the count and the fade while there is room. The wall once it is spent. */
  private fun render() {
    val app = inPlayer ?: return
    val total = ScrollStore.total(this)
    val allowed = cfg.limit + ScrollStore.bonus(this)
    val free = shared || lookup
    if (!free && total > allowed) { wall(app, total); return }
    if (walled) {
      walled = false
      easyOffer = false
      handler.removeCallbacks(tick)
      overlays?.hideCover()
    }
    // A breather is up: it owns the screen until it ends.
    if (bumpUntil > 0L) return
    val limit = maxOf(1, cfg.limit)
    // The fade starts at two fifths of the limit and is deepest at the limit.
    val used = minOf(total, limit) * 100 / limit
    overlays?.showShade(if (!cfg.dim || free || used < 40) 0 else 20 + (used - 40) * 2)
    if (!cfg.counter && !free) { overlays?.hidePill(); return }
    val left = allowed - total
    val hot = if (free) 0 else if (left <= 0) 2 else if (left <= maxOf(2, cfg.limit / 5)) 1 else 0
    val tag = when {
      shared -> null
      lookup -> "Looking something up"
      total > cfg.limit -> "Extra time"
      left <= 0 -> "Last one"
      hot == 1 -> "$left left"
      else -> null
    }
    overlays?.showPill(cfg.looks[mood(total)], total.toString(), tag, hot, shared)
  }

  /** The wall and what it offers. Called again each second while a wait counts down. */
  private fun wall(app: ScrollStore.App, total: Int) {
    val now = SystemClock.uptimeMillis()
    if (!walled) {
      walled = true
      bumpUntil = 0L
      newCover()
      wallTitle = line("wall", "That’s your ${cfg.limit} for today")
      easyOffer = cfg.mode == ScrollStore.EASY && ScrollStore.wallEpisode(this)
      if (cfg.mode == ScrollStore.MEDIUM && waitFrom == 0L) waitFrom = now
    }
    val streak = ScrollStore.streak(this)
    val risk = if (streak >= 1) " It burns your $streak day streak." else ""
    val actions = ArrayList<Overlays.Action>()
    actions.add(Overlays.Action("Leave ${app.name}", true, true) { leave() })
    var sub = "${facts()} It opens again tomorrow."
    when (cfg.mode) {
      ScrollStore.EASY -> {
        if (easyOffer) {
          actions.add(Overlays.Action("3 more", false, true) { grant(3) })
          sub = "${facts()} Easy mode: 3 more this time.$risk"
        } else {
          sub = "${facts()} No extras this time. Easy mode offers them every other time."
        }
      }
      ScrollStore.MEDIUM -> {
        val need = WAIT_MS * minOf(1 + ScrollStore.grants(this), 5)
        val wait = need - (now - waitFrom)
        if (wait <= 0) {
          actions.add(Overlays.Action("One more", false, true) { grant(1) })
          sub = "${facts()} The wait is up. One more, then the wall again.$risk"
        } else {
          val s = ((wait + 999) / 1000).toInt()
          actions.add(Overlays.Action("One more in ${s / 60}:${String.format(java.util.Locale.US, "%02d", s % 60)}", false, false) {})
          sub = "${facts()} One more after the wait. Each one makes the next wait a minute longer.$risk"
          handler.removeCallbacks(tick)
          handler.postDelayed(tick, 1000)
        }
      }
    }
    if (cfg.ai) actions.add(Overlays.Action("Talk to Flick", false, true) { openAi() })
    if (app.ask && cfg.lookup && cfg.mode != ScrollStore.STRICT && !ScrollStore.trapped(this)) {
      actions.add(Overlays.Action("I’m looking something up", false, true) { startLookup(app) })
    }
    overlays?.showCover(coverKey, cfg.looks["asleep"], coverGif, wallTitle, sub, actions)
  }

  /** Out of the feed and into the chat: Flick opens knowing they came from here. */
  private fun openAi() {
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("betterish://Ai?from=reels&n=${ScrollStore.total(this)}")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: Exception) {
      // Betterish cannot open right now. The feed stays as it was.
    }
  }

  /** Easy's three more, or medium's one more. The video on screen is the first of them. The streak pays for it. */
  private fun grant(n: Int) {
    val over = ScrollStore.total(this) - (cfg.limit + ScrollStore.bonus(this))
    // The video that raised the wall is already counted, so the extras are topped up to cover it.
    ScrollStore.grant(this, maxOf(n, over + n - 1))
    ScrollStore.burnStreak(this)
    waitFrom = 0L
    render()
  }

  /** The way out: go back out of the player. If Back lands on the player again, go home. */
  private fun leave() {
    performGlobalAction(GLOBAL_ACTION_BACK)
    handler.postDelayed({
      if (playerOf(rootInActiveWindow) != null) performGlobalAction(GLOBAL_ACTION_HOME)
      look(true)
    }, 900)
  }

  companion object {
    /** The service while the system has it running, so Betterish's own switch can turn it off. */
    @Volatile private var running: ScrollGuardService? = null

    /**
     * Give up the accessibility permission, the same as switching it off in the phone's settings.
     * Android lets a service do this for itself, but never the reverse. False when it is not running.
     */
    fun turnOff(): Boolean {
      val s = running ?: return false
      return try {
        s.handler.post { s.leavePlayer() }
        s.disableSelf()
        true
      } catch (_: Exception) { false }
    }

    private const val CHECK_GAP_MS = 300L
    private const val POLL_MS = 1000L
    private const val GONE_MS = 450L
    private const val REENTER_MS = 4000L
    private const val BURST_MS = 700L
    private const val WAIT_MS = 60_000L
    private const val ASK_MS = 7000L
    /** How long one "I'm looking something up" lasts. */
    private const val LOOKUP_MS = 10 * 60_000L
    /** After the question was shown, how long before it may be shown again. */
    private const val ASK_QUIET_MS = 20 * 60_000L
    /** Back in the player after less than this is the same visit. */
    private const val VISIT_GAP_MS = 60_000L
    private const val FLUSH_MS = 15_000L
    /** Swipes a look-up may make before it is plainly scrolling. */
    private const val LOOKUP_FREE = 2
  }
}
