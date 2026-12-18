package app.lokin.talk

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** "Not now" on an add-to-Squad notification: that contact is not offered again. */
class NotNowReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val key = intent.getStringExtra("key") ?: return
    Talk.addSkip(ctx, key)
    (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(intent.getIntExtra("id", 0))
  }
}
