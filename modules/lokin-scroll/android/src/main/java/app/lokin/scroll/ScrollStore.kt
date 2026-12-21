package app.lokin.scroll

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * What Scroll lock keeps on the phone: the settings lokin's screen writes, and how many Reels and
 * Shorts were scrolled each day. Plain preferences, shared by the screen and the service.
 */
object ScrollStore {
  const val PREFS = "lokin_scroll"
  const val KEY_CONFIG = "config"
  private const val KEY_COUNTS = "counts"
  private const val KEEP_DAYS = 35

  /** One watched app: its package, what its feed is called ("Reels"), and the view ids its player goes by. */
  data class App(val pkg: String, val name: String, val ids: List<String>)

  /** `limit` is how many a day. `counter` shows the running count over the player. */
  data class Config(val on: Boolean, val limit: Int, val counter: Boolean, val apps: List<App>)

  val OFF = Config(false, 0, true, emptyList())

  fun prefs(ctx: Context): SharedPreferences = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun config(ctx: Context): Config {
    val raw = prefs(ctx).getString(KEY_CONFIG, null) ?: return OFF
    return try {
      val o = JSONObject(raw)
      val list = o.optJSONArray("apps") ?: JSONArray()
      val apps = ArrayList<App>()
      for (i in 0 until list.length()) {
        val a = list.getJSONObject(i)
        val idsJson = a.optJSONArray("ids") ?: JSONArray()
        val ids = ArrayList<String>()
        for (j in 0 until idsJson.length()) ids.add(idsJson.getString(j))
        val pkg = a.optString("pkg")
        if (pkg.isNotEmpty() && ids.isNotEmpty()) apps.add(App(pkg, a.optString("name", "Reels"), ids))
      }
      Config(o.optBoolean("on", false), maxOf(0, o.optInt("limit", 0)), o.optBoolean("counter", true), apps)
    } catch (_: Exception) {
      OFF
    }
  }

  fun setConfig(ctx: Context, json: String) {
    prefs(ctx).edit().putString(KEY_CONFIG, json).apply()
  }

  /** Today on this phone's clock, as 2026-12-22. A new day starts the count again. */
  fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  private fun counts(ctx: Context): JSONObject =
    try { JSONObject(prefs(ctx).getString(KEY_COUNTS, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }

  /** Everything scrolled today, all watched apps together. */
  fun total(ctx: Context): Int {
    val day = counts(ctx).optJSONObject(today()) ?: return 0
    var sum = 0
    for (k in day.keys()) sum += day.optInt(k, 0)
    return sum
  }

  /** One more for this app today. Returns today's new total. Days older than five weeks are dropped. */
  fun add(ctx: Context, pkg: String): Int {
    val all = counts(ctx)
    val key = today()
    val day = all.optJSONObject(key) ?: JSONObject()
    day.put(pkg, day.optInt(pkg, 0) + 1)
    all.put(key, day)
    val days = ArrayList<String>()
    for (k in all.keys()) days.add(k)
    days.sort()
    while (days.size > KEEP_DAYS) all.remove(days.removeAt(0))
    prefs(ctx).edit().putString(KEY_COUNTS, all.toString()).apply()
    var sum = 0
    for (k in day.keys()) sum += day.optInt(k, 0)
    return sum
  }

  /** For lokin's screen: `{"day":"2026-12-22","days":{"2026-12-22":{"com.instagram.android":12}}}`. */
  fun readJson(ctx: Context): String = JSONObject().put("day", today()).put("days", counts(ctx)).toString()
}
