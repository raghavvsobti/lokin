package app.lokin.scroll

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

/**
 * The two things Scroll lock draws over Reels and Shorts: a small running count while there is
 * room left, and a wall once the day's limit is spent. Both are accessibility overlays, which
 * need no "draw over other apps" permission.
 */
class Overlays(private val ctx: Context, private val onLeave: () -> Unit) {
  private val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private var pill: TextView? = null
  private var wall: LinearLayout? = null
  private var wallTitle: TextView? = null
  private var wallButton: TextView? = null

  private fun dp(v: Int): Int = (v * ctx.resources.displayMetrics.density).toInt()

  private fun rounded(color: Int, radius: Int, stroke: Int? = null): GradientDrawable =
    GradientDrawable().apply {
      setColor(color)
      cornerRadius = dp(radius).toFloat()
      if (stroke != null) setStroke(dp(2), stroke)
    }

  /** The running count, top middle. Touches pass straight through it. */
  fun showPill(count: Int, limit: Int) {
    hideWall()
    val left = limit - count
    val tv = pill ?: TextView(ctx).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      typeface = Typeface.DEFAULT_BOLD
      setPadding(dp(14), dp(7), dp(14), dp(7))
      gravity = Gravity.CENTER
      val lp = WindowManager.LayoutParams(
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
        PixelFormat.TRANSLUCENT,
      )
      lp.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      lp.y = dp(46)
      if (!attach(this, lp)) return
      pill = this
    }
    tv.text = "$count / $limit"
    // Cream while there is plenty left, orange for the last fifth, red on the last one.
    val (bg, fg) = when {
      left <= 1 -> Pair(Color.parseColor("#E5484D"), Color.WHITE)
      left <= maxOf(2, limit / 5) -> Pair(Color.parseColor("#FF5C39"), Color.parseColor("#17140F"))
      else -> Pair(Color.parseColor("#FBF8F1"), Color.parseColor("#17140F"))
    }
    tv.background = rounded(bg, 18, Color.parseColor("#17140F"))
    tv.setTextColor(fg)
  }

  /** The wall: covers the player, takes every touch, and offers the one way out. */
  fun showWall(name: String, limit: Int) {
    hidePill()
    if (wall == null) {
      val box = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(Color.parseColor("#F717140F"))
        setPadding(dp(28), dp(28), dp(28), dp(28))
        // Swallow every touch, so nothing underneath can be scrolled.
        isClickable = true
      }
      val title = TextView(ctx).apply {
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 30f)
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(Color.parseColor("#FBF8F1"))
        gravity = Gravity.CENTER
      }
      val sub = TextView(ctx).apply {
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTextColor(Color.parseColor("#D8D2C4"))
        gravity = Gravity.CENTER
        text = "Scroll lock from lokin. It opens again tomorrow. The rest of the app still works."
        setPadding(0, dp(12), 0, dp(28))
      }
      val button = TextView(ctx).apply {
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(Color.parseColor("#17140F"))
        gravity = Gravity.CENTER
        background = rounded(Color.parseColor("#FF5C39"), 28)
        setPadding(dp(28), dp(16), dp(28), dp(16))
        minimumHeight = dp(56)
        setOnClickListener { onLeave() }
      }
      box.addView(title, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
      box.addView(sub, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
      box.addView(button, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))
      val lp = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT,
      )
      if (!attach(box, lp)) return
      wall = box
      wallTitle = title
      wallButton = button
    }
    wallTitle?.text = if (limit == 1) "That’s your 1 for today" else "That’s your $limit for today"
    wallButton?.text = "Leave $name"
  }

  fun hidePill() {
    pill?.let { detach(it) }
    pill = null
  }

  fun hideWall() {
    wall?.let { detach(it) }
    wall = null
    wallTitle = null
    wallButton = null
  }

  fun hideAll() {
    hidePill()
    hideWall()
  }

  val wallUp: Boolean get() = wall != null

  private fun attach(v: View, lp: WindowManager.LayoutParams): Boolean =
    try { wm.addView(v, lp); true } catch (_: Exception) { false }

  private fun detach(v: View) {
    try { wm.removeView(v) } catch (_: Exception) { /* already gone */ }
  }
}
