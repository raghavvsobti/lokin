package app.lokin.voice

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

/**
 * Talk to lokinAi. Listening opens the phone's own speech screen, so lokin never holds the
 * microphone. Speaking uses the phone's own voice.
 */
class LokinVoiceModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private var waiting: Promise? = null
  private var tts: TextToSpeech? = null
  private var ready = false
  private var next: Pair<String, String>? = null

  private fun speech(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)

  private fun say(text: String, lang: String) {
    val t = tts ?: return
    val want = Locale.forLanguageTag(lang)
    if (t.isLanguageAvailable(want) >= TextToSpeech.LANG_AVAILABLE) t.language = want
    t.speak(text.take(TextToSpeech.getMaxSpeechInputLength() - 1), TextToSpeech.QUEUE_FLUSH, null, "lokin")
  }

  override fun definition() = ModuleDefinition {
    Name("LokinVoice")

    Function("canListen") { speech().resolveActivity(ctx.packageManager) != null }

    // The words heard, or null when the person closed it or nothing was heard.
    AsyncFunction("listen") { lang: String, prompt: String, promise: Promise ->
      val activity = appContext.currentActivity
      waiting?.resolve(null)
      waiting = null
      if (activity == null) {
        promise.resolve(null)
      } else {
        waiting = promise
        try {
          activity.startActivityForResult(speech().putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_PROMPT, prompt), LISTEN)
        } catch (_: Exception) {
          waiting = null
          promise.resolve(null)
        }
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == LISTEN) {
        val heard = if (payload.resultCode == Activity.RESULT_OK) payload.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() else null
        waiting?.resolve(heard)
        waiting = null
      }
    }

    Function("speak") { text: String, lang: String ->
      if (ready) {
        say(text, lang)
      } else {
        next = Pair(text, lang)
        if (tts == null) {
          tts = TextToSpeech(ctx) { status ->
            ready = status == TextToSpeech.SUCCESS
            val n = next
            next = null
            if (ready && n != null) say(n.first, n.second)
          }
        }
      }
    }

    Function("hush") {
      next = null
      if (ready) tts?.stop()
    }

    OnDestroy {
      waiting = null
      tts?.shutdown()
      tts = null
      ready = false
    }
  }

  companion object { private const val LISTEN = 7207 }
}
