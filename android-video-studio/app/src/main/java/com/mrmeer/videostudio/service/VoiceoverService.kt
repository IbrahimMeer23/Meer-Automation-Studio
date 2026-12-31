package com.mrmeer.videostudio.service

import android.content.Context
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.mrmeer.videostudio.model.ApiSettings
import com.mrmeer.videostudio.model.VoiceEnginePreference
import com.mrmeer.videostudio.model.VoiceLanguage
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.File
import java.util.Locale
import kotlin.coroutines.resume

data class VoiceResult(
    val wavFile: File,
    val engineUsed: String,
    val rateLimitWarning: String? = null
)

/**
 * Generates voiceover using the user's Gemini API key first (if chosen),
 * and AUTOMATICALLY falls back to free unlimited Android on-device TTS
 * whenever Gemini hits a 429 rate limit or quota wall.
 */
class VoiceoverService(
    private val context: Context,
    private val geminiService: GeminiService
) {

    suspend fun synthesizeScene(
        text: String,
        language: VoiceLanguage,
        settings: ApiSettings,
        outFile: File
    ): VoiceResult {
        var warning: String? = null

        if (settings.voiceEngine == VoiceEnginePreference.GEMINI_WITH_FALLBACK) {
            try {
                geminiService.synthesizeSpeechWav(
                    apiKey = settings.geminiApiKey,
                    text = text,
                    voiceName = settings.geminiVoiceName,
                    outWavFile = outFile
                )
                return VoiceResult(outFile, "Gemini TTS (${settings.geminiVoiceName})")
            } catch (e: GeminiRateLimitException) {
                warning = "Gemini voiceover rate limit/quota reached — switched automatically to Free On-Device TTS."
            } catch (e: Exception) {
                warning = "Gemini TTS unavailable (${e.message}) — switched to Free On-Device TTS."
            }
        }

        val ok = synthesizeWithAndroidTts(text, language, outFile)
        if (!ok) {
            // Write short silent WAV so rendering continues cleanly instead of crashing
            writeSilentWav(outFile, durationSec = 4.0f)
        }
        return VoiceResult(
            wavFile = outFile,
            engineUsed = if (ok) "Android Free TTS (${language.bcp47})" else "Silent fallback",
            rateLimitWarning = warning
        )
    }

    private suspend fun synthesizeWithAndroidTts(
        text: String,
        language: VoiceLanguage,
        outFile: File
    ): Boolean = suspendCancellableCoroutine { cont ->
        var ttsRef: TextToSpeech? = null
        val locale = Locale.forLanguageTag(language.bcp47)
        val utteranceId = "utt_${System.nanoTime()}"

        ttsRef = TextToSpeech(context.applicationContext) { status ->
            val engine = ttsRef ?: run {
                if (cont.isActive) cont.resume(false)
                return@TextToSpeech
            }
            if (status != TextToSpeech.SUCCESS) {
                engine.shutdown()
                if (cont.isActive) cont.resume(false)
                return@TextToSpeech
            }
            val langResult = engine.setLanguage(locale)
            if (langResult == TextToSpeech.LANG_MISSING_DATA || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                engine.language = Locale.US
            }
            engine.setPitch(0.95f)
            engine.setSpeechRate(0.96f)
            engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(id: String?) {}
                override fun onDone(id: String?) {
                    engine.shutdown()
                    if (cont.isActive) cont.resume(outFile.exists() && outFile.length() > 100)
                }
                @Deprecated("Deprecated in Java")
                override fun onError(id: String?) {
                    engine.shutdown()
                    if (cont.isActive) cont.resume(false)
                }
            })
            val params = Bundle()
            val queued = engine.synthesizeToFile(text, params, outFile, utteranceId)
            if (queued != TextToSpeech.SUCCESS) {
                engine.shutdown()
                if (cont.isActive) cont.resume(false)
            }
        }

        cont.invokeOnCancellation {
            ttsRef?.shutdown()
        }
    }

    private fun writeSilentWav(outFile: File, durationSec: Float) {
        val sampleRate = 24000
        val samples = (sampleRate * durationSec).toInt()
        val dataSize = samples * 2
        val header = ByteArray(44)
        header[0] = 'R'.code.toByte(); header[1] = 'I'.code.toByte(); header[2] = 'F'.code.toByte(); header[3] = 'F'.code.toByte()
        putInt(header, 4, dataSize + 36)
        header[8] = 'W'.code.toByte(); header[9] = 'A'.code.toByte(); header[10] = 'V'.code.toByte(); header[11] = 'E'.code.toByte()
        header[12] = 'f'.code.toByte(); header[13] = 'm'.code.toByte(); header[14] = 't'.code.toByte(); header[15] = ' '.code.toByte()
        putInt(header, 16, 16)
        header[20] = 1; header[22] = 1
        putInt(header, 24, sampleRate)
        putInt(header, 28, sampleRate * 2)
        header[32] = 2; header[34] = 16
        header[36] = 'd'.code.toByte(); header[37] = 'a'.code.toByte(); header[38] = 't'.code.toByte(); header[39] = 'a'.code.toByte()
        putInt(header, 40, dataSize)
        outFile.outputStream().use {
            it.write(header)
            it.write(ByteArray(dataSize))
        }
    }

    private fun putInt(b: ByteArray, off: Int, v: Int) {
        b[off] = (v and 0xFF).toByte()
        b[off + 1] = ((v shr 8) and 0xFF).toByte()
        b[off + 2] = ((v shr 16) and 0xFF).toByte()
        b[off + 3] = ((v shr 24) and 0xFF).toByte()
    }
}
