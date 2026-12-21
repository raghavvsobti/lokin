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

/**
 * What Scroll lock keeps on the phone: the settings lokin's screen writes, how many Reels and
 * Shorts were scrolled each day, and today's extras. Plain preferences, shared by the screen and
 * the service.
 */
object ScrollStore {
  const val PREFS = "lokin_scroll"
  const val KEY_CONFIG = "config"
  private const val KEY_COUNTS = "counts"
  private const val KEY_TODAY = "today"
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
    val apps: List<App>, val looks: Map<String, Look>,
  )

  val OFF = Config(false, 0, STRICT, true, false, false, emptyList(), emptyMap())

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
        o.optBoolean("shared", false), o.optBoolean("lookup", false), apps, looks(o.optJSONObject("looks")),
      )
    } catch (_: Exception) {
      OFF
    }
  }

  fun setConfig(ctx: Context, json: String) {
    prefs(ctx).edit().putString(KEY_CONFIG, json).apply()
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

  fun addBonus(ctx: Context, n: Int) {
    val o = day(ctx)
    save(ctx, o.put("bonus", o.optInt("bonus", 0) + n))
  }

  /** One more time the wall came up today. Returns the new number. */
  fun bumpWalls(ctx: Context): Int {
    val o = day(ctx)
    val n = o.optInt("walls", 0) + 1
    save(ctx, o.put("walls", n))
    return n
  }

  fun trapped(ctx: Context): Boolean = day(ctx).optBoolean("trapped", false)

  fun setTrapped(ctx: Context) {
    save(ctx, day(ctx).put("trapped", true))
  }

  /** For lokin's screen: `{"day":"2026-12-22","bonus":3,"days":{"2026-12-22":{"com.instagram.android":12}}}`. */
  fun readJson(ctx: Context): String =
    JSONObject().put("day", today()).put("bonus", bonus(ctx)).put("trapped", trapped(ctx)).put("days", counts(ctx)).toString()
}
