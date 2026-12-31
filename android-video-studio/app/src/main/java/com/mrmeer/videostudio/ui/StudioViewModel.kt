package com.mrmeer.videostudio.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.mrmeer.videostudio.VideoStudioApp
import com.mrmeer.videostudio.model.ApiSettings
import com.mrmeer.videostudio.model.AgentMessage
import com.mrmeer.videostudio.model.AgentSource
import com.mrmeer.videostudio.model.AspectRatioMode
import com.mrmeer.videostudio.model.ColorGradePreset
import com.mrmeer.videostudio.model.RenderProgress
import com.mrmeer.videostudio.model.SceneItem
import com.mrmeer.videostudio.model.VideoProject
import com.mrmeer.videostudio.model.VisualSourceType
import com.mrmeer.videostudio.model.VoiceLanguage
import com.mrmeer.videostudio.render.FrameVideoRenderer
import com.mrmeer.videostudio.service.GeminiRateLimitException
import com.mrmeer.videostudio.service.GeminiService
import com.mrmeer.videostudio.service.StockMediaService
import com.mrmeer.videostudio.service.WebResearchResult
import com.mrmeer.videostudio.service.WebResearchService
import com.mrmeer.videostudio.service.VoiceoverService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.io.FileOutputStream
import java.util.UUID

class StudioViewModel(application: Application) : AndroidViewModel(application) {

    private val flowImageMaxBytes = 64L * 1024L * 1024L
    private val flowImportFreeSpaceReserve = 512L * 1024L * 1024L
    private val app = application as VideoStudioApp
    private val settingsStore = app.settingsStore
    private val checkpointStore = app.checkpointStore

    private val geminiService = GeminiService()
    private val stockMediaService = StockMediaService(File(app.filesDir, "media_cache"))
    private val webResearchService = WebResearchService()
    private val voiceoverService = VoiceoverService(app, geminiService)
    private val renderer = FrameVideoRenderer(app)

    private val _settings = MutableStateFlow(settingsStore.load())
    val settings: StateFlow<ApiSettings> = _settings.asStateFlow()

    private val _project = MutableStateFlow(
        checkpointStore.load() ?: VideoProject(
            aspectRatio = _settings.value.defaultRatio,
            language = _settings.value.defaultLanguage,
            colorGrade = _settings.value.colorGrade
        )
    )
    val project: StateFlow<VideoProject> = _project.asStateFlow()

    private val _progress = MutableStateFlow(RenderProgress())
    val progress: StateFlow<RenderProgress> = _progress.asStateFlow()

    private val _statusBanner = MutableStateFlow<String?>(null)
    val statusBanner: StateFlow<String?> = _statusBanner.asStateFlow()

    private val _agentMessages = MutableStateFlow(listOf(createAgentWelcomeMessage()))
    val agentMessages: StateFlow<List<AgentMessage>> = _agentMessages.asStateFlow()

    fun dismissBanner() {
        _statusBanner.value = null
    }

    private fun createAgentWelcomeMessage() = AgentMessage(
        id = UUID.randomUUID().toString(),
        text = "Video storyboard banao, Flow prompt Chrome mein kholo, images import karo, phir voiceover aur MP4 phone par render karo. Google login/password app ko nahi dena.",
        isUser = false
    )

    fun submitAgentTask(rawTask: String) {
        val task = rawTask.trim()
        if (task.isBlank()) return
        if (_progress.value.isRunning) {
            _statusBanner.value = "Pehle current task complete hone dein."
            return
        }

        addAgentMessage(task, isUser = true)
        if (task.matches(Regex("(?i)^(render|export|render video|render a video|export video|finish video)$"))) {
            if (_project.value.scenes.isEmpty()) {
                addAgentMessage("Render karne ke liye pehle topic se video task start karein ya script scenes banayein.")
                return
            }
            viewModelScope.launch {
                addAgentMessage("Existing scenes ko phone par MP4 mein render kar raha hoon.")
                if (renderProjectNow()) {
                    addAgentMessage("Render complete. Video Gallery ke Movies/TopicVideoStudio folder mein save hui.")
                } else {
                    addAgentMessage("Render ruk gaya. Upar diye gaye error ko dekh kar retry karein.")
                }
            }
            return
        }

        val createCommand = Regex("(?i)^(please\\s+)?(create|make|generate|produce)\\b").containsMatchIn(task)
        val extractedTopic = extractVideoTopic(task)
        if (createCommand && extractedTopic == task) {
            addAgentMessage("Abhi main video creation aur render tasks perform karta hoon. Try: Create a video about Mars.")
            return
        }
        val topic = extractedTopic.ifBlank { _project.value.topic }.trim()
        if (topic.isBlank()) {
            addAgentMessage("Task mein topic likhein, jaise: Create a video about Mars.")
            return
        }

        _project.update {
            it.copy(
                topic = topic,
                fullScript = "",
                scenes = emptyList(),
                usedMediaIds = emptySet(),
                lastCompletedStep = "idle",
                outputVideoPath = null,
                outputThumbnailPath = null,
                galleryUri = null,
                galleryThumbnailUri = null,
                rateLimitNotice = null
            )
        }
        checkpointStore.save(_project.value)
        viewModelScope.launch {
            _progress.value = RenderProgress(true, 2, "Web research", "Searching a public source...")
            addAgentMessage("Public web par ${_project.value.language.label} Wikipedia source dhoondh raha hoon.")
            val research = try {
                webResearchService.researchTopic(topic, _project.value.language)
            } catch (e: Exception) {
                addAgentMessage("Web research unavailable: ${e.message ?: "network error"}. Editable offline draft ke saath video task continue kar raha hoon.")
                null
            }
            if (research != null) {
                addAgentMessage(
                    "Source mil gaya: ${research.title}. Iska extract script context aur final video credit card ke liye use hoga.",
                    sources = listOf(AgentSource(research.title, research.url))
                )
            } else {
                addAgentMessage("Public source nahi mila. App offline editable draft banayegi; facts publish se pehle verify karein.")
            }

            if (!generateScriptNow(_project.value, research)) return@launch
            if (!prepareAssetsNow(resumeOnlyMissing = true)) return@launch
            if (renderProjectNow()) {
                addAgentMessage("Task complete: script/scenes, available visuals, voiceover aur MP4 render ho gaye.")
            } else {
                addAgentMessage("Task render step par ruk gaya. Error upar dikh raha hai; retry kar sakte hain.")
            }
        }
    }

    fun prepareFlowTask(rawTask: String) {
        val task = rawTask.trim()
        if (task.isBlank()) return
        if (_progress.value.isRunning) {
            _statusBanner.value = "Pehle current task complete hone dein."
            return
        }
        val topic = extractVideoTopic(task).ifBlank { task }.trim()
        val current = _project.value
        val looksLikeScript = task.length > 200 && (task.contains('\n') || task.contains(Regex("[.!?।۔]")))
        val (script, scenes) = if (looksLikeScript) {
            task to geminiService.splitScriptIntoScenes(task, current.targetDurationSec)
        } else {
            geminiService.buildOfflineScriptAndScenes(
                topic = topic,
                targetDurationSec = current.targetDurationSec,
                language = current.language
            )
        }
        addAgentMessage(task, isUser = true)
        _project.update {
            it.copy(
                title = topic.take(36),
                topic = topic,
                fullScript = script,
                scenes = scenes,
                usedMediaIds = emptySet(),
                lastCompletedStep = "script_ready",
                outputVideoPath = null,
                outputThumbnailPath = null,
                galleryUri = null,
                galleryThumbnailUri = null,
                rateLimitNotice = "Flow task uses your Chrome session. Script is an editable offline draft; review it before rendering."
            )
        }
        checkpointStore.save(_project.value)
        addAgentMessage("Storyboard tayyar hai. Open Flow dabane par prompt clipboard mein copy hoga aur tumhara Chrome khulega. Flow mein khud generate/download karke images yahan import karein; app tumhara Google password nahi leti.")
    }

    fun importFlowImages(uris: List<Uri>) {
        val targetScenes = _project.value.scenes.filter { it.narrationText.isNotBlank() }
        if (targetScenes.isEmpty()) {
            _statusBanner.value = "Pehle Agent tab mein Flow storyboard tayyar karein."
            return
        }
        if (uris.isEmpty()) return

        viewModelScope.launch {
            val importedFiles = mutableMapOf<String, File>()
            var failed = 0
            var nextSceneIndex = 0
            for ((inputIndex, uri) in uris.withIndex()) {
                if (nextSceneIndex >= targetScenes.size) break
                if (app.filesDir.usableSpace < flowImportFreeSpaceReserve) {
                    failed += uris.size - inputIndex
                    break
                }
                val target = targetScenes[nextSceneIndex]
                val file = copyUriToCache(
                    uri,
                    "flow_${target.id}.img",
                    maxBytes = flowImageMaxBytes
                )
                if (file == null) {
                    failed++
                    continue
                }
                if (app.filesDir.usableSpace < flowImportFreeSpaceReserve) {
                    file.delete()
                    failed++
                    failed += uris.size - inputIndex - 1
                    break
                }
                importedFiles[target.id] = file
                nextSceneIndex++
            }

            if (importedFiles.isEmpty()) {
                _statusBanner.value = "No images imported. Check file access, keep 512 MB free, and use images under 64 MB."
                return@launch
            }
            _project.update { project ->
                project.copy(
                    scenes = project.scenes.map { scene ->
                        val file = importedFiles[scene.id] ?: return@map scene
                        scene.copy(
                            visualSource = VisualSourceType.USER_FILE,
                            localPath = file.absolutePath,
                            mediaId = "flow_${scene.id}",
                            mediaUrl = null,
                            isVideo = false,
                            errorNote = null
                        )
                    },
                    lastCompletedStep = "assets_scene_${importedFiles.size}"
                )
            }
            checkpointStore.save(_project.value)
            val detail = "Imported ${importedFiles.size} Flow image(s) into the first storyboard scenes."
            _statusBanner.value = if (failed > 0) {
                "$detail $failed image(s) could not be imported (read, size, or storage limit)."
            } else detail
            addAgentMessage(_statusBanner.value ?: detail)
        }
    }

    fun finishFlowVideo() {
        if (_project.value.scenes.isEmpty()) {
            _statusBanner.value = "Prepare a Flow storyboard first."
            return
        }
        if (_progress.value.isRunning) {
            _statusBanner.value = "Pehle current task complete hone dein."
            return
        }
        viewModelScope.launch {
            addAgentMessage("Imported images check karke voiceover aur local MP4 render start kar raha hoon.")
            if (!prepareAssetsNow(resumeOnlyMissing = true)) return@launch
            if (renderProjectNow()) {
                addAgentMessage("Flow images ke saath video render complete hua.")
            } else {
                addAgentMessage("Render ruk gaya. Error upar dikh raha hai; retry karein.")
            }
        }
    }

    private fun addAgentMessage(text: String, isUser: Boolean = false, sources: List<AgentSource> = emptyList()) {
        val message = AgentMessage(
            id = UUID.randomUUID().toString(),
            text = text,
            isUser = isUser,
            sources = sources
        )
        _agentMessages.update { (it + message).takeLast(100) }
    }

    private fun extractVideoTopic(task: String): String {
        val createVideoPrefix = Regex(
            "(?i)^(please\\s+)?(create|make|generate|produce)\\s+(me\\s+)?(a\\s+)?(video|short|reel)\\s+(about|on|for|of)\\s+"
        )
        return createVideoPrefix.replaceFirst(task, "").trim()
    }

    fun updateSettings(newSettings: ApiSettings) {
        _settings.value = newSettings
        settingsStore.save(newSettings)
        _project.update {
            it.copy(
                colorGrade = newSettings.colorGrade,
                language = newSettings.defaultLanguage,
                aspectRatio = newSettings.defaultRatio
            )
        }
        checkpointStore.save(_project.value)
    }

    fun clearSavedApiKeys() {
        settingsStore.clearAllKeys()
        _settings.value = settingsStore.load()
        _statusBanner.value = "All API keys removed from device storage."
    }

    fun updateProjectMeta(
        topic: String? = null,
        fullScript: String? = null,
        aspectRatio: AspectRatioMode? = null,
        durationSec: Int? = null,
        language: VoiceLanguage? = null,
        colorGrade: ColorGradePreset? = null
    ) {
        _project.update {
            it.copy(
                topic = topic ?: it.topic,
                fullScript = fullScript ?: it.fullScript,
                aspectRatio = aspectRatio ?: it.aspectRatio,
                targetDurationSec = (durationSec ?: it.targetDurationSec).coerceIn(30, 1200),
                language = language ?: it.language,
                colorGrade = colorGrade ?: it.colorGrade
            )
        }
        checkpointStore.save(_project.value)
    }

    fun loadDemo30sScript() {
        val demoTopic = "Why Deep Ocean Creatures Glow in the Dark"
        val demoScript = """
            Kya aap ne kabhi socha hai ke samandar ki gehrai me andhera hone ke bawajood janwar kaise chamakte hain?
            Is hairan kun taqat ko bioluminescence kehte hain — jo 75% deep-sea creatures me paayi jati hai.
            Yeh roshni shikar pakarne, dushman ko darane aur apne sathiyon se baat karne ke kaam aati hai.
            Suraj ki ek bhi kiran 1000 meter se neeche nahi pahunchti, isliye yeh khud apna light bulb ban jate hain.
            Aglay safar ke liye ready raho — samandar abhi bhi insaanon se zyada raaz chhupa kar rakhta hai!
        """.trimIndent()
        val scenes = geminiService.splitScriptIntoScenes(demoScript, 30)
        _project.update {
            it.copy(
                title = "Deep Ocean Glow (30s Test)",
                topic = demoTopic,
                fullScript = demoScript,
                targetDurationSec = 30,
                language = VoiceLanguage.URDU,
                aspectRatio = AspectRatioMode.PORTRAIT_9_16,
                scenes = scenes,
                lastCompletedStep = "script_ready",
                rateLimitNotice = null
            )
        }
        checkpointStore.save(_project.value)
        _statusBanner.value = "30-second test script loaded! Go to Preview or tap Prepare Assets."
    }

    fun generateScriptFromTopic() {
        val p = _project.value
        if (p.topic.isBlank() && p.fullScript.isBlank()) {
            _statusBanner.value = "Pehle topic likhein ya poori script paste karein."
            return
        }
        viewModelScope.launch {
            generateScriptNow(p)
        }
    }

    private suspend fun generateScriptNow(
        project: VideoProject,
        research: WebResearchResult? = null
    ): Boolean {
        val currentSettings = _settings.value
        _progress.value = RenderProgress(true, 15, "Script", "Writing script & breaking scenes...")
        return try {
            val (script, generatedScenes) = if (project.fullScript.isNotBlank() && project.topic.isBlank()) {
                project.fullScript to geminiService.splitScriptIntoScenes(
                    project.fullScript,
                    project.targetDurationSec
                )
            } else {
                geminiService.generateScriptAndScenes(
                    apiKey = currentSettings.geminiApiKey,
                    topic = project.topic,
                    targetDurationSec = project.targetDurationSec,
                    language = project.language,
                    research = research
                )
            }
            val scenes = appendSourceCreditScene(generatedScenes, research)
            _project.update {
                it.copy(
                    title = project.topic.ifBlank { "Custom Script Video" }.take(36),
                    fullScript = script,
                    scenes = scenes,
                    lastCompletedStep = "script_ready",
                    rateLimitNotice = if (currentSettings.geminiApiKey.isBlank()) {
                        if (research != null) {
                            "No AI model key set — used a source-based editable draft. The final scene credits the web source."
                        } else {
                            "No Gemini key or web source — created an editable offline draft. Verify facts before publishing."
                        }
                    } else null
                )
            }
            checkpointStore.save(_project.value)
            _progress.value = RenderProgress(false, 100, "Ready", "${scenes.size} scenes created.")
            _statusBanner.value = "${scenes.size} scenes ready."
            true
        } catch (_: GeminiRateLimitException) {
            val (script, scenes) = geminiService.buildOfflineScriptAndScenes(
                topic = project.topic,
                targetDurationSec = project.targetDurationSec,
                language = project.language,
                research = research
            )
            val scenesWithCredit = appendSourceCreditScene(scenes, research)
            _project.update {
                it.copy(
                    title = project.topic.take(36),
                    fullScript = script,
                    scenes = scenesWithCredit,
                    lastCompletedStep = "script_ready",
                    rateLimitNotice = if (research != null) {
                        "Gemini quota limit hit — used a source-based editable draft. The final scene credits the web source."
                    } else {
                        "Gemini quota limit hit — editable offline draft created. Verify facts before publishing."
                    }
                )
            }
            checkpointStore.save(_project.value)
            _progress.value = RenderProgress(false, 100, "Script Ready", "Offline topic draft created.")
            _statusBanner.value = "AI quota limit hit. An editable topic draft is ready; verify facts before publishing."
            true
        } catch (e: Exception) {
            _progress.value = RenderProgress(
                false,
                0,
                "Script generation failed",
                "",
                error = e.message ?: "Script error",
                canResume = true
            )
            false
        }
    }

    private fun appendSourceCreditScene(
        scenes: List<SceneItem>,
        research: WebResearchResult?
    ): List<SceneItem> {
        if (research == null) return scenes
        val creditScene = SceneItem(
            id = UUID.randomUUID().toString(),
            index = scenes.size,
            narrationText = "",
            captionText = "Source: ${research.title}\n${research.url}\nCC BY-SA 4.0; share adaptations under the same license",
            visualQuery = "",
            durationSec = 5f
        )
        return scenes + creditScene
    }

    /**
     * Fetches stock visuals (no repeats!) & generates voiceover per scene,
     * saving checkpoint after EVERY single scene so errors resume seamlessly.
     */
    fun prepareAssets(resumeOnlyMissing: Boolean = true) {
        if (_project.value.scenes.isEmpty()) {
            _statusBanner.value = "Pehle Script tab me scenes banayein."
            return
        }
        viewModelScope.launch {
            prepareAssetsNow(resumeOnlyMissing)
        }
    }

    private suspend fun prepareAssetsNow(resumeOnlyMissing: Boolean): Boolean {
        val current = _project.value
        val currentSettings = _settings.value
        if (current.scenes.isEmpty()) {
            _statusBanner.value = "Pehle Script tab me scenes banayein."
            return false
        }
        return try {
            _progress.value = RenderProgress(true, 5, "Assets", "Finding free media & preparing voiceover...")
            val updatedScenes = current.scenes.toMutableList()
            val usedIds = current.usedMediaIds.toMutableSet()
            var notice: String? = null
            val audioDir = File(app.filesDir, "audio_cache").apply { mkdirs() }

            for (i in updatedScenes.indices) {
                val sc = updatedScenes[i]
                val pct = 5 + ((i.toFloat() / updatedScenes.size) * 85).toInt()
                _progress.value = RenderProgress(
                    true,
                    pct,
                    "Scene ${i + 1}/${updatedScenes.size}",
                    "Finding a free visual & preparing voice..."
                )

                var nextScene = sc
                val needsVisual = sc.narrationText.isNotBlank() &&
                    (!resumeOnlyMissing || sc.localPath.isNullOrBlank() || !File(sc.localPath).exists())
                if (needsVisual) {
                    val resolved = stockMediaService.fetchBestVisual(
                        sc,
                        currentSettings,
                        current.aspectRatio,
                        usedIds
                    )
                    nextScene = if (resolved != null) {
                        nextScene.copy(
                            visualSource = resolved.source,
                            mediaId = resolved.mediaId,
                            mediaUrl = resolved.url,
                            localPath = resolved.localFile.absolutePath,
                            isVideo = resolved.isVideo,
                            errorNote = null
                        )
                    } else {
                        nextScene.copy(
                            visualSource = VisualSourceType.FALLBACK_GRADIENT,
                            errorNote = "No matching public stock media found. Try different visual keywords or choose a file."
                        )
                    }
                }

                val needsAudio = !resumeOnlyMissing || sc.audioPath.isNullOrBlank() || !File(sc.audioPath).exists()
                if (needsAudio && sc.narrationText.isNotBlank()) {
                    val wavTarget = File(audioDir, "voice_${sc.id}.wav")
                    val result = voiceoverService.synthesizeScene(
                        sc.narrationText,
                        current.language,
                        currentSettings,
                        wavTarget
                    )
                    if (result.rateLimitWarning != null) notice = result.rateLimitWarning
                    nextScene = nextScene.copy(
                        audioPath = result.wavFile.absolutePath,
                        voiceUsed = result.engineUsed
                    )
                }

                updatedScenes[i] = nextScene
                _project.update {
                    it.copy(
                        scenes = updatedScenes.toList(),
                        usedMediaIds = usedIds.toSet(),
                        lastCompletedStep = "assets_scene_$i",
                        rateLimitNotice = notice ?: it.rateLimitNotice
                    )
                }
                checkpointStore.save(_project.value)
            }

            _project.update { it.copy(lastCompletedStep = "assets_ready") }
            checkpointStore.save(_project.value)
            _progress.value = RenderProgress(false, 100, "Assets Ready", "Scenes are ready to render.")
            true
        } catch (e: Exception) {
            _progress.value = RenderProgress(
                false,
                0,
                "Asset preparation failed",
                "",
                error = e.message ?: "Could not prepare scenes.",
                canResume = true
            )
            false
        }
    }

    fun replaceSceneFromGallery(sceneId: String, uri: Uri, isVideo: Boolean) {
        viewModelScope.launch {
            val localFile = copyUriToCache(uri, if (isVideo) "user_${sceneId}.mp4" else "user_${sceneId}.jpg")
            if (localFile == null) {
                _statusBanner.value = "File copy failed."
                return@launch
            }
            _project.update { p ->
                p.copy(
                    scenes = p.scenes.map { sc ->
                        if (sc.id == sceneId) {
                            sc.copy(
                                visualSource = VisualSourceType.USER_FILE,
                                localPath = localFile.absolutePath,
                                mediaId = "user_${System.currentTimeMillis()}",
                                isVideo = isVideo,
                                errorNote = null
                            )
                        } else sc
                    }
                )
            }
            checkpointStore.save(_project.value)
            _statusBanner.value = "Scene clip updated from Gallery!"
        }
    }

    fun researchSceneVisual(sceneId: String) {
        val p = _project.value
        val s = _settings.value
        val target = p.scenes.find { it.id == sceneId } ?: return
        viewModelScope.launch {
            _progress.value = RenderProgress(true, 30, "Swapping Visual", "Searching fresh non-duplicate clip...")
            val used = p.usedMediaIds.toMutableSet()
            val resolved = stockMediaService.fetchBestVisual(target, s, p.aspectRatio, used)
            if (resolved != null) {
                _project.update { proj ->
                    proj.copy(
                        usedMediaIds = used,
                        scenes = proj.scenes.map { sc ->
                            if (sc.id == sceneId) {
                                sc.copy(
                                    visualSource = resolved.source,
                                    mediaId = resolved.mediaId,
                                    mediaUrl = resolved.url,
                                    localPath = resolved.localFile.absolutePath,
                                    isVideo = resolved.isVideo,
                                    errorNote = null
                                )
                            } else sc
                        }
                    )
                }
                checkpointStore.save(_project.value)
                _statusBanner.value = "Swapped clip (${resolved.source.label})"
            } else {
                _statusBanner.value = "No fresh match found — try changing visual keywords or uploading a file."
            }
            _progress.value = RenderProgress(false, 0, "", "")
        }
    }

    fun updateSceneCaption(sceneId: String, newCaption: String, newQuery: String) {
        _project.update { p ->
            p.copy(
                scenes = p.scenes.map {
                    if (it.id == sceneId) it.copy(captionText = newCaption, visualQuery = newQuery) else it
                }
            )
        }
        checkpointStore.save(_project.value)
    }

    fun renderFinal1080pMp4() {
        if (_project.value.scenes.isEmpty()) {
            _statusBanner.value = "No scenes to render."
            return
        }
        viewModelScope.launch {
            renderProjectNow()
        }
    }

    fun createVideoAutomatically() {
        if (_progress.value.isRunning) {
            _statusBanner.value = "Pipeline already chal rahi hai; please wait."
            return
        }
        val initial = _project.value
        if (initial.topic.isBlank() && initial.fullScript.isBlank()) {
            _statusBanner.value = "Pehle topic likhein ya script paste karein."
            return
        }
        if (initial.topic.isNotBlank()) {
            submitAgentTask("Create a video about ${initial.topic}")
            return
        }
        viewModelScope.launch {
            val current = _project.value
            _progress.value = RenderProgress(true, 1, "Assistant", "Starting script-to-video pipeline...")
            if (current.topic.isBlank() && current.fullScript.isNotBlank()) {
                val scenes = geminiService.splitScriptIntoScenes(
                    current.fullScript,
                    current.targetDurationSec
                )
                _project.update {
                    it.copy(
                        title = current.topic.ifBlank { "Custom Script Video" }.take(36),
                        scenes = scenes,
                        lastCompletedStep = "script_ready"
                    )
                }
                checkpointStore.save(_project.value)
            } else if (!generateScriptNow(current)) {
                return@launch
            }

            if (!prepareAssetsNow(resumeOnlyMissing = true)) return@launch
            renderProjectNow()
        }
    }

    private suspend fun renderProjectNow(): Boolean {
        val current = _project.value
        val currentSettings = _settings.value
        if (current.scenes.isEmpty()) {
            _statusBanner.value = "No scenes to render."
            return false
        }
        return try {
            _progress.value = RenderProgress(true, 5, "Exporting", "Starting on-device MP4 render...")
            val out = renderer.renderProjectToMp4(
                project = current,
                musicVolume = currentSettings.musicVolume,
                voiceVolume = currentSettings.voiceVolume,
                captionFontScale = currentSettings.captionFontScale,
                onProgress = { pct, detail ->
                    _progress.value = RenderProgress(true, pct, "Rendering MP4", detail)
                }
            )
            _project.update {
                it.copy(
                    outputVideoPath = out.videoFile.absolutePath,
                    outputThumbnailPath = out.thumbnailFile.absolutePath,
                    galleryUri = out.galleryUri,
                    galleryThumbnailUri = out.galleryThumbnailUri,
                    lastCompletedStep = "completed"
                )
            }
            checkpointStore.save(_project.value)
            _progress.value = RenderProgress(false, 100, "Completed", "Saved to Movies/TopicVideoStudio!")
            _statusBanner.value = "Video saved to Phone Gallery (Movies/TopicVideoStudio)!"
            true
        } catch (e: Exception) {
            _progress.value = RenderProgress(
                isRunning = false,
                percent = 0,
                stageLabel = "Render Interrupted",
                detail = "",
                error = e.message ?: "Export error",
                canResume = true
            )
            false
        }
    }

    fun copyExportTo(destination: Uri) {
        val sourcePath = _project.value.outputVideoPath
        if (sourcePath.isNullOrBlank()) {
            _statusBanner.value = "No exported video is available to download."
            return
        }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    val source = File(sourcePath)
                    if (!source.isFile) throw IOException("The exported video file is missing.")
                    val output = app.contentResolver.openOutputStream(destination, "w")
                        ?: throw IOException("Could not open the selected save location.")
                    output.use { sink ->
                        source.inputStream().use { input -> input.copyTo(sink) }
                    }
                }
                _statusBanner.value = "Video copy saved to your selected location."
            } catch (e: Exception) {
                _statusBanner.value = "Download failed: ${e.message ?: "Could not save the video."}"
            }
        }
    }

    fun deleteExport() {
        val p = _project.value
        if (p.outputVideoPath.isNullOrBlank() && p.galleryUri.isNullOrBlank()) {
            _statusBanner.value = "No exported video is available to delete."
            return
        }
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    p.galleryUri?.let { uriString ->
                        deleteMediaStoreItem(uriString)
                    }
                    p.galleryThumbnailUri?.let { uriString ->
                        deleteMediaStoreItem(uriString)
                    }
                    listOfNotNull(p.outputVideoPath, p.outputThumbnailPath)
                        .map(::File)
                        .forEach { file ->
                            if (file.exists() && !file.delete()) {
                                throw IOException("Could not delete ${file.name}.")
                            }
                        }
                }
                _project.update {
                    it.copy(
                        outputVideoPath = null,
                        outputThumbnailPath = null,
                        galleryUri = null,
                        galleryThumbnailUri = null,
                        lastCompletedStep = "assets_ready"
                    )
                }
                checkpointStore.save(_project.value)
                _statusBanner.value = "Exported video deleted from the app and Gallery."
            } catch (e: Exception) {
                _statusBanner.value = "Delete failed: ${e.message ?: "Could not delete the exported video."}"
            }
        }
    }

    fun resetProject() {
        checkpointStore.clear()
        _project.value = VideoProject(
            aspectRatio = _settings.value.defaultRatio,
            language = _settings.value.defaultLanguage,
            colorGrade = _settings.value.colorGrade
        )
        _agentMessages.value = listOf(createAgentWelcomeMessage())
        _progress.value = RenderProgress()
        _statusBanner.value = "New project started."
    }

    private suspend fun copyUriToCache(
        uri: Uri,
        name: String,
        maxBytes: Long = Long.MAX_VALUE
    ): File? = withContext(Dispatchers.IO) {
        val out = File(app.filesDir, "user_media/$name").apply { parentFile?.mkdirs() }
        return@withContext try {
            val input = app.contentResolver.openInputStream(uri)
                ?: throw IOException("Could not read the selected media.")
            input.use { source ->
                FileOutputStream(out).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    var copied = 0L
                    while (true) {
                        val read = source.read(buffer)
                        if (read < 0) break
                        copied += read
                        if (copied > maxBytes) throw IOException("Selected media exceeds the allowed size.")
                        output.write(buffer, 0, read)
                    }
                }
            }
            out.takeIf { it.exists() && it.length() > 0 }
        } catch (_: Exception) {
            out.delete()
            null
        }
    }

    private fun deleteMediaStoreItem(uriString: String) {
        val uri = Uri.parse(uriString)
        val cursor = app.contentResolver.query(uri, arrayOf("_id"), null, null, null)
            ?: throw IOException("Could not check the Gallery item before deleting it.")
        val exists = cursor.use { it.moveToFirst() }
        if (exists && app.contentResolver.delete(uri, null, null) <= 0) {
            throw IOException("Could not delete the Gallery item.")
        }
    }
}
