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
 * What Scroll lock draws over Reels and Shorts: the flame with the running count, a small chip
 * that asks or tells one thing, and the wall once the day is spent. All are accessibility
 * overlays, which need no "draw over other apps" permission.
 */
class Overlays(private val ctx: Context) {
  /** One button on the wall. A button that is not `ready` shows its label greyed and does nothing. */
  class Action(val label: String, val primary: Boolean, val ready: Boolean, val tap: () -> Unit)

  private val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private var pill: LinearLayout? = null
  private var pillFlame: MascotView? = null
  private var pillCount: TextView? = null
  private var pillTag: TextView? = null
  private var chip: TextView? = null
  private var chipTouch = false
  private var wall: LinearLayout? = null
  private var wallFlame: MascotView? = null
  private var wallTitle: TextView? = null
  private var wallSub: TextView? = null
  private var wallButtons: LinearLayout? = null

  private fun dp(v: Int): Int = (v * ctx.resources.displayMetrics.density).toInt()

  private fun rounded(color: Int, radius: Int, stroke: Int? = null): GradientDrawable =
    GradientDrawable().apply {
      setColor(color)
      cornerRadius = dp(radius).toFloat()
      if (stroke != null) setStroke(dp(2), stroke)
    }

  private fun text(sp: Float, color: Int, bold: Boolean): TextView = TextView(ctx).apply {
    setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
    setTextColor(color)
    if (bold) typeface = Typeface.DEFAULT_BOLD
  }

  private fun params(w: Int, h: Int, touch: Boolean): WindowManager.LayoutParams {
    var flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
    if (!touch) flags = flags or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
    return WindowManager.LayoutParams(w, h, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, flags, PixelFormat.TRANSLUCENT)
  }

  /**
   * The flame and the count, top middle. Touches pass straight through. `tag` is a second, small
   * line ("From a friend"), or null. `hot` 0 is calm, 1 the last stretch, 2 the last one or over.
   */
  fun showPill(look: ScrollStore.Look?, count: String, tag: String?, hot: Int) {
    hideWall()
    if (pill == null) {
      val box = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(6), dp(4), dp(14), dp(4))
      }
      val flame = MascotView(ctx)
      val words = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(6), 0, 0, 0) }
      val n = text(16f, INK, true)
      val t = text(11f, INK, false)
      words.addView(n)
      words.addView(t)
      box.addView(flame, LinearLayout.LayoutParams(dp(34), dp(34)))
      box.addView(words)
      val lp = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, false)
      lp.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      lp.y = dp(44)
      if (!attach(box, lp)) return
      pill = box
      pillFlame = flame
      pillCount = n
      pillTag = t
    }
    pillFlame?.show(look, false)
    pillCount?.text = count
    pillTag?.text = tag ?: ""
    pillTag?.visibility = if (tag == null) View.GONE else View.VISIBLE
    val bg = when (hot) { 2 -> RED; 1 -> ORANGE; else -> CREAM }
    val fg = if (hot == 2) Color.WHITE else INK
    pill?.background = rounded(bg, 22, INK)
    pillCount?.setTextColor(fg)
    pillTag?.setTextColor(fg)
  }

  /** A line under the count. With `tap` it is a question to tap. Without, it only tells. */
  fun showChip(label: String, tap: (() -> Unit)?) {
    val touch = tap != null
    if (chip != null && chipTouch != touch) hideChip()
    val tv = chip ?: text(14f, CREAM, true).apply {
      setPadding(dp(16), dp(10), dp(16), dp(10))
      gravity = Gravity.CENTER
      minimumHeight = dp(44)
      background = rounded(INK, 22, CREAM)
      val lp = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, touch)
      lp.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      lp.y = dp(96)
      if (!attach(this, lp)) return
      chip = this
      chipTouch = touch
    }
    tv.text = label
    tv.setOnClickListener(if (tap == null) null else View.OnClickListener { tap.invoke() })
    tv.isClickable = touch
  }

  /** The wall: covers the player, takes every touch, and offers the ways on. */
  fun showWall(look: ScrollStore.Look?, title: String, sub: String, actions: List<Action>) {
    hidePill()
    hideChip()
    if (wall == null) {
      val box = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(Color.parseColor("#F717140F"))
        setPadding(dp(28), dp(28), dp(28), dp(28))
        // Swallow every touch, so nothing underneath can be scrolled.
        isClickable = true
      }
      val flame = MascotView(ctx)
      val t = text(30f, CREAM, true).apply { gravity = Gravity.CENTER; setPadding(0, dp(18), 0, 0) }
      val s = text(17f, Color.parseColor("#D8D2C4"), false).apply { gravity = Gravity.CENTER; setPadding(0, dp(10), 0, dp(24)) }
      val buttons = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
      val wide = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
      box.addView(flame, LinearLayout.LayoutParams(dp(150), dp(150)))
      box.addView(t, wide)
      box.addView(s, wide)
      box.addView(buttons, wide)
      val lp = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, true)
      lp.flags = lp.flags or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
      if (!attach(box, lp)) return
      wall = box
      wallFlame = flame
      wallTitle = t
      wallSub = s
      wallButtons = buttons
    }
    wallFlame?.show(look, true)
    wallTitle?.text = title
    wallSub?.text = sub
    val row = wallButtons ?: return
    // The buttons are redrawn each time: the wait on one of them counts down.
    row.removeAllViews()
    for (a in actions) {
      val fill = if (!a.ready) Color.parseColor("#3A362E") else if (a.primary) ORANGE else CREAM
      val b = text(18f, if (a.ready) INK else Color.parseColor("#A39D8F"), true).apply {
        gravity = Gravity.CENTER
        background = rounded(fill, 28)
        setPadding(dp(24), dp(14), dp(24), dp(14))
        minimumHeight = dp(56)
        text = a.label
        if (a.ready) setOnClickListener { a.tap() }
      }
      val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
      lp.topMargin = dp(10)
      row.addView(b, lp)
    }
  }

  fun hidePill() {
    pill?.let { detach(it) }
    pill = null
    pillFlame = null
    pillCount = null
    pillTag = null
  }

  fun hideChip() {
    chip?.let { detach(it) }
    chip = null
  }

  fun hideWall() {
    wall?.let { detach(it) }
    wall = null
    wallFlame = null
    wallTitle = null
    wallSub = null
    wallButtons = null
  }

  fun hideAll() {
    hidePill()
    hideChip()
    hideWall()
  }

  val wallUp: Boolean get() = wall != null

  private fun attach(v: View, lp: WindowManager.LayoutParams): Boolean =
    try { wm.addView(v, lp); true } catch (_: Exception) { false }

  private fun detach(v: View) {
    try { wm.removeView(v) } catch (_: Exception) { /* already gone */ }
  }

  companion object {
    private val INK = Color.parseColor("#17140F")
    private val CREAM = Color.parseColor("#FBF8F1")
    private val ORANGE = Color.parseColor("#FF5C39")
    private val RED = Color.parseColor("#E5484D")
  }
}
