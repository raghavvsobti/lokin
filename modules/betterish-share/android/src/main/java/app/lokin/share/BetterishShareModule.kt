package app.lokin.share

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.webkit.MimeTypeMap
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/**
 * Photos shared to Betterish from another app (Gallery, WhatsApp, Chrome). Each one is copied into
 * Betterish's cache the moment it arrives, because the other app's permission to read it ends soon after.
 */
class BetterishShareModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BetterishShare")
    Events("share")

    // The photos the app was opened with. Read once: a second call returns nothing.
    Function("take") {
      val a = appContext.currentActivity ?: return@Function emptyList<String>()
      val out = copy(a.intent)
      if (out.isNotEmpty()) a.intent = Intent(Intent.ACTION_MAIN)
      out
    }

    OnNewIntent { intent ->
      val out = copy(intent)
      if (out.isNotEmpty()) {
        appContext.currentActivity?.intent = Intent(Intent.ACTION_MAIN)
        sendEvent("share", mapOf("uris" to out))
      }
    }
  }

  private fun copy(intent: Intent?): List<String> {
    if (intent == null) return emptyList()
    val type = intent.type ?: ""
    if (!type.startsWith("image/")) return emptyList()
    val uris: List<Uri> = when (intent.action) {
      Intent.ACTION_SEND -> listOfNotNull(stream(intent))
      Intent.ACTION_SEND_MULTIPLE -> streams(intent)
      else -> emptyList()
    }
    val ctx = appContext.reactContext ?: return emptyList()
    val dir = File(ctx.cacheDir, "shared").apply { mkdirs() }
    return uris.take(10).mapIndexedNotNull { i, u ->
      try {
        val mime = ctx.contentResolver.getType(u) ?: type
        val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime) ?: "jpg"
        val f = File(dir, "${System.currentTimeMillis()}-$i.$ext")
        ctx.contentResolver.openInputStream(u)?.use { input -> f.outputStream().use { input.copyTo(it) } } ?: return@mapIndexedNotNull null
        Uri.fromFile(f).toString()
      } catch (_: Exception) { null }
    }
  }

  @Suppress("DEPRECATION")
  private fun stream(i: Intent): Uri? =
    if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java) else i.getParcelableExtra(Intent.EXTRA_STREAM)

  @Suppress("DEPRECATION")
  private fun streams(i: Intent): List<Uri> =
    (if (Build.VERSION.SDK_INT >= 33) i.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) else i.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)) ?: emptyList()
}
