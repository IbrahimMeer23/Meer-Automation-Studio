package com.mrmeer.videostudio.model

enum class AspectRatioMode(val label: String, val width: Int, val height: Int) {
    PORTRAIT_9_16("9:16 Shorts / Reels", 1080, 1920),
    LANDSCAPE_16_9("16:9 YouTube", 1920, 1080)
}

enum class VoiceLanguage(val label: String, val bcp47: String, val promptHint: String) {
    URDU("Urdu (اردو / Roman Urdu)", "ur-PK", "Natural Pakistani Urdu"),
    HINDI("Hindi (हिंदी)", "hi-IN", "Natural Indian Hindi"),
    ENGLISH("English", "en-US", "Clear cinematic English")
}

enum class VoiceEnginePreference(val label: String) {
    GEMINI_WITH_FALLBACK("Gemini TTS (Auto Free Fallback on Limit)"),
    ON_DEVICE_ONLY("Android Free TTS (Unlimited / Offline)"),
    CUSTOM_AUDIO("My Uploaded Audio (MP3 / WAV)")
}

enum class VisualSourceType(val label: String) {
    PEXELS_VIDEO("Pexels Stock Video"),
    PIXABAY_VIDEO("Pixabay Stock Video"),
    NASA_VIDEO("NASA Public Domain Video"),
    COMMONS_VIDEO("Wikimedia Commons (PD / CC0) Video"),
    COMMONS_IMAGE("Wikimedia Commons (PD / CC0) Image"),
    FREE_AI_IMAGE("Free AI Image"),
    STOCK_IMAGE("Stock Image"),
    USER_FILE("My Gallery File"),
    FALLBACK_GRADIENT("Cinematic Card")
}

enum class ColorGradePreset(val label: String) {
    CINEMATIC_WARM("Cinematic Warm"),
    MOODY_TEAL("Teal & Amber"),
    CLEAN_CRISP("Clean Broadcast"),
    NOIR_CONTRAST("Deep Contrast")
}

data class SceneItem(
    val id: String,
    val index: Int,
    val narrationText: String,
    val captionText: String,
    val visualQuery: String,
    val durationSec: Float,
    val isHook: Boolean = false,
    val visualSource: VisualSourceType = VisualSourceType.FALLBACK_GRADIENT,
    val mediaUrl: String? = null,
    val mediaId: String? = null,
    val localPath: String? = null,
    val isVideo: Boolean = false,
    val audioPath: String? = null,
    val voiceUsed: String? = null,
    val errorNote: String? = null
)

data class VideoProject(
    val id: String = "active_project",
    val title: String = "Untitled Video",
    val topic: String = "",
    val fullScript: String = "",
    val aspectRatio: AspectRatioMode = AspectRatioMode.PORTRAIT_9_16,
    val targetDurationSec: Int = 30,
    val language: VoiceLanguage = VoiceLanguage.URDU,
    val colorGrade: ColorGradePreset = ColorGradePreset.CINEMATIC_WARM,
    val scenes: List<SceneItem> = emptyList(),
    val usedMediaIds: Set<String> = emptySet(),
    val lastCompletedStep: String = "idle",
    val customMusicUri: String? = null,
    val customVoiceoverUri: String? = null,
    val outputVideoPath: String? = null,
    val outputThumbnailPath: String? = null,
    val galleryUri: String? = null,
    val galleryThumbnailUri: String? = null,
    val rateLimitNotice: String? = null,
    val updatedAtMs: Long = System.currentTimeMillis()
)

data class RenderProgress(
    val isRunning: Boolean = false,
    val percent: Int = 0,
    val stageLabel: String = "",
    val detail: String = "",
    val error: String? = null,
    val canResume: Boolean = false
)

data class AgentSource(
    val title: String,
    val url: String
)

data class AgentMessage(
    val id: String,
    val text: String,
    val isUser: Boolean,
    val sources: List<AgentSource> = emptyList()
)

data class ApiSettings(
    val geminiApiKey: String = "",
    val pexelsApiKey: String = "",
    val pixabayApiKey: String = "",
    val enableFreeAiImages: Boolean = false,
    val geminiVoiceName: String = "Charon",
    val voiceEngine: VoiceEnginePreference = VoiceEnginePreference.GEMINI_WITH_FALLBACK,
    val musicVolume: Float = 0.22f,
    val voiceVolume: Float = 1.0f,
    val captionFontScale: Float = 1.0f,
    val colorGrade: ColorGradePreset = ColorGradePreset.CINEMATIC_WARM,
    val defaultLanguage: VoiceLanguage = VoiceLanguage.URDU,
    val defaultRatio: AspectRatioMode = AspectRatioMode.PORTRAIT_9_16
)
