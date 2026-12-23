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
import android.os.Handler
import android.os.Looper
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Calendar
import java.util.Date

/**
 * The ring screen: the sky of this hour, the time, Betterish's flame, and a line for what the alarm is
 * for. Slide to stop: the ringing ends and Betterish opens. Each snooze answers with a roast, takes some
 * fire from the flame, and the next ring opens with it.
 */
class RingActivity : Activity() {
  companion object {
    const val CLOSE = "app.lokin.ring.CLOSE"
    private const val ROAST_MS = 2600L
  }

  private val closer = object : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { if (!roasting) finish() } }
  private val handler = Handler(Looper.getMainLooper())
  private var clock: TextView? = null
  private var roasting = false
  private val tick = object : Runnable {
    override fun run() { clock?.text = timeText(); handler.postDelayed(this, 5000) }
  }

  private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()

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
    handler.post(tick)
  }

  override fun onNewIntent(i: Intent) {
    super.onNewIntent(i)
    setIntent(i)
    roasting = false
    handler.removeCallbacksAndMessages(null)
    setContentView(build(i))
    handler.post(tick)
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    try { unregisterReceiver(closer) } catch (_: Exception) { }
    super.onDestroy()
  }

  // Back does not silence an alarm. Stop it with the slider or Snooze.
  @Deprecated("Deprecated in Java")
  override fun onBackPressed() { }

  private val heavy: Typeface by lazy {
    (if (Build.VERSION.SDK_INT >= 26) try { resources.getFont(R.font.betterish_heavy) } catch (_: Exception) { null } else null) ?: Typeface.DEFAULT_BOLD
  }

  private fun timeText(): String = DateFormat.getTimeFormat(this).format(Date())

  private fun text(s: String, sp: Float, color: Int, face: Typeface? = null) = TextView(this).apply {
    text = s
    setTextColor(color)
    setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
    gravity = Gravity.CENTER
    if (face != null) typeface = face
  }

  private fun box(color: Int, radius: Float, stroke: Int? = null) = GradientDrawable().apply {
    setColor(color)
    cornerRadius = dp(radius).toFloat()
    if (stroke != null) setStroke(dp(1.5f), stroke)
  }

  private fun build(i: Intent): View {
    val title = i.getStringExtra("title")?.ifBlank { null } ?: "Alarm"
    val body = i.getStringExtra("body") ?: ""
    val topic = i.getStringExtra("topic")?.ifBlank { null } ?: "general"
    val own = i.getStringExtra("line") ?: ""
    val left = i.getIntExtra("snoozeLeft", 0)
    val gap = i.getIntExtra("snoozeMin", 5)
    val used = i.getIntExtra("used", 0)

    val sky = Sky.at(Calendar.getInstance().get(Calendar.HOUR_OF_DAY))
    val ink = Color.parseColor("#17140F")
    val cream = Color.parseColor("#FBF8F1")
    val on = if (sky.light) cream else ink
    val soft = if (sky.light) Color.argb(215, 251, 248, 241) else Color.argb(215, 23, 20, 15)

    val root = FrameLayout(this)
    root.addView(SkyView(this, sky), FrameLayout.LayoutParams(-1, -1))
    val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
    val side = dp(24f)
    col.setPadding(side, dp(56f), side, dp(36f))
    root.setOnApplyWindowInsetsListener { _, insets ->
      if (Build.VERSION.SDK_INT >= 30) {
        val b = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        col.setPadding(side + b.left, b.top + dp(28f), side + b.right, b.bottom + dp(24f))
      }
      insets
    }
    // Wide screens (an open foldable) keep the column readable.
    val wide = resources.displayMetrics.widthPixels > dp(560f)
    root.addView(col, FrameLayout.LayoutParams(if (wide) dp(520f) else -1, -1, Gravity.CENTER_HORIZONTAL))

    val time = text(timeText(), 68f, on, heavy)
    clock = time
    col.addView(time, LinearLayout.LayoutParams(-1, -2))
    col.addView(text(title, 28f, on, heavy).apply { setPadding(0, dp(2f), 0, 0) }, LinearLayout.LayoutParams(-1, -2))
    if (body.isNotBlank() && body != title) col.addView(text(body, 16f, soft).apply { setPadding(0, dp(4f), 0, 0) }, LinearLayout.LayoutParams(-1, -2))

    val flame = FlameView(this, RingStyle.look(this, RingStyle.mood(used)))
    col.addView(flame, LinearLayout.LayoutParams(-1, 0, 1f).apply { topMargin = dp(8f); bottomMargin = dp(8f) })

    // First ring: why you set it. After a snooze: the roast you earned.
    val roast = RingStyle.roast(this, topic, used)
    val line = roast ?: own.ifBlank { null } ?: RingStyle.quote(this, topic)
    val card = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = box(if (roast != null) Color.parseColor("#FFD447") else cream, 24f, ink)
      setPadding(dp(20f), dp(16f), dp(20f), dp(16f))
    }
    val said = text(line, 20f, ink, heavy)
    val sub = text(if (used == 1) "Snoozed once" else "Snoozed $used times", 13f, Color.parseColor("#4A4235"))
    if (used > 0) card.addView(sub, LinearLayout.LayoutParams(-1, -2))
    card.addView(said, LinearLayout.LayoutParams(-1, -2))
    if (line.isNotBlank()) col.addView(card, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(18f) })

    val controls = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    if (left > 0) {
      val snooze = text("Snooze $gap min. $left left", 17f, on, heavy).apply {
        background = box(if (sky.light) Color.argb(60, 251, 248, 241) else Color.argb(28, 23, 20, 15), 28f, soft)
        minHeight = dp(56f)
        isClickable = true
        isFocusable = true
        contentDescription = "Snooze $gap minutes, $left left"
      }
      snooze.setOnClickListener {
        if (roasting) return@setOnClickListener
        val reply = RingStyle.roast(this, topic, used + 1)
        if (reply == null) { Rings.snooze(this, intent); finish(); return@setOnClickListener }
        // Quiet at once. The roast stays for a moment, then the screen goes.
        roasting = true
        Rings.snooze(this, intent)
        flame.show(RingStyle.look(this, RingStyle.mood(used + 1)))
        card.background = box(Color.parseColor("#FFD447"), 24f, ink)
        said.text = reply
        sub.text = "Back in $gap minutes"
        if (sub.parent == null) card.addView(sub)
        card.announceForAccessibility(reply)
        controls.animate().alpha(0f).setDuration(200).start()
        controls.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        card.animate().scaleX(1.04f).scaleY(1.04f).setDuration(220).start()
        handler.postDelayed({ if (roasting) finish() }, ROAST_MS)
      }
      controls.addView(snooze, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(16f) })
    }
    controls.addView(SlideView(this, RingStyle.slide(this, topic)) { if (!roasting) answer() }, LinearLayout.LayoutParams(-1, dp(76f)))
    col.addView(controls, LinearLayout.LayoutParams(-1, -2))
    return root
  }

  private fun answer() {
    Rings.stop(this)
    val url = intent.getStringExtra("url")?.ifBlank { null } ?: "betterish://"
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
