package app.lokin.scroll

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color
import android.graphics.Path
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * What Scroll lock keeps on the phone: the settings Betterish's screen writes, how many Reels and
 * Shorts were scrolled each day, and today's extras. Plain preferences, shared by the screen and
 * the service.
 */
object ScrollStore {
  const val PREFS = "lokin_scroll"
  const val KEY_CONFIG = "config"
  private const val KEY_COUNTS = "counts"
  private const val KEY_TODAY = "today"
  private const val KEY_START = "start"
  private const val KEY_BURNT = "burnt"
  /** Written after a test action, so the running service drops what it holds in memory. */
  const val KEY_POKE = "poke"
  /** Two walls closer together than this are one time at the wall. */
  private const val EPISODE_MS = 5 * 60_000L
  private const val KEEP_DAYS = 35

  const val STRICT = "strict"
  const val MEDIUM = "medium"
  const val EASY = "easy"

  /**
   * One watched app. `ids` are the view ids its player goes by. `shared` are ids that only show
   * when the video on screen was sent by a friend. `ask` is true where a video is often looked
   * up on purpose (YouTube), so the person can say so.
   */
  data class App(val pkg: String, val name: String, val ids: List<String>, val shared: List<String>, val ask: Boolean)

  /** One flat piece of the flame drawing. */
  class Shape(val path: Path, val fill: Int?, val stroke: Int?, val sw: Float)

  /** The flame in one mood: its size against the grid, the disc colour behind it, and its pieces in drawing order. */
  class Look(val k: Float, val disc: Int?, val shapes: List<Shape>)

  /**
   * `limit` is how many a day. `mode` is what happens past it. `counter` shows the running count.
   * `shared` lets videos from friends through. `lookup` offers "I'm looking something up".
   */
  class Config(
    val on: Boolean, val limit: Int, val mode: String, val counter: Boolean, val shared: Boolean, val lookup: Boolean,
    /** Pause screens that break the scroll, more often as the flame dies. */
    val bumps: Boolean,
    /** The screen fades as the flame dies. */
    val dim: Boolean,
    /** A tap on the flame opens Flick. */
    val ai: Boolean,
    val apps: List<App>, val looks: Map<String, Look>,
    /** What the covers say, by moment: wall, bump, enter, trap. Written in Betterish's screen code, so the words can change without a new build. */
    val lines: Map<String, List<String>>,
    /** GIF files on this phone, for the covers. */
    val gifs: List<String>,
  )

  val OFF = Config(false, 0, STRICT, true, false, false, false, false, false, emptyList(), emptyMap(), emptyMap(), emptyList())

  fun prefs(ctx: Context): SharedPreferences = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun strings(a: JSONArray?): List<String> {
    val out = ArrayList<String>()
    if (a != null) for (i in 0 until a.length()) { val s = a.optString(i); if (s.isNotEmpty()) out.add(s) }
    return out
  }

  private fun color(s: String?): Int? = if (s.isNullOrEmpty()) null else try { Color.parseColor(s) } catch (_: Exception) { null }

  private fun looks(o: JSONObject?): Map<String, Look> {
    val out = HashMap<String, Look>()
    if (o == null) return out
    for (mood in o.keys()) {
      val l = o.optJSONObject(mood) ?: continue
      val list = l.optJSONArray("shapes") ?: continue
      val shapes = ArrayList<Shape>()
      for (i in 0 until list.length()) {
        val s = list.optJSONObject(i) ?: continue
        // A piece that will not parse is left out. The rest of the flame still draws.
        val path = (try { PathParser.createPathFromPathData(s.optString("d")) } catch (_: Exception) { null }) ?: continue
        shapes.add(Shape(path, color(s.optString("fill")), color(s.optString("stroke")), s.optDouble("sw", 1.6).toFloat()))
      }
      if (shapes.isNotEmpty()) out[mood] = Look(l.optDouble("k", 1.0).toFloat(), color(l.optString("disc")), shapes)
    }
    return out
  }

  private fun lines(o: JSONObject?): Map<String, List<String>> {
    val out = HashMap<String, List<String>>()
    if (o != null) for (k in o.keys()) out[k] = strings(o.optJSONArray(k))
    return out
  }

  fun config(ctx: Context): Config {
    val raw = prefs(ctx).getString(KEY_CONFIG, null) ?: return OFF
    return try {
      val o = JSONObject(raw)
      val list = o.optJSONArray("apps") ?: JSONArray()
      val apps = ArrayList<App>()
      for (i in 0 until list.length()) {
        val a = list.getJSONObject(i)
        val pkg = a.optString("pkg")
        val ids = strings(a.optJSONArray("ids"))
        if (pkg.isNotEmpty() && ids.isNotEmpty()) apps.add(App(pkg, a.optString("name", "Reels"), ids, strings(a.optJSONArray("shared")), a.optBoolean("ask", false)))
      }
      val mode = o.optString("mode", STRICT).let { if (it == MEDIUM || it == EASY) it else STRICT }
      Config(
        o.optBoolean("on", false), maxOf(0, o.optInt("limit", 0)), mode, o.optBoolean("counter", true),
        o.optBoolean("shared", false), o.optBoolean("lookup", false), o.optBoolean("bumps", false), o.optBoolean("dim", false), o.optBoolean("ai", false),
        apps, looks(o.optJSONObject("looks")), lines(o.optJSONObject("lines")), strings(o.optJSONArray("gifs")),
      )
    } catch (_: Exception) {
      OFF
    }
  }

  fun setConfig(ctx: Context, json: String) {
    val p = prefs(ctx)
    val e = p.edit().putString(KEY_CONFIG, json)
    // The day the lock was first switched on. The streak starts there.
    if (p.getString(KEY_START, null) == null && (try { JSONObject(json).optBoolean("on", false) } catch (_: Exception) { false })) e.putString(KEY_START, today())
    e.apply()
  }

  /** Days from one 2026-12-22 style day to another. 0 when either will not parse. */
  private fun daysBetween(from: String, to: String): Int = try {
    val f = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
    ((f.parse(to)!!.time - f.parse(from)!!.time) / 86_400_000L).toInt()
  } catch (_: Exception) { 0 }

  /**
   * Days in a row without going past the limit, today included. Taking extra videos burns it
   * back to 0. Stopping at the wall keeps it.
   */
  fun streak(ctx: Context): Int {
    val p = prefs(ctx)
    val burnt = p.getString(KEY_BURNT, null)
    if (burnt != null) return maxOf(0, daysBetween(burnt, today()))
    val start = p.getString(KEY_START, null) ?: return 0
    return maxOf(0, daysBetween(start, today())) + 1
  }

  fun burnStreak(ctx: Context) {
    prefs(ctx).edit().putString(KEY_BURNT, today()).apply()
  }

  /** Today on this phone's clock, as 2026-12-22. A new day starts everything again. */
  fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  private fun counts(ctx: Context): JSONObject =
    try { JSONObject(prefs(ctx).getString(KEY_COUNTS, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }

  private fun sum(day: JSONObject?): Int {
    if (day == null) return 0
    var n = 0
    for (k in day.keys()) n += day.optInt(k, 0)
    return n
  }

  /** Everything counted today, all watched apps together. */
  fun total(ctx: Context): Int = sum(counts(ctx).optJSONObject(today()))

  /** `by` more for this app today (or fewer, never under zero). Returns today's new total. Days older than five weeks go. */
  fun add(ctx: Context, pkg: String, by: Int = 1): Int {
    val all = counts(ctx)
    val key = today()
    val day = all.optJSONObject(key) ?: JSONObject()
    day.put(pkg, maxOf(0, day.optInt(pkg, 0) + by))
    all.put(key, day)
    val days = ArrayList<String>()
    for (k in all.keys()) days.add(k)
    days.sort()
    while (days.size > KEEP_DAYS) all.remove(days.removeAt(0))
    prefs(ctx).edit().putString(KEY_COUNTS, all.toString()).apply()
    return sum(day)
  }

  /** Today's extras: videos granted past the limit, how many times the wall came up, and whether a look-up turned into scrolling. */
  private fun day(ctx: Context): JSONObject {
    val o = try { JSONObject(prefs(ctx).getString(KEY_TODAY, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
    return if (o.optString("day") == today()) o else JSONObject().put("day", today())
  }

  private fun save(ctx: Context, o: JSONObject) {
    prefs(ctx).edit().putString(KEY_TODAY, o.toString()).apply()
  }

  fun bonus(ctx: Context): Int = day(ctx).optInt("bonus", 0)

  /**
   * The wall came up. Returns true when easy mode offers its three more this time: every other
   * time at the wall, starting with the first. Walking out and straight back in is the same time.
   */
  fun wallEpisode(ctx: Context): Boolean {
    val o = day(ctx)
    val now = System.currentTimeMillis()
    if (now - o.optLong("wallAt", 0L) > EPISODE_MS) {
      val n = o.optInt("walls", 0) + 1
      o.put("walls", n).put("offer", n % 2 == 1)
    }
    save(ctx, o.put("wallAt", now))
    return o.optBoolean("offer", false)
  }

  /** Extras were handed out: `n` more allowed today, the offer is used, and one more grant is on the day's tally. */
  fun grant(ctx: Context, n: Int) {
    val o = day(ctx)
    save(ctx, o.put("bonus", o.optInt("bonus", 0) + n).put("offer", false).put("wallAt", System.currentTimeMillis()).put("grants", o.optInt("grants", 0) + 1))
  }

  fun grants(ctx: Context): Int = day(ctx).optInt("grants", 0)

  /** One more time the player was opened today. Returns the new number. */
  fun bumpVisits(ctx: Context): Int {
    val o = day(ctx)
    val n = o.optInt("visits", 0) + 1
    save(ctx, o.put("visits", n))
    return n
  }

  fun bumpVisitsPeek(ctx: Context): Int = day(ctx).optInt("visits", 0)

  /** One more on a plain tally for today: `enters` (times the player was found) or `swipes` (scrolls that brought a new video). */
  fun tally(ctx: Context, key: String) {
    val o = day(ctx)
    save(ctx, o.put(key, o.optInt(key, 0) + 1))
  }

  /**
   * For trying things out from Betterish's settings. `streak0` burns the streak, `streakNew` starts
   * one today, `today` wipes today's count, extras and scroll trap.
   */
  fun test(ctx: Context, action: String) {
    val p = prefs(ctx)
    val e = p.edit()
    when (action) {
      "streak0" -> e.putString(KEY_BURNT, today())
      "streakNew" -> e.remove(KEY_BURNT).putString(KEY_START, today())
      "today" -> {
        val all = counts(ctx)
        all.remove(today())
        e.putString(KEY_COUNTS, all.toString()).remove(KEY_TODAY)
      }
    }
    e.putLong(KEY_POKE, System.currentTimeMillis()).apply()
  }

  fun secs(ctx: Context): Int = day(ctx).optInt("secs", 0)

  fun addSecs(ctx: Context, n: Int) {
    if (n <= 0) return
    val o = day(ctx)
    save(ctx, o.put("secs", o.optInt("secs", 0) + n))
  }

  fun trapped(ctx: Context): Boolean = day(ctx).optBoolean("trapped", false)

  fun setTrapped(ctx: Context) {
    save(ctx, day(ctx).put("trapped", true))
  }

  /** For Betterish's screen: `{"day":"2026-12-22","bonus":3,"secs":540,"visits":4,"streak":5,"days":{"2026-12-22":{"com.instagram.android":12}}}`. */
  fun readJson(ctx: Context): String {
    val d = day(ctx)
    return JSONObject().put("day", today()).put("bonus", d.optInt("bonus", 0)).put("trapped", d.optBoolean("trapped", false))
      .put("secs", d.optInt("secs", 0)).put("visits", d.optInt("visits", 0)).put("streak", streak(ctx)).put("enters", d.optInt("enters", 0)).put("swipes", d.optInt("swipes", 0)).put("days", counts(ctx)).toString()
  }
}
