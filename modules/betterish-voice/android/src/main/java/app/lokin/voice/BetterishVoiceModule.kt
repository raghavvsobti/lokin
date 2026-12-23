package app.lokin.voice

import android.app.Activity
import android.app.role.RoleManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

/**
 * Talk to Flick. Listening opens the phone's own speech screen, so Betterish never holds the
 * microphone. Speaking uses the phone's own voices: any of them, at a chosen speed and pitch, and
 * it says when it starts and stops so the screen can offer Stop.
 */
class BetterishVoiceModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private val main = Handler(Looper.getMainLooper())
  private var waiting: Promise? = null
  private var tts: TextToSpeech? = null
  private var ready = false
  private val queue = ArrayList<(TextToSpeech?) -> Unit>()
  private var count = 0
  private var current = ""

  private fun speech(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)

  private fun tell(on: Boolean) {
    try { sendEvent("speaking", mapOf("on" to on)) } catch (_: Exception) { /* the screen is gone */ }
  }

  private val progress = object : UtteranceProgressListener() {
    override fun onStart(id: String?) { if (id == current) tell(true) }
    override fun onDone(id: String?) { if (id == current) tell(false) }
    @Deprecated("Deprecated in Java")
    override fun onError(id: String?) { if (id == current) tell(false) }
    override fun onStop(id: String?, interrupted: Boolean) { if (id == current) tell(false) }
  }

  /** Run with the phone's voice engine once it is up. Null when the phone has none. Always on the main thread. */
  private fun withTts(run: (TextToSpeech?) -> Unit) = main.post {
    if (ready) { run(tts); return@post }
    queue.add(run)
    if (tts != null) return@post
    tts = TextToSpeech(ctx.applicationContext) { status ->
      main.post {
        val ok = status == TextToSpeech.SUCCESS
        if (ok) tts?.setOnUtteranceProgressListener(progress) else { try { tts?.shutdown() } catch (_: Exception) { }; tts = null }
        ready = ok
        val all = ArrayList(queue)
        queue.clear()
        for (job in all) job(tts)
      }
    }
  }

  private val icon: ComponentName get() = ComponentName(ctx.packageName, "app.lokin.voice.AskIcon")

  override fun definition() = ModuleDefinition {
    Name("BetterishVoice")
    Events("speaking")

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

    // English and Hindi voices installed on this phone: [{ id, lang, net }]. `net` ones need the internet.
    AsyncFunction("voices") { promise: Promise ->
      withTts { t ->
        val out = ArrayList<Map<String, Any>>()
        try {
          for (v in t?.voices ?: emptySet()) {
            val lang = v.locale?.language ?: continue
            if (lang != "en" && lang != "hi") continue
            if (v.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) == true) continue
            out.add(mapOf("id" to v.name, "lang" to v.locale.toLanguageTag(), "net" to v.isNetworkConnectionRequired))
          }
        } catch (_: Exception) { /* an engine that lists nothing still speaks */ }
        promise.resolve(out)
      }
    }

    // Read aloud. `voice` is an id from `voices`, or "" for the phone's usual voice in `lang`. Cuts off what it was saying.
    Function("speak") { text: String, lang: String, voice: String, rate: Double, pitch: Double ->
      val id = "betterish-${++count}"
      current = id
      withTts { t ->
        if (t == null || id != current) { if (t == null) tell(false); return@withTts }
        try {
          val picked = if (voice.isEmpty()) null else t.voices?.firstOrNull { it.name == voice }
          if (picked != null) t.voice = picked
          else { val want = Locale.forLanguageTag(lang); if (t.isLanguageAvailable(want) >= TextToSpeech.LANG_AVAILABLE) t.language = want }
          t.setSpeechRate(rate.toFloat().coerceIn(0.5f, 2f))
          t.setPitch(pitch.toFloat().coerceIn(0.5f, 2f))
          if (t.speak(text.take(TextToSpeech.getMaxSpeechInputLength() - 1), TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) tell(false)
        } catch (_: Exception) {
          tell(false)
        }
      }
    }

    Function("hush") {
      current = ""
      main.post {
        try { if (ready) tts?.stop() } catch (_: Exception) { }
        tell(false)
      }
    }

    // The second home screen icon that opens straight into Flick.
    Function("iconOn") { ctx.packageManager.getComponentEnabledSetting(icon) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED }
    Function("setIcon") { on: Boolean ->
      ctx.packageManager.setComponentEnabledSetting(icon, if (on) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, PackageManager.DONT_KILL_APP)
    }

    // True when Betterish is the phone's assistant: the side key or corner swipe opens Flick.
    Function("isAssistant") {
      Build.VERSION.SDK_INT >= 29 && (ctx.getSystemService(Context.ROLE_SERVICE) as? RoleManager)?.isRoleHeld(RoleManager.ROLE_ASSISTANT) == true
    }
    AsyncFunction("openAssistSettings") {
      val flags = Intent.FLAG_ACTIVITY_NEW_TASK
      try { ctx.startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS).addFlags(flags)) }
      catch (_: Exception) { ctx.startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS).addFlags(flags)) }
      true
    }

    OnDestroy {
      waiting = null
      current = ""
      main.post {
        try { tts?.shutdown() } catch (_: Exception) { }
        tts = null
        ready = false
        queue.clear()
      }
    }
  }

  companion object { private const val LISTEN = 7207 }
}
