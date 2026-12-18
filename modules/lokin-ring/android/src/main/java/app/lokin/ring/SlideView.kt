package app.lokin.ring

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo

/** "Slide to answer": drag the green phone to the right end. Screen readers get a plain Answer action. */
@SuppressLint("ViewConstructor")
class SlideView(ctx: Context, private val onAnswer: () -> Unit) : View(ctx) {
  private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#1f2937") }
  private val knob = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#22c55e") }
  private val label = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#d1d5db"); textAlign = Paint.Align.CENTER; textSize = 17f * resources.displayMetrics.scaledDensity }
  private val icon = context.getDrawable(android.R.drawable.sym_action_call)?.mutate()?.apply { setTint(Color.WHITE) }
  private var x = 0f
  private var dragging = false
  private var done = false

  init {
    contentDescription = "Slide to answer"
    isFocusable = true
    isClickable = true
  }

  private val pad get() = height * 0.08f
  private val r get() = height / 2f - pad
  private val maxX get() = width - 2 * (r + pad)

  override fun onDraw(c: Canvas) {
    val h = height.toFloat()
    c.drawRoundRect(RectF(0f, 0f, width.toFloat(), h), h / 2, h / 2, track)
    label.alpha = (255 * (1 - (x / maxOf(1f, maxX)))).toInt().coerceIn(0, 255)
    c.drawText("slide to answer", width / 2f + r / 2, h / 2 - (label.descent() + label.ascent()) / 2, label)
    val cx = pad + r + x
    c.drawCircle(cx, h / 2, r, knob)
    icon?.let { val s = (r * 0.9f).toInt(); it.setBounds((cx - s / 2).toInt(), (h / 2 - s / 2).toInt(), (cx + s / 2).toInt(), (h / 2 + s / 2).toInt()); it.draw(c) }
  }

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(e: MotionEvent): Boolean {
    if (done) return true
    val cx = pad + r + x
    when (e.actionMasked) {
      MotionEvent.ACTION_DOWN -> { dragging = Math.abs(e.x - cx) < r * 1.6f; if (dragging) parent.requestDisallowInterceptTouchEvent(true); return dragging }
      MotionEvent.ACTION_MOVE -> if (dragging) { x = (e.x - pad - r).coerceIn(0f, maxX); invalidate() }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> if (dragging) {
        dragging = false
        if (x > maxX * 0.75f) finish() else springBack()
      }
    }
    return true
  }

  private fun finish() {
    done = true
    performHapticFeedback(HapticFeedbackConstants.CONFIRM)
    ValueAnimator.ofFloat(x, maxX).setDuration(120).apply { addUpdateListener { x = it.animatedValue as Float; invalidate() } }.start()
    postDelayed({ onAnswer() }, 140)
  }

  private fun springBack() {
    ValueAnimator.ofFloat(x, 0f).setDuration(220).apply { addUpdateListener { x = it.animatedValue as Float; invalidate() } }.start()
  }

  override fun performClick(): Boolean { super.performClick(); return true }

  override fun onInitializeAccessibilityNodeInfo(info: AccessibilityNodeInfo) {
    super.onInitializeAccessibilityNodeInfo(info)
    info.addAction(AccessibilityNodeInfo.AccessibilityAction(AccessibilityNodeInfo.ACTION_CLICK, "Answer and stop the alarm"))
  }

  override fun performAccessibilityAction(action: Int, args: Bundle?): Boolean {
    if (action == AccessibilityNodeInfo.ACTION_CLICK) { if (!done) finish(); return true }
    return super.performAccessibilityAction(action, args)
  }
}
