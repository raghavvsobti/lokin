package app.lokin.ring

import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Date

/**
 * The ring screen. It looks like an incoming call from lokin: the alarm's name in the middle,
 * Snooze above, and a slider at the bottom. Slide right to answer: the ringing stops and lokin opens.
 */
class RingActivity : Activity() {
  companion object { const val CLOSE = "app.lokin.ring.CLOSE" }

  private val closer = object : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { finish() } }

  private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)

  override fun onCreate(saved: Bundle?) {
    super.onCreate(saved)
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(closer, IntentFilter(CLOSE), Context.RECEIVER_NOT_EXPORTED)
    else @Suppress("UnspecifiedRegisterReceiverFlag") registerReceiver(closer, IntentFilter(CLOSE))
    setContentView(build(intent))
  }

  override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); setContentView(build(i)) }

  override fun onDestroy() { try { unregisterReceiver(closer) } catch (_: Exception) { }; super.onDestroy() }

  // Back does not silence an alarm. Stop it with the slider or Snooze.
  @Deprecated("Deprecated in Java")
  override fun onBackPressed() { }

  private fun text(s: String, sp: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
    text = s; setTextColor(color); setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); gravity = Gravity.CENTER
    if (bold) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
  }

  private fun build(i: Intent): View {
    val title = i.getStringExtra("title")?.ifBlank { null } ?: "Alarm"
    val body = i.getStringExtra("body") ?: ""
    val left = i.getIntExtra("snoozeLeft", 0)
    val gap = i.getIntExtra("snoozeMin", 5)

    val root = FrameLayout(this).apply {
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(Color.parseColor("#111827"), Color.parseColor("#0b0f17")))
    }
    val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; setPadding(dp(24f).toInt(), dp(72f).toInt(), dp(24f).toInt(), dp(40f).toInt()) }
    root.addView(col, FrameLayout.LayoutParams(-1, -1))

    col.addView(text("lokin is calling", 15f, Color.parseColor("#9ca3af")))
    val face = FrameLayout(this).apply { background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.parseColor("#1f2937")); setStroke(dp(2f).toInt(), Color.parseColor("#374151")) } }
    val bell = ImageView(this).apply { setImageResource(android.R.drawable.ic_lock_idle_alarm); setColorFilter(Color.WHITE) }
    face.addView(bell, FrameLayout.LayoutParams(dp(52f).toInt(), dp(52f).toInt(), Gravity.CENTER))
    col.addView(face, LinearLayout.LayoutParams(dp(120f).toInt(), dp(120f).toInt()).apply { topMargin = dp(48f).toInt() })
    col.addView(text(title, 32f, Color.WHITE, true).apply { setPadding(0, dp(28f).toInt(), 0, 0) }, LinearLayout.LayoutParams(-1, -2))
    col.addView(text(DateFormat.getTimeFormat(this).format(Date()), 18f, Color.parseColor("#d1d5db")).apply { setPadding(0, dp(8f).toInt(), 0, 0) })
    if (body.isNotBlank() && body != title) col.addView(text(body, 16f, Color.parseColor("#9ca3af")).apply { setPadding(0, dp(6f).toInt(), 0, 0) }, LinearLayout.LayoutParams(-1, -2))

    col.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f))

    if (left > 0) {
      val snooze = text("Snooze $gap min", 17f, Color.WHITE, true).apply {
        background = GradientDrawable().apply { cornerRadius = dp(28f); setColor(Color.parseColor("#374151")) }
        minHeight = dp(56f).toInt()
        isClickable = true; isFocusable = true
        contentDescription = "Snooze $gap minutes"
        setOnClickListener { Rings.snooze(this@RingActivity, intent); finish() }
      }
      col.addView(snooze, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(20f).toInt() })
    }

    col.addView(SlideView(this) { answer() }, LinearLayout.LayoutParams(-1, dp(76f).toInt()))
    return root
  }

  private fun answer() {
    Rings.stop(this)
    val url = intent.getStringExtra("url")?.ifBlank { null } ?: "lokin://Main"
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    if (Build.VERSION.SDK_INT >= 26 && km.isKeyguardLocked) {
      km.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() { try { startActivity(open) } catch (_: Exception) { }; finish() }
        override fun onDismissCancelled() { finish() }
        override fun onDismissError() { finish() }
      })
    } else {
      try { startActivity(open) } catch (_: Exception) { }
      finish()
    }
  }
}
