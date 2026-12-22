package app.lokin.scroll

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import java.io.File

/**
 * What Scroll lock draws over Reels and Shorts: the flame with the running count, a fade that
 * deepens as the flame dies, a small chip that asks or tells one thing, and the cover: a full
 * screen that stops the scroll, for a breather or for the wall. All are accessibility overlays,
 * which need no "draw over other apps" permission.
 */
class Overlays(private val ctx: Context) {
  /** One button on a cover. A button that is not `ready` shows its label greyed and does nothing. */
  class Action(val label: String, val primary: Boolean, val ready: Boolean, val tap: () -> Unit)

  private val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private var shade: View? = null
  private var pill: LinearLayout? = null
  private var pillFlame: MascotView? = null
  private var pillCount: TextView? = null
  private var pillTag: TextView? = null
  private var pillText = ""
  private var pillTouch = false
  private var pillSmall = false
  /** What a tap on the flame does. Null lets touches pass through to the video. */
  var onPill: (() -> Unit)? = null
  private var chip: TextView? = null
  private var chipTouch = false
  private var cover: LinearLayout? = null
  private var coverGif: ImageView? = null
  private var coverFlame: MascotView? = null
  private var coverTitle: TextView? = null
  private var coverSub: TextView? = null
  private var coverButtons: LinearLayout? = null
  private var coverCredit: TextView? = null
  private var coverKey = ""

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

  /** A dark veil over the whole player, 0 (none) to 255. Touches pass through. The video gets duller as the flame dies. */
  fun showShade(alpha: Int) {
    if (alpha <= 0) { hideShade(); return }
    val v = shade ?: View(ctx).also {
      val lp = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, false)
      lp.flags = lp.flags or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
      if (!attach(it, lp)) return
      shade = it
    }
    v.setBackgroundColor(Color.argb(minOf(200, alpha), 23, 20, 15))
  }

  fun hideShade() {
    shade?.let { detach(it) }
    shade = null
  }

  /**
   * The flame with the count beside it, top middle, like a streak badge. Touches pass straight
   * through. `tag` is a second, small line ("Last one"), or null. `hot` 0 is calm, 1 the
   * last stretch, 2 the last one or over. `small` is the quiet badge on a friend's Reel: the
   * flame and the number, nothing else, so it covers less of the sender's name.
   */
  fun showPill(look: ScrollStore.Look?, count: String, tag: String?, hot: Int, small: Boolean = false) {
    val touch = onPill != null
    if (pill != null && (pillTouch != touch || pillSmall != small)) hidePill()
    if (pill == null) {
      val box = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        if (small) setPadding(dp(6), dp(2), dp(12), dp(2)) else setPadding(dp(6), dp(4), dp(16), dp(4))
      }
      val flame = MascotView(ctx)
      val words = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(if (small) 2 else 4), 0, 0, 0) }
      val n = text(if (small) 17f else 24f, CREAM, true).apply { if (small) includeFontPadding = false }
      val t = text(11f, CREAM, false)
      words.addView(n)
      words.addView(t)
      val side = dp(if (small) 28 else 40)
      box.addView(flame, LinearLayout.LayoutParams(side, side).apply { gravity = Gravity.CENTER_VERTICAL })
      box.addView(words)
      if (touch) {
        box.minimumHeight = dp(if (small) 36 else 48)
        box.contentDescription = "Open lokinAi"
        box.setOnClickListener { onPill?.invoke() }
      }
      val lp = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, touch)
      lp.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      lp.y = dp(44)
      if (!attach(box, lp)) return
      pillTouch = touch
      pillSmall = small
      pill = box
      pillFlame = flame
      pillCount = n
      pillTag = t
      pillText = ""
    }
    pillFlame?.show(look, false)
    pillCount?.text = count
    pillTag?.text = tag ?: ""
    pillTag?.visibility = if (tag == null) View.GONE else View.VISIBLE
    pill?.background = rounded(Color.parseColor("#E617140F"), if (pillSmall) 18 else 26, when (hot) { 2 -> RED; 1 -> ORANGE; else -> CREAM })
    pillCount?.setTextColor(when (hot) { 2 -> RED; 1 -> ORANGE; else -> CREAM })
    // Each new video makes the flame jump: the count is felt, not only read.
    if (pillText.isNotEmpty() && pillText != count) {
      pillFlame?.let { f ->
        f.animate().cancel()
        f.scaleX = 1.35f
        f.scaleY = 1.35f
        f.animate().scaleX(1f).scaleY(1f).setDuration(260).start()
      }
    }
    pillText = count
  }

  /** A line under the count. With `tap` it is a question to tap. Without, it only tells. */
  fun showChip(label: String, tap: (() -> Unit)?) {
    val touch = tap != null
    if (chip != null && chipTouch != touch) hideChip()
    var tv = chip
    if (tv == null) {
      val made = text(14f, CREAM, true).apply {
        setPadding(dp(16), dp(10), dp(16), dp(10))
        gravity = Gravity.CENTER
        minimumHeight = dp(44)
        background = rounded(INK, 22, CREAM)
      }
      val lp = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, touch)
      lp.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      lp.y = dp(104)
      if (!attach(made, lp)) return
      chip = made
      chipTouch = touch
      tv = made
    }
    tv.text = label
    if (tap == null) tv.setOnClickListener(null) else tv.setOnClickListener { tap.invoke() }
    tv.isClickable = touch
  }

  private fun loadGif(into: ImageView, path: String): Boolean = try {
    val file = File(path)
    if (!file.exists()) false
    else if (Build.VERSION.SDK_INT >= 28) {
      val d = ImageDecoder.decodeDrawable(ImageDecoder.createSource(file))
      into.setImageDrawable(d)
      if (d is AnimatedImageDrawable) d.start()
      true
    } else {
      val b = BitmapFactory.decodeFile(path)
      if (b == null) false else { into.setImageBitmap(b); true }
    }
  } catch (_: Exception) {
    false
  }

  /**
   * The cover: hides the player and takes every touch. `key` names this showing: the same key
   * again only refreshes the words and buttons, so a GIF keeps playing while a wait counts down.
   * With a GIF that loads, it leads and the flame sits small. Without, the flame leads.
   */
  fun showCover(key: String, look: ScrollStore.Look?, gif: String?, title: String, sub: String, actions: List<Action>) {
    hidePill()
    hideChip()
    hideShade()
    if (cover == null) {
      val box = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(Color.parseColor("#F717140F"))
        setPadding(dp(28), dp(28), dp(28), dp(28))
        // Swallow every touch, so nothing underneath can be scrolled.
        isClickable = true
      }
      val image = ImageView(ctx).apply {
        scaleType = ImageView.ScaleType.FIT_CENTER
        adjustViewBounds = true
      }
      val flame = MascotView(ctx)
      val t = text(28f, CREAM, true).apply { gravity = Gravity.CENTER; setPadding(0, dp(16), 0, 0) }
      val s = text(17f, Color.parseColor("#D8D2C4"), false).apply { gravity = Gravity.CENTER; setPadding(0, dp(10), 0, dp(20)) }
      val buttons = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
      val credit = text(11f, Color.parseColor("#8F897B"), false).apply { gravity = Gravity.CENTER; setPadding(0, dp(14), 0, 0); text = "Powered by GIPHY" }
      val wide = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
      box.addView(image, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(220)))
      box.addView(flame, LinearLayout.LayoutParams(dp(150), dp(150)))
      box.addView(t, wide)
      box.addView(s, wide)
      box.addView(buttons, wide)
      box.addView(credit, wide)
      val lp = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, true)
      lp.flags = lp.flags or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
      if (!attach(box, lp)) return
      cover = box
      coverGif = image
      coverFlame = flame
      coverTitle = t
      coverSub = s
      coverButtons = buttons
      coverCredit = credit
      coverKey = ""
    }
    if (coverKey != key) {
      coverKey = key
      val image = coverGif
      val shown = gif != null && image != null && loadGif(image, gif)
      coverGif?.visibility = if (shown) View.VISIBLE else View.GONE
      coverCredit?.visibility = if (shown) View.VISIBLE else View.GONE
      coverFlame?.let {
        val side = dp(if (shown) 64 else 150)
        val lp = LinearLayout.LayoutParams(side, side)
        lp.topMargin = if (shown) dp(12) else 0
        it.layoutParams = lp
      }
    }
    coverFlame?.show(look, true)
    coverTitle?.text = title
    coverSub?.text = sub
    val row = coverButtons ?: return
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

  fun hideCover() {
    if (Build.VERSION.SDK_INT >= 28) (coverGif?.drawable as? AnimatedImageDrawable)?.stop()
    cover?.let { detach(it) }
    cover = null
    coverGif = null
    coverFlame = null
    coverTitle = null
    coverSub = null
    coverButtons = null
    coverCredit = null
    coverKey = ""
  }

  fun hideAll() {
    hidePill()
    hideChip()
    hideShade()
    hideCover()
  }

  val coverUp: Boolean get() = cover != null

  private fun attach(v: View, lp: WindowManager.LayoutParams): Boolean =
    try { wm.addView(v, lp); true } catch (_: Exception) { false }

  private fun detach(v: View) {
    try { wm.removeView(v) } catch (_: Exception) { /* already gone */ }
  }

  companion object {
    private val INK = Color.parseColor("#17140F")
    private val CREAM = Color.parseColor("#FBF8F1")
    private val ORANGE = Color.parseColor("#FF5C39")
    private val RED = Color.parseColor("#FF6B6B")
  }
}
