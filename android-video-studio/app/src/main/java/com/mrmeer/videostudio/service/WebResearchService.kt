package com.mrmeer.videostudio.service

import com.mrmeer.videostudio.model.VoiceLanguage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class WebResearchResult(
    val title: String,
    val extract: String,
    val url: String
)

class WebResearchService {

    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    suspend fun researchTopic(topic: String, language: VoiceLanguage): WebResearchResult? =
        withContext(Dispatchers.IO) {
            val domain = when (language) {
                VoiceLanguage.URDU -> "ur.wikipedia.org"
                VoiceLanguage.HINDI -> "hi.wikipedia.org"
                VoiceLanguage.ENGLISH -> "en.wikipedia.org"
            }
            val encodedTopic = URLEncoder.encode(topic.trim(), "UTF-8")
            val request = Request.Builder()
                .url(
                    "https://$domain/w/api.php?action=query&generator=search" +
                        "&gsrsearch=$encodedTopic&gsrnamespace=0&gsrlimit=1" +
                        "&prop=extracts&exchars=1800&explaintext=1&format=json&formatversion=2"
                )
                .header("User-Agent", "MeerVideoAgent/1.0 (https://github.com/IbrahimMeer23/Meer-Automation-Studio)")
                .build()

            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    throw IllegalStateException("Public web research failed (HTTP ${response.code}).")
                }
                val pages = JSONObject(response.body?.string().orEmpty())
                    .optJSONObject("query")
                    ?.optJSONArray("pages")
                    ?: return@withContext null
                val page = pages.optJSONObject(0) ?: return@withContext null
                val title = page.optString("title").trim()
                val extract = page.optString("extract").replace(Regex("\\s+"), " ").trim()
                if (title.isBlank() || extract.isBlank()) return@withContext null
                val encodedTitle = URLEncoder.encode(title.replace(' ', '_'), "UTF-8")
                    .replace("+", "%20")
                WebResearchResult(
                    title = title,
                    extract = extract,
                    url = "https://$domain/wiki/$encodedTitle"
                )
            }
        }
}
