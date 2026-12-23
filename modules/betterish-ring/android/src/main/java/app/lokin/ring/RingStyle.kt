package app.lokin.ring

import android.content.Context
import android.graphics.Color
import android.graphics.Path
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject

/**
 * How a ring looks and talks: the flame in its four moods, a line for what the alarm is for, and
 * the roasts for each snooze. Betterish writes the whole table once, so new lines need no new build
 * and everything works with Betterish closed.
 */
object RingStyle {
  private const val KEY = "style"

  class Shape(val path: Path, val fill: Int?, val stroke: Int?, val sw: Float)
  class Look(val k: Float, val shapes: List<Shape>)

  fun save(ctx: Context, json: String) { Rings.prefs(ctx).edit().putString(KEY, json).apply() }

  private fun root(ctx: Context): JSONObject = try { JSONObject(Rings.prefs(ctx).getString(KEY, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }

  private fun strings(a: JSONArray?): List<String> {
    val out = ArrayList<String>()
    if (a != null) for (i in 0 until a.length()) { val s = a.optString(i); if (s.isNotEmpty()) out.add(s) }
    return out
  }

  private fun color(s: String?): Int? = if (s.isNullOrEmpty()) null else try { Color.parseColor(s) } catch (_: Exception) { null }

  /** Bright on the first ring. Each snooze costs the flame some of its fire. */
  fun mood(used: Int): String = when { used <= 0 -> "blazing"; used == 1 -> "warm"; used == 2 -> "shivering"; else -> "asleep" }

  fun look(ctx: Context, mood: String): Look? {
    val l = root(ctx).optJSONObject("looks")?.optJSONObject(mood) ?: return null
    val list = l.optJSONArray("shapes") ?: return null
    val shapes = ArrayList<Shape>()
    for (i in 0 until list.length()) {
      val s = list.optJSONObject(i) ?: continue
      val path = (try { PathParser.createPathFromPathData(s.optString("d")) } catch (_: Exception) { null }) ?: continue
      shapes.add(Shape(path, color(s.optString("fill")), color(s.optString("stroke")), s.optDouble("sw", 1.6).toFloat()))
    }
    return if (shapes.isEmpty()) null else Look(l.optDouble("k", 1.0).toFloat(), shapes)
  }

  /** The line for a topic. The same one all day, another tomorrow. */
  fun quote(ctx: Context, topic: String): String {
    val q = root(ctx).optJSONObject("quotes") ?: return ""
    val list = strings(q.optJSONArray(topic)).ifEmpty { strings(q.optJSONArray("general")) }
    if (list.isEmpty()) return ""
    val day = (System.currentTimeMillis() / 86_400_000L).toInt()
    return list[day % list.size]
  }

  /** A roast for snooze number `n`, 1 is the first. Null when roasts are off. */
  fun roast(ctx: Context, topic: String, n: Int): String? {
    if (n < 1) return null
    val r = root(ctx).optJSONObject("roasts") ?: return null
    val levels = r.optJSONArray(topic) ?: r.optJSONArray("general") ?: return null
    if (levels.length() == 0) return null
    return strings(levels.optJSONArray(minOf(n, levels.length()) - 1)).ifEmpty { return null }.random()
  }

  fun slide(ctx: Context, topic: String): String = root(ctx).optJSONObject("slide")?.optString(topic)?.ifBlank { null } ?: "slide to stop"
}
