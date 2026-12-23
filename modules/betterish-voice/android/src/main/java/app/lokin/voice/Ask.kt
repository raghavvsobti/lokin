package app.lokin.voice

import android.annotation.SuppressLint
import android.app.Activity
import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** The quick ways in (assistant gesture, second icon, tile) all land here: open Flick listening, and leave. */
class AskActivity : Activity() {
  override fun onCreate(saved: Bundle?) {
    super.onCreate(saved)
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("betterish://Ai?talk=1")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: Exception) {
      // Betterish cannot open right now. Nothing to show.
    }
    finish()
  }
}

/** The Flick tile in the phone's quick settings. */
class AskTile : TileService() {
  override fun onStartListening() {
    qsTile?.apply { state = Tile.STATE_INACTIVE; updateTile() }
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  override fun onClick() {
    val open = Intent(this, AskActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      else @Suppress("DEPRECATION") startActivityAndCollapse(open)
    } catch (_: Exception) {
      // The phone refused. The tile does nothing rather than crash.
    }
  }
}
