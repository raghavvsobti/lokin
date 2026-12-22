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

/** Drag the flame-coloured knob to the right end to stop the alarm. `words` say what for. Screen readers get a plain Stop action. */
@SuppressLint("ViewConstructor")
class SlideView(ctx: Context, private val words: String, private val onAnswer: () -> Unit) : View(ctx) {
  private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#17140F") }
  private val knob = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FF5C39") }
  private val label = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FBF8F1"); textAlign = Paint.Align.CENTER; textSize = 17f * resources.displayMetrics.scaledDensity }
  private val arrow = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#17140F"); style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
  private var x = 0f
  private var dragging = false
  private var done = false

  init {
    contentDescription = "Slide to stop the alarm"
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
    c.drawText(words, width / 2f + r / 2, h / 2 - (label.descent() + label.ascent()) / 2, label)
    val cx = pad + r + x
    c.drawCircle(cx, h / 2, r, knob)
    arrow.strokeWidth = r * 0.14f
    val a = r * 0.3f
    c.drawLine(cx - a, h / 2, cx + a, h / 2, arrow)
    c.drawLine(cx + a * 0.2f, h / 2 - a * 0.8f, cx + a, h / 2, arrow)
    c.drawLine(cx + a * 0.2f, h / 2 + a * 0.8f, cx + a, h / 2, arrow)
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
    info.addAction(AccessibilityNodeInfo.AccessibilityAction(AccessibilityNodeInfo.ACTION_CLICK, "Stop the alarm"))
  }

  override fun performAccessibilityAction(action: Int, args: Bundle?): Boolean {
    if (action == AccessibilityNodeInfo.ACTION_CLICK) { if (!done) finish(); return true }
    return super.performAccessibilityAction(action, args)
  }
}
