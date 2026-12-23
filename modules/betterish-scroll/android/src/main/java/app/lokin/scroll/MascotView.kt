package app.lokin.scroll

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.view.View

/**
 * Betterish's flame, drawn from the same shapes the app draws it with: a 64 by 64 grid, standing on
 * y = 52, scaled from its feet so a smaller mood sits on the same ground.
 */
class MascotView(ctx: Context) : View(ctx) {
  private var look: ScrollStore.Look? = null
  private var disc = false
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }

  fun show(next: ScrollStore.Look?, withDisc: Boolean) {
    look = next
    disc = withDisc
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val l = look ?: return
    val unit = minOf(width, height) / GRID
    canvas.save()
    canvas.scale(unit, unit)
    if (disc && l.disc != null) {
      paint.style = Paint.Style.FILL
      paint.color = l.disc
      canvas.drawCircle(GRID / 2f, GRID / 2f, GRID / 2f, paint)
    }
    canvas.translate(BASE_X, BASE_Y)
    canvas.scale(l.k, l.k)
    canvas.translate(-BASE_X, -BASE_Y)
    for (s in l.shapes) {
      if (s.fill != null) {
        paint.style = Paint.Style.FILL
        paint.color = s.fill
        canvas.drawPath(s.path, paint)
      }
      if (s.stroke != null) {
        paint.style = Paint.Style.STROKE
        paint.color = s.stroke
        // The outline keeps its weight however small the mood draws the flame.
        paint.strokeWidth = s.sw / l.k
        canvas.drawPath(s.path, paint)
      }
    }
    canvas.restore()
  }

  companion object {
    private const val GRID = 64f
    private const val BASE_X = 32f
    private const val BASE_Y = 52f
  }
}
