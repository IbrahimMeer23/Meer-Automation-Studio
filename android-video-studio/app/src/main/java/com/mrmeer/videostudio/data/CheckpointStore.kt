package com.mrmeer.videostudio.data

import android.content.Context
import com.mrmeer.videostudio.model.AspectRatioMode
import com.mrmeer.videostudio.model.ColorGradePreset
import com.mrmeer.videostudio.model.SceneItem
import com.mrmeer.videostudio.model.VideoProject
import com.mrmeer.videostudio.model.VisualSourceType
import com.mrmeer.videostudio.model.VoiceLanguage
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Persists full project state & scene downloads on disk so any interrupted
 * generation resumes from the exact scene/step where it stopped.
 */
class CheckpointStore(context: Context) {

    private val file = File(context.filesDir, "active_checkpoint.json")

    fun save(project: VideoProject) {
        val root = JSONObject().apply {
            put("id", project.id)
            put("title", project.title)
            put("topic", project.topic)
            put("fullScript", project.fullScript)
            put("aspectRatio", project.aspectRatio.name)
            put("targetDurationSec", project.targetDurationSec)
            put("language", project.language.name)
            put("colorGrade", project.colorGrade.name)
            put("lastCompletedStep", project.lastCompletedStep)
            put("customMusicUri", project.customMusicUri ?: JSONObject.NULL)
            put("customVoiceoverUri", project.customVoiceoverUri ?: JSONObject.NULL)
            put("outputVideoPath", project.outputVideoPath ?: JSONObject.NULL)
            put("outputThumbnailPath", project.outputThumbnailPath ?: JSONObject.NULL)
            put("galleryUri", project.galleryUri ?: JSONObject.NULL)
            put("galleryThumbnailUri", project.galleryThumbnailUri ?: JSONObject.NULL)
            put("rateLimitNotice", project.rateLimitNotice ?: JSONObject.NULL)
            put("updatedAtMs", System.currentTimeMillis())

            val usedArr = JSONArray()
            project.usedMediaIds.forEach { usedArr.put(it) }
            put("usedMediaIds", usedArr)

            val scenesArr = JSONArray()
            project.scenes.forEach { s ->
                scenesArr.put(JSONObject().apply {
                    put("id", s.id)
                    put("index", s.index)
                    put("narrationText", s.narrationText)
                    put("captionText", s.captionText)
                    put("visualQuery", s.visualQuery)
                    put("durationSec", s.durationSec.toDouble())
                    put("isHook", s.isHook)
                    put("visualSource", s.visualSource.name)
                    put("mediaUrl", s.mediaUrl ?: JSONObject.NULL)
                    put("mediaId", s.mediaId ?: JSONObject.NULL)
                    put("localPath", s.localPath ?: JSONObject.NULL)
                    put("isVideo", s.isVideo)
                    put("audioPath", s.audioPath ?: JSONObject.NULL)
                    put("voiceUsed", s.voiceUsed ?: JSONObject.NULL)
                    put("errorNote", s.errorNote ?: JSONObject.NULL)
                })
            }
            put("scenes", scenesArr)
        }
        file.writeText(root.toString(2))
    }

    fun load(): VideoProject? {
        if (!file.exists()) return null
        return try {
            val root = JSONObject(file.readText())
            val usedSet = mutableSetOf<String>()
            val usedArr = root.optJSONArray("usedMediaIds")
            if (usedArr != null) {
                for (i in 0 until usedArr.length()) usedSet.add(usedArr.optString(i))
            }
            val scenes = mutableListOf<SceneItem>()
            val scenesArr = root.optJSONArray("scenes")
            if (scenesArr != null) {
                for (i in 0 until scenesArr.length()) {
                    val o = scenesArr.getJSONObject(i)
                    scenes.add(
                        SceneItem(
                            id = o.optString("id", "scene_$i"),
                            index = o.optInt("index", i),
                            narrationText = o.optString("narrationText", ""),
                            captionText = o.optString("captionText", ""),
                            visualQuery = o.optString("visualQuery", "cinematic cityscape"),
                            durationSec = o.optDouble("durationSec", 5.0).toFloat(),
                            isHook = o.optBoolean("isHook", i == 0),
                            visualSource = safeEnum(
                                o.optString("visualSource"),
                                VisualSourceType.FALLBACK_GRADIENT
                            ),
                            mediaUrl = o.optNullable("mediaUrl"),
                            mediaId = o.optNullable("mediaId"),
                            localPath = o.optNullable("localPath"),
                            isVideo = o.optBoolean("isVideo", false),
                            audioPath = o.optNullable("audioPath"),
                            voiceUsed = o.optNullable("voiceUsed"),
                            errorNote = o.optNullable("errorNote")
                        )
                    )
                }
            }
            VideoProject(
                id = root.optString("id", "active_project"),
                title = root.optString("title", "Untitled Video"),
                topic = root.optString("topic", ""),
                fullScript = root.optString("fullScript", ""),
                aspectRatio = safeEnum(root.optString("aspectRatio"), AspectRatioMode.PORTRAIT_9_16),
                targetDurationSec = root.optInt("targetDurationSec", 30),
                language = safeEnum(root.optString("language"), VoiceLanguage.URDU),
                colorGrade = safeEnum(root.optString("colorGrade"), ColorGradePreset.CINEMATIC_WARM),
                scenes = scenes,
                usedMediaIds = usedSet,
                lastCompletedStep = root.optString("lastCompletedStep", "idle"),
                customMusicUri = root.optNullable("customMusicUri"),
                customVoiceoverUri = root.optNullable("customVoiceoverUri"),
                outputVideoPath = root.optNullable("outputVideoPath"),
                outputThumbnailPath = root.optNullable("outputThumbnailPath"),
                galleryUri = root.optNullable("galleryUri"),
                galleryThumbnailUri = root.optNullable("galleryThumbnailUri"),
                rateLimitNotice = root.optNullable("rateLimitNotice"),
                updatedAtMs = root.optLong("updatedAtMs", System.currentTimeMillis())
            )
        } catch (_: Exception) {
            null
        }
    }

    fun clear() {
        if (file.exists()) file.delete()
    }

    private fun JSONObject.optNullable(key: String): String? {
        if (!has(key) || isNull(key)) return null
        val s = optString(key)
        return s.ifBlank { null }
    }

    private inline fun <reified T : Enum<T>> safeEnum(raw: String?, fallback: T): T {
        if (raw.isNullOrBlank()) return fallback
        return try {
            enumValueOf<T>(raw)
        } catch (_: Exception) {
            fallback
        }
    }
}
