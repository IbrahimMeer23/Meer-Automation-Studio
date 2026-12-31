package com.mrmeer.videostudio.service

import com.mrmeer.videostudio.model.ApiSettings
import com.mrmeer.videostudio.model.AspectRatioMode
import com.mrmeer.videostudio.model.SceneItem
import com.mrmeer.videostudio.model.VisualSourceType
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class ResolvedVisual(
    val source: VisualSourceType,
    val mediaId: String,
    val url: String,
    val localFile: File,
    val isVideo: Boolean
)

/**
 * Keyless public-domain media is preferred; API-key sources remain optional.
 */
class StockMediaService(private val cacheDir: File) {

    private val maxDownloadBytes = 64L * 1024L * 1024L
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()

    init {
        cacheDir.mkdirs()
    }

    suspend fun fetchBestVisual(
        scene: SceneItem,
        settings: ApiSettings,
        ratio: AspectRatioMode,
        usedIds: MutableSet<String>
    ): ResolvedVisual? = withContext(Dispatchers.IO) {
        val q = scene.visualQuery.ifBlank { "cinematic sky city" }
        val encoded = URLEncoder.encode(q, "UTF-8")

        // Keyless official/public-domain sources first.
        tryNasaVideo(encoded, usedIds, scene.id)?.let { return@withContext it }
        tryCommonsMedia(q, true, usedIds, scene.id)?.let { return@withContext it }
        tryCommonsMedia(q, false, usedIds, scene.id)?.let { return@withContext it }

        // Optional licensed stock APIs when the user has configured a key.
        if (settings.pexelsApiKey.isNotBlank()) {
            tryPexelsVideo(encoded, settings.pexelsApiKey, ratio, usedIds, scene.id)?.let { return@withContext it }
            tryPexelsImage(encoded, settings.pexelsApiKey, ratio, usedIds, scene.id)?.let { return@withContext it }
        }
        if (settings.pixabayApiKey.isNotBlank()) {
            tryPixabayVideo(encoded, settings.pixabayApiKey, usedIds, scene.id)?.let { return@withContext it }
            tryPixabayImage(encoded, settings.pixabayApiKey, usedIds, scene.id)?.let { return@withContext it }
        }

        // AI images are an opt-in fallback, not represented as stock media.
        if (settings.enableFreeAiImages) {
            tryPollinationsImage(scene.visualQuery, ratio, usedIds, scene.id)?.let { return@withContext it }
        }

        null
    }

    private fun tryCommonsMedia(
        query: String,
        video: Boolean,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val searchTerm = if (video) "filetype:video $query" else "filetype:bitmap $query"
        val encoded = URLEncoder.encode(searchTerm, "UTF-8")
        val req = Request.Builder()
            .url(
                "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
                    "&gsrsearch=$encoded&gsrnamespace=6&gsrlimit=10" +
                    "&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&format=json&formatversion=2"
            )
            .header("User-Agent", "TopicVideoStudio/1.0 (https://github.com/IbrahimMeer23/Meer-Automation-Studio)")
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return null
            val pages = JSONObject(res.body?.string().orEmpty())
                .optJSONObject("query")?.optJSONArray("pages") ?: return null
            for (i in 0 until pages.length()) {
                val page = pages.optJSONObject(i) ?: continue
                val mediaId = "commons_${page.optString("pageid")}"
                if (mediaId in usedIds) continue
                val info = page.optJSONArray("imageinfo")?.optJSONObject(0) ?: continue
                val mime = info.optString("mime")
                if (video != mime.startsWith("video/")) continue
                val metadata = info.optJSONObject("extmetadata") ?: continue
                val license = metadata.optJSONObject("LicenseShortName")?.optString("value").orEmpty()
                if (!license.contains("CC0", ignoreCase = true) &&
                    !license.contains("Public domain", ignoreCase = true)
                ) continue

                val mediaUrl = info.optString("url").takeIf { it.startsWith("https://") } ?: continue
                val extension = mediaUrl.substringBefore('?').substringAfterLast('.', "").lowercase()
                val supportedExtensions = if (video) {
                    setOf("mp4", "webm")
                } else {
                    setOf("jpg", "jpeg", "png", "webp")
                }
                if (extension !in supportedExtensions) continue

                val file = File(cacheDir, "scene_${sceneId}_commons.$extension")
                if (downloadFile(mediaUrl, file)) {
                    usedIds.add(mediaId)
                    return ResolvedVisual(
                        source = if (video) VisualSourceType.COMMONS_VIDEO else VisualSourceType.COMMONS_IMAGE,
                        mediaId = mediaId,
                        url = mediaUrl,
                        localFile = file,
                        isVideo = video
                    )
                }
            }
            null
        }
    } catch (_: Exception) {
        null
    }

    private fun tryPexelsVideo(
        encodedQuery: String,
        apiKey: String,
        ratio: AspectRatioMode,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val orient = if (ratio == AspectRatioMode.PORTRAIT_9_16) "portrait" else "landscape"
        val req = Request.Builder()
            .url("https://api.pexels.com/videos/search?query=$encodedQuery&per_page=8&orientation=$orient")
            .header("Authorization", apiKey)
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return null
            val videos = JSONObject(res.body?.string().orEmpty()).optJSONArray("videos") ?: return null
            for (i in 0 until videos.length()) {
                val v = videos.getJSONObject(i)
                val id = "pexels_v_${v.optString("id")}"
                if (id in usedIds) continue
                val files = v.optJSONArray("video_files") ?: continue
                var bestUrl: String? = null
                var bestDiff = Int.MAX_VALUE
                for (j in 0 until files.length()) {
                    val f = files.getJSONObject(j)
                    if (f.optString("file_type") != "video/mp4") continue
                    val w = f.optInt("width", 0)
                    val diff = kotlin.math.abs(w - 1080)
                    if (diff < bestDiff && w >= 540) {
                        bestDiff = diff
                        bestUrl = f.optString("link")
                    }
                }
                if (!bestUrl.isNullOrBlank()) {
                    val target = File(cacheDir, "scene_${sceneId}_pexels.mp4")
                    if (downloadFile(bestUrl, target)) {
                        usedIds.add(id)
                        return ResolvedVisual(VisualSourceType.PEXELS_VIDEO, id, bestUrl, target, true)
                    }
                }
            }
            null
        }
    } catch (_: Exception) {
        null
    }

    private fun tryPixabayVideo(
        encodedQuery: String,
        apiKey: String,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val req = Request.Builder()
            .url("https://pixabay.com/api/videos/?key=$apiKey&q=$encodedQuery&per_page=8")
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return null
            val hits = JSONObject(res.body?.string().orEmpty()).optJSONArray("hits") ?: return null
            for (i in 0 until hits.length()) {
                val h = hits.getJSONObject(i)
                val id = "pixabay_v_${h.optString("id")}"
                if (id in usedIds) continue
                val vids = h.optJSONObject("videos") ?: continue
                val link = vids.optJSONObject("medium")?.optString("url")
                    ?.takeIf { it.isNotBlank() }
                    ?: vids.optJSONObject("small")?.optString("url")
                if (!link.isNullOrBlank()) {
                    val target = File(cacheDir, "scene_${sceneId}_pixabay.mp4")
                    if (downloadFile(link, target)) {
                        usedIds.add(id)
                        return ResolvedVisual(VisualSourceType.PIXABAY_VIDEO, id, link, target, true)
                    }
                }
            }
            null
        }
    } catch (_: Exception) {
        null
    }

    private fun tryNasaVideo(
        encodedQuery: String,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val req = Request.Builder()
            .url("https://images-api.nasa.gov/search?q=$encodedQuery&media_type=video")
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return null
            val items = JSONObject(res.body?.string().orEmpty())
                .optJSONObject("collection")?.optJSONArray("items") ?: return null
            for (i in 0 until minOf(items.length(), 4)) {
                val item = items.getJSONObject(i)
                val nasaId = item.optJSONArray("data")?.optJSONObject(0)?.optString("nasa_id") ?: continue
                val id = "nasa_$nasaId"
                if (id in usedIds) continue
                val manifestUrl = item.optString("href").replace("http://", "https://")
                if (manifestUrl.isBlank()) continue
                client.newCall(Request.Builder().url(manifestUrl).build()).execute().use { mRes ->
                    if (!mRes.isSuccessful) return@use
                    val listRaw = mRes.body?.string().orEmpty()
                    val arr = org.json.JSONArray(listRaw)
                    var mp4: String? = null
                    for (k in 0 until arr.length()) {
                        val u = arr.optString(k)
                        if (u.endsWith("~medium.mp4", true) || u.endsWith("~mobile.mp4", true)) {
                            mp4 = u.replace("http://", "https://")
                            break
                        }
                    }
                    if (!mp4.isNullOrBlank()) {
                        val target = File(cacheDir, "scene_${sceneId}_nasa.mp4")
                        if (downloadFile(mp4, target)) {
                            usedIds.add(id)
                            return ResolvedVisual(VisualSourceType.NASA_VIDEO, id, mp4, target, true)
                        }
                    }
                }
            }
            null
        }
    } catch (_: Exception) {
        null
    }

    private fun tryPollinationsImage(
        prompt: String,
        ratio: AspectRatioMode,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val w = if (ratio == AspectRatioMode.PORTRAIT_9_16) 720 else 1280
        val h = if (ratio == AspectRatioMode.PORTRAIT_9_16) 1280 else 720
        val seed = (prompt.hashCode() and 0x7FFFF) + sceneId.hashCode().and(0xFF)
        val enc = URLEncoder.encode("$prompt, cinematic film still, photorealistic lighting, no text", "UTF-8")
        val url = "https://image.pollinations.ai/prompt/$enc?width=$w&height=$h&seed=$seed&nologo=true"
        val id = "ai_img_$seed"
        if (id in usedIds) {
            null
        } else {
            val target = File(cacheDir, "scene_${sceneId}_ai.jpg")
            if (downloadFile(url, target) && target.length() > 10_000) {
                usedIds.add(id)
                ResolvedVisual(VisualSourceType.FREE_AI_IMAGE, id, url, target, false)
            } else {
                null
            }
        }
    } catch (_: Exception) {
        null
    }

    private fun tryPexelsImage(
        encodedQuery: String,
        apiKey: String,
        ratio: AspectRatioMode,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val orient = if (ratio == AspectRatioMode.PORTRAIT_9_16) "portrait" else "landscape"
        val req = Request.Builder()
            .url("https://api.pexels.com/v1/search?query=$encodedQuery&per_page=8&orientation=$orient")
            .header("Authorization", apiKey)
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return null
            val photos = JSONObject(res.body?.string().orEmpty()).optJSONArray("photos") ?: return null
            for (i in 0 until photos.length()) {
                val p = photos.getJSONObject(i)
                val id = "pexels_i_${p.optString("id")}"
                if (id in usedIds) continue
                val url = p.optJSONObject("src")?.optString("large2x") ?: continue
                val target = File(cacheDir, "scene_${sceneId}_pimg.jpg")
                if (downloadFile(url, target)) {
                    usedIds.add(id)
                    return ResolvedVisual(VisualSourceType.STOCK_IMAGE, id, url, target, false)
                }
            }
            null
        }
    } catch (_: Exception) {
        null
    }

    private fun tryPixabayImage(
        encodedQuery: String,
        apiKey: String,
        usedIds: MutableSet<String>,
        sceneId: String
    ): ResolvedVisual? = try {
        val req = Request.Builder()
            .url("https://pixabay.com/api/?key=$apiKey&q=$encodedQuery&image_type=photo&per_page=8")
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return null
            val hits = JSONObject(res.body?.string().orEmpty()).optJSONArray("hits") ?: return null
            for (i in 0 until hits.length()) {
                val h = hits.getJSONObject(i)
                val id = "pixabay_i_${h.optString("id")}"
                if (id in usedIds) continue
                val url = h.optString("largeImageURL")
                if (url.isNotBlank()) {
                    val target = File(cacheDir, "scene_${sceneId}_pximg.jpg")
                    if (downloadFile(url, target)) {
                        usedIds.add(id)
                        return ResolvedVisual(VisualSourceType.STOCK_IMAGE, id, url, target, false)
                    }
                }
            }
            null
        }
    } catch (_: Exception) {
        null
    }

    private fun downloadFile(url: String, outFile: File): Boolean {
        return try {
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "TopicVideoStudio/1.0")
                .build()
            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return false
                val body = res.body ?: return false
                if (body.contentLength() > maxDownloadBytes) return false
                val stream = body.byteStream()
                var downloadedBytes = 0L
                var tooLarge = false
                FileOutputStream(outFile).use { fos ->
                    val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
                    while (true) {
                        val read = stream.read(buffer)
                        if (read < 0) break
                        downloadedBytes += read
                        if (downloadedBytes > maxDownloadBytes) {
                            tooLarge = true
                            break
                        }
                        fos.write(buffer, 0, read)
                    }
                }
                if (tooLarge) {
                    outFile.delete()
                    return false
                }
                outFile.exists() && outFile.length() > 4096
            }
        } catch (_: Exception) {
            false
        }
    }
}
