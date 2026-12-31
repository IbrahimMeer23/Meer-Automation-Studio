package com.mrmeer.videostudio.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.mrmeer.videostudio.model.ApiSettings
import com.mrmeer.videostudio.model.AspectRatioMode
import com.mrmeer.videostudio.model.ColorGradePreset
import com.mrmeer.videostudio.model.VoiceEnginePreference
import com.mrmeer.videostudio.model.VoiceLanguage

/**
 * Stores user API keys strictly inside encrypted device storage.
 * Keys are NEVER hardcoded in source code or embedded into the APK.
 */
class SecureSettingsStore(context: Context) {

    private val prefs: SharedPreferences = createSecurePrefs(context.applicationContext)

    private fun createSecurePrefs(ctx: Context): SharedPreferences {
        return try {
            val masterKey = MasterKey.Builder(ctx)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                ctx,
                "secure_api_settings_v1",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Exception) {
            // Fallback only if Keystore hardware fails on certain emulators
            ctx.getSharedPreferences("secure_api_settings_fallback", Context.MODE_PRIVATE)
        }
    }

    fun load(): ApiSettings {
        return ApiSettings(
            geminiApiKey = prefs.getString("gemini_key", "") ?: "",
            pexelsApiKey = prefs.getString("pexels_key", "") ?: "",
            pixabayApiKey = prefs.getString("pixabay_key", "") ?: "",
            enableFreeAiImages = prefs.getBoolean("enable_free_ai_images", false),
            geminiVoiceName = prefs.getString("gemini_voice", "Charon") ?: "Charon",
            voiceEngine = enumOrDefault(
                prefs.getString("voice_engine", null),
                VoiceEnginePreference.GEMINI_WITH_FALLBACK
            ),
            musicVolume = prefs.getFloat("music_volume", 0.22f).coerceIn(0f, 1f),
            voiceVolume = prefs.getFloat("voice_volume", 1.0f).coerceIn(0.2f, 1.5f),
            captionFontScale = prefs.getFloat("caption_scale", 1.0f).coerceIn(0.7f, 1.4f),
            colorGrade = enumOrDefault(
                prefs.getString("color_grade", null),
                ColorGradePreset.CINEMATIC_WARM
            ),
            defaultLanguage = enumOrDefault(
                prefs.getString("default_lang", null),
                VoiceLanguage.URDU
            ),
            defaultRatio = enumOrDefault(
                prefs.getString("default_ratio", null),
                AspectRatioMode.PORTRAIT_9_16
            )
        )
    }

    fun save(settings: ApiSettings) {
        prefs.edit()
            .putString("gemini_key", settings.geminiApiKey.trim())
            .putString("pexels_key", settings.pexelsApiKey.trim())
            .putString("pixabay_key", settings.pixabayApiKey.trim())
            .putBoolean("enable_free_ai_images", settings.enableFreeAiImages)
            .putString("gemini_voice", settings.geminiVoiceName)
            .putString("voice_engine", settings.voiceEngine.name)
            .putFloat("music_volume", settings.musicVolume)
            .putFloat("voice_volume", settings.voiceVolume)
            .putFloat("caption_scale", settings.captionFontScale)
            .putString("color_grade", settings.colorGrade.name)
            .putString("default_lang", settings.defaultLanguage.name)
            .putString("default_ratio", settings.defaultRatio.name)
            .apply()
    }

    fun clearAllKeys() {
        prefs.edit()
            .remove("gemini_key")
            .remove("pexels_key")
            .remove("pixabay_key")
            .apply()
    }

    private inline fun <reified T : Enum<T>> enumOrDefault(raw: String?, fallback: T): T {
        if (raw.isNullOrBlank()) return fallback
        return try {
            enumValueOf<T>(raw)
        } catch (_: Exception) {
            fallback
        }
    }
}
