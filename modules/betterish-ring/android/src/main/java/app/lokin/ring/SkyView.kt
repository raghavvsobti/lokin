package app.lokin.ring

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.view.View
import android.view.animation.LinearInterpolator
import java.util.Random
import kotlin.math.PI
import kotlin.math.sin

/** The sky of this hour: its colours, whether text on it is light, and what hangs in it. */
class Sky(val top: Int, val mid: Int, val low: Int, val hill: Int, val orb: Int, val light: Boolean, val stars: Boolean) {
  companion object {
    private fun c(s: String) = Color.parseColor(s)
    fun at(hour: Int): Sky = when (hour) {
      in 5..7 -> Sky(c("#2A2357"), c("#B9486F"), c("#FFA45C"), c("#1E1A3C"), c("#FFE08A"), true, true)
      in 8..15 -> Sky(c("#4FA3EE"), c("#A5D6FA"), c("#FFF1C9"), c("#5FBF8A"), c("#FFD447"), false, false)
      in 16..19 -> Sky(c("#3A2160"), c("#CF4A58"), c("#FFB04A"), c("#27183F"), c("#FFCF6B"), true, false)
      else -> Sky(c("#070B22"), c("#1B1E4A"), c("#4A2F6B"), c("#0A0D22"), c("#FBF3D9"), true, true)
    }
  }
}

/**
 * The background: the sky of this hour, a sun or moon, stars that twinkle at night, two hills and
 * embers drifting up. Slow on purpose. Still when the phone has animations switched off.
 */
class SkyView(ctx: Context, private val sky: Sky) : View(ctx) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val hill = Path()
  private var t = 0f
  private val rnd = Random(7)
  private val stars = List(46) { floatArrayOf(rnd.nextFloat(), rnd.nextFloat() * 0.5f, 0.6f + rnd.nextFloat() * 1.3f, rnd.nextFloat()) }
  private val embers = List(14) { floatArrayOf(rnd.nextFloat(), rnd.nextFloat(), 1.2f + rnd.nextFloat() * 2.4f, 0.6f + rnd.nextFloat()) }
  private var anim: ValueAnimator? = null

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (!motionOn(context)) return
    anim = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = 24_000
      repeatCount = ValueAnimator.INFINITE
      interpolator = LinearInterpolator()
      addUpdateListener { t = it.animatedValue as Float; invalidate() }
      start()
    }
  }

  override fun onDetachedFromWindow() { anim?.cancel(); anim = null; super.onDetachedFromWindow() }

  override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) {
    paint.shader = null
    bg.shader = LinearGradient(0f, 0f, 0f, h.toFloat(), intArrayOf(sky.top, sky.mid, sky.low), floatArrayOf(0f, 0.58f, 1f), Shader.TileMode.CLAMP)
  }

  private val bg = Paint()

  override fun onDraw(c: Canvas) {
    val w = width.toFloat()
    val h = height.toFloat()
    val d = resources.displayMetrics.density
    c.drawRect(0f, 0f, w, h, bg)
    paint.style = Paint.Style.FILL
    if (sky.stars) for (s in stars) {
      val a = 0.35f + 0.65f * (0.5f + 0.5f * sin((t * 8 + s[3]) * 2 * PI).toFloat())
      paint.color = Color.argb((a * 220).toInt(), 255, 250, 230)
      c.drawCircle(s[0] * w, s[1] * h, s[2] * d, paint)
    }
    val ox = w * 0.82f
    val oy = h * 0.13f
    for (i in 3 downTo 0) {
      paint.color = sky.orb
      paint.alpha = if (i == 0) 255 else 34
      c.drawCircle(ox, oy, (26f + i * (12f + 3f * sin(t * 6 * PI).toFloat())) * d, paint)
    }
    paint.color = sky.hill
    paint.alpha = 130
    hills(c, w, h, 0.80f, 0.045f, 0.6f)
    paint.alpha = 255
    hills(c, w, h, 0.88f, 0.035f, 2.4f)
    for (e in embers) {
      val y = 1f - ((e[1] + t * 2 * e[3]) % 1f)
      paint.color = Color.argb((150 * y).toInt().coerceIn(0, 150), 255, 180, 80)
      c.drawCircle((e[0] + 0.03f * sin((y * 6 + e[1]) * PI).toFloat()) * w, y * h, e[2] * d, paint)
    }
  }

  private fun hills(c: Canvas, w: Float, h: Float, base: Float, amp: Float, phase: Float) {
    hill.rewind()
    hill.moveTo(0f, h)
    var x = 0f
    while (x <= w + 24f) {
      hill.lineTo(x, h * (base + amp * sin(phase + x / w * 2 * PI).toFloat()))
      x += 24f
    }
    hill.lineTo(w, h)
    hill.close()
    c.drawPath(hill, paint)
  }

  companion object {
    fun motionOn(ctx: Context): Boolean =
      android.provider.Settings.Global.getFloat(ctx.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f
  }
}

/** Betterish's flame with rings of light around it, breathing. The rings beat with the alarm. */
class FlameView(ctx: Context, private var look: RingStyle.Look?) : View(ctx) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
  private var t = 0f
  private var anim: ValueAnimator? = null

  fun show(next: RingStyle.Look?) { look = next; invalidate() }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (!SkyView.motionOn(context)) return
    anim = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = 2400
      repeatCount = ValueAnimator.INFINITE
      interpolator = LinearInterpolator()
      addUpdateListener { t = it.animatedValue as Float; invalidate() }
      start()
    }
  }

  override fun onDetachedFromWindow() { anim?.cancel(); anim = null; super.onDetachedFromWindow() }

  override fun onDraw(c: Canvas) {
    val side = minOf(width, height).toFloat()
    val cx = width / 2f
    val cy = height / 2f
    paint.style = Paint.Style.FILL
    for (i in 0..2) {
      val p = (t + i / 3f) % 1f
      paint.color = Color.argb(((1f - p) * 70).toInt(), 255, 200, 90)
      c.drawCircle(cx, cy, side * (0.28f + 0.22f * p), paint)
    }
    val l = look ?: return
    val unit = side * 0.74f / GRID
    val breathe = 1f + 0.035f * sin(t * 2 * PI).toFloat()
    c.save()
    c.translate(cx - GRID * unit / 2, cy - GRID * unit / 2)
    c.scale(unit, unit)
    c.translate(BASE_X, BASE_Y)
    c.rotate(2.2f * sin(t * 2 * PI).toFloat())
    c.scale(l.k, l.k * breathe)
    c.translate(-BASE_X, -BASE_Y)
    for (s in l.shapes) {
      if (s.fill != null) { paint.style = Paint.Style.FILL; paint.color = s.fill; c.drawPath(s.path, paint) }
      if (s.stroke != null) { paint.style = Paint.Style.STROKE; paint.color = s.stroke; paint.strokeWidth = s.sw / l.k; c.drawPath(s.path, paint) }
    }
    c.restore()
  }

  companion object {
    private const val GRID = 64f
    private const val BASE_X = 32f
    private const val BASE_Y = 52f
  }
}
