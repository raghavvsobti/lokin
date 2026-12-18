package app.lokin.ring

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The alarm clock fired: ring what is due and set the next one. */
class RingReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val due = Rings.takeDue(ctx)
    // Two alarms at the same minute ring once, with the first one's name.
    due.firstOrNull()?.let { Rings.ring(ctx, it) }
    Rings.arm(ctx)
  }
}

/** Stop and Snooze from the notification, when the ring screen is not in front. */
class RingAction : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    if (intent.action == "snooze") Rings.snooze(ctx, intent) else Rings.stop(ctx)
    ctx.sendBroadcast(Intent(RingActivity.CLOSE).setPackage(ctx.packageName))
  }
}

/** After a restart, a time change or an app update, set the next ring again. */
class RingBoot : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) { Rings.arm(ctx) }
}
