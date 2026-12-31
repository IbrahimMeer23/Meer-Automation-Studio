package com.mrmeer.videostudio.render

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Shader
import android.graphics.Typeface
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.media.MediaMuxer
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import com.mrmeer.videostudio.model.ColorGradePreset
import com.mrmeer.videostudio.model.SceneItem
import com.mrmeer.videostudio.model.VideoProject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import kotlin.math.max
import kotlin.math.min

/**
 * Pure Android SDK hardware video encoder (MediaCodec H.264 + AAC + MediaMuxer).
 * Supports:
 * - 1080x1920 (9:16) and 1920x1080 (16:9) MP4
 * - Stock MP4 video decoding + Static image Ken Burns zoom/pan
 * - Crossfade scene transitions & consistent cinematic color grading
 * - Full RTL Urdu / Hindi / English large outlined captions via StaticLayout
 * - Automatic ducked background music mixed with voiceover
 * - Direct save to Phone Gallery via MediaStore + hook thumbnail JPG export
 */
class FrameVideoRenderer(private val context: Context) {

    data class RenderOutput(
        val videoFile: File,
        val thumbnailFile: File,
        val galleryUri: String?,
        val galleryThumbnailUri: String?
    )

    suspend fun renderProjectToMp4(
        project: VideoProject,
        musicVolume: Float,
        voiceVolume: Float,
        captionFontScale: Float,
        onProgress: (percent: Int, detail: String) -> Unit
    ): RenderOutput = withContext(Dispatchers.IO) {
        val width = project.aspectRatio.width
        val height = project.aspectRatio.height
        val fps = 24
        val outDir = File(context.filesDir, "renders").apply { mkdirs() }
        val safeName = project.title.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(36).ifBlank { "world_video" }
        val outputFile = File(outDir, "${safeName}_${System.currentTimeMillis()}.mp4")
        val thumbFile = File(outDir, "${safeName}_thumb.jpg")

        // 1. Assemble full voiceover timeline synchronized to scene durations
        onProgress(8, "Mixing voiceover & ducked music...")
        val voiceSamplesList = ArrayList<FloatArray>()
        val sceneDurationsSec = ArrayList<Float>()
        for (scene in project.scenes) {
            val wavFile = scene.audioPath?.let { File(it) }
            val (rawSamples, rate) = if (wavFile != null && wavFile.exists()) {
                AudioMixer.readWavAsMonoFloat(wavFile)
            } else {
                FloatArray(0) to AudioMixer.TARGET_SAMPLE_RATE
            }
            val resampled = AudioMixer.resampleLinear(rawSamples, rate, AudioMixer.TARGET_SAMPLE_RATE)
            val audioDurSec = resampled.size.toFloat() / AudioMixer.TARGET_SAMPLE_RATE
            val finalDur = max(scene.durationSec, audioDurSec + 0.35f).coerceIn(2.5f, 18f)
            val padded = FloatArray((finalDur * AudioMixer.TARGET_SAMPLE_RATE).toInt())
            val copyLen = min(resampled.size, padded.size)
            if (copyLen > 0) System.arraycopy(resampled, 0, padded, 0, copyLen)
            voiceSamplesList.add(padded)
            sceneDurationsSec.add(finalDur)
        }

        val totalAudioSamples = voiceSamplesList.sumOf { it.size }.coerceAtLeast(AudioMixer.TARGET_SAMPLE_RATE)
        val combinedVoice = FloatArray(totalAudioSamples)
        var cursor = 0
        for (arr in voiceSamplesList) {
            System.arraycopy(arr, 0, combinedVoice, cursor, arr.size)
            cursor += arr.size
        }
        val mixedPcm = AudioMixer.mixWithAmbientDucking(combinedVoice, voiceVolume, musicVolume)

        // 2. Configure H.264 Video Encoder (Input Surface for blazing GPU speed & wide compatibility)
        val videoFormat = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
            setInteger(MediaFormat.KEY_BIT_RATE, if (width > height) 8_000_000 else 7_000_000)
            setInteger(MediaFormat.KEY_FRAME_RATE, fps)
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
        }
        val videoEncoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
        videoEncoder.configure(videoFormat, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        val inputSurface = videoEncoder.createInputSurface()
        videoEncoder.start()

        // 3. Configure AAC Audio Encoder
        val audioFormat = MediaFormat.createAudioFormat(
            MediaFormat.MIMETYPE_AUDIO_AAC,
            AudioMixer.TARGET_SAMPLE_RATE,
            1
        ).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, 128_000)
            setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
        }
        val audioEncoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        audioEncoder.configure(audioFormat, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        audioEncoder.start()

        val muxer = MediaMuxer(outputFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var videoTrackIdx = -1
        var audioTrackIdx = -1
        var muxerStarted = false
        val bufferInfo = MediaCodec.BufferInfo()

        // Color grading filter
        val gradePaint = Paint(Paint.FILTER_BITMAP_FLAG).apply {
            colorFilter = buildColorGradeFilter(project.colorGrade)
        }

        // Total frame plan
        val totalFrames = sceneDurationsSec.sumOf { (it * fps).toInt().coerceAtLeast(1) }
        var globalFrame = 0
        var thumbSaved = false

        try {
            // Render scenes sequentially into MediaCodec Surface
            var prevLastFrame: Bitmap? = null
            for (sceneIdx in project.scenes.indices) {
                val scene = project.scenes[sceneIdx]
                val sceneFrames = (sceneDurationsSec[sceneIdx] * fps).toInt().coerceAtLeast(1)
                val sourceBmp = loadSceneBitmap(scene, width, height)
                val retriever = openVideoRetriever(scene)
                val clipDurMs = retriever?.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L

                val transitionFrames = min(10, sceneFrames / 4)

                for (f in 0 until sceneFrames) {
                    val progress01 = f.toFloat() / max(1, sceneFrames - 1)
                    val frameBmp = if (retriever != null && clipDurMs > 300) {
                        val posMs = ((progress01 * clipDurMs) % clipDurMs).toLong()
                        retriever.getFrameAtTime(posMs * 1000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC) ?: sourceBmp
                    } else {
                        sourceBmp
                    }

                    val canvas = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        inputSurface.lockHardwareCanvas()
                    } else {
                        inputSurface.lockCanvas(null)
                    }

                    try {
                        canvas.drawColor(Color.BLACK)
                        drawKenBurns(canvas, frameBmp, width, height, progress01, sceneIdx, scene.isHook, gradePaint)

                        // Smooth crossfade from previous scene
                        if (prevLastFrame != null && f < transitionFrames) {
                            val fadeAlpha = ((1f - f.toFloat() / transitionFrames) * 255).toInt().coerceIn(0, 255)
                            val fadePaint = Paint(Paint.FILTER_BITMAP_FLAG).apply { alpha = fadeAlpha }
                            canvas.drawBitmap(prevLastFrame, null, Rect(0, 0, width, height), fadePaint)
                        }

                        // Cinematic vignette + large readable RTL/LTR captions
                        drawVignetteAndCaptions(
                            canvas = canvas,
                            width = width,
                            height = height,
                            text = scene.captionText.ifBlank { scene.narrationText.take(48) },
                            isHook = scene.isHook,
                            fontScale = captionFontScale
                        )

                        // Save opening hook frame thumbnail once
                        if (!thumbSaved && sceneIdx == 0 && f == min(8, sceneFrames - 1)) {
                            saveThumbnailSnapshot(frameBmp, scene.captionText, thumbFile, width, height, gradePaint)
                            thumbSaved = true
                        }
                    } finally {
                        inputSurface.unlockCanvasAndPost(canvas)
                    }

                    // Drain video encoder packets
                    val vOut = drainEncoder(videoEncoder, muxer, bufferInfo, videoTrackIdx, muxerStarted) { fmt ->
                        val newIdx = muxer.addTrack(fmt)
                        var startedNow = muxerStarted
                        if (audioTrackIdx >= 0 && !startedNow) {
                            muxer.start()
                            startedNow = true
                        }
                        newIdx to startedNow
                    }
                    videoTrackIdx = vOut.first
                    muxerStarted = vOut.second

                    globalFrame++
                    if (globalFrame % 12 == 0) {
                        val pct = 15 + ((globalFrame.toFloat() / max(1, totalFrames)) * 70).toInt()
                        onProgress(pct.coerceIn(15, 85), "Rendering scene ${sceneIdx + 1}/${project.scenes.size}...")
                    }
                }

                prevLastFrame?.recycle()
                prevLastFrame = sourceBmp?.copy(Bitmap.Config.ARGB_8888, false)
                try {
                    retriever?.release()
                } catch (_: Exception) {
                }
                sourceBmp?.recycle()
            }
            prevLastFrame?.recycle()

            // Signal EOS on video surface
            videoEncoder.signalEndOfInputStream()

            // Encode & mux full AAC audio track
            onProgress(88, "Encoding AAC audio track...")
            var pcmIdx = 0
            val samplesPerChunk = 1024
            var audioEosSent = false
            var audioDone = false

            while (!audioDone) {
                if (!audioEosSent) {
                    val inIdx = audioEncoder.dequeueInputBuffer(10_000)
                    if (inIdx >= 0) {
                        val inBuf = audioEncoder.getInputBuffer(inIdx) ?: continue
                        inBuf.clear()
                        val remaining = mixedPcm.size - pcmIdx
                        if (remaining <= 0) {
                            audioEncoder.queueInputBuffer(inIdx, 0, 0, (pcmIdx * 1_000_000L) / AudioMixer.TARGET_SAMPLE_RATE, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            audioEosSent = true
                        } else {
                            val count = min(remaining, samplesPerChunk)
                            val byteCount = count * 2
                            val bytes = ByteArray(byteCount)
                            for (i in 0 until count) {
                                val s = mixedPcm[pcmIdx + i].toInt()
                                bytes[i * 2] = (s and 0xFF).toByte()
                                bytes[i * 2 + 1] = ((s shr 8) and 0xFF).toByte()
                            }
                            inBuf.put(bytes)
                            val ptsUs = (pcmIdx * 1_000_000L) / AudioMixer.TARGET_SAMPLE_RATE
                            audioEncoder.queueInputBuffer(inIdx, 0, byteCount, ptsUs, 0)
                            pcmIdx += count
                        }
                    }
                }

                val outIdx = audioEncoder.dequeueOutputBuffer(bufferInfo, 10_000)
                when {
                    outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                        if (audioTrackIdx < 0) {
                            audioTrackIdx = muxer.addTrack(audioEncoder.outputFormat)
                            if (videoTrackIdx >= 0 && !muxerStarted) {
                                muxer.start()
                                muxerStarted = true
                            }
                        }
                    }
                    outIdx >= 0 -> {
                        val encoded = audioEncoder.getOutputBuffer(outIdx)
                        if (encoded != null && muxerStarted && (bufferInfo.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && bufferInfo.size > 0) {
                            encoded.position(bufferInfo.offset)
                            encoded.limit(bufferInfo.offset + bufferInfo.size)
                            muxer.writeSampleData(audioTrackIdx, encoded, bufferInfo)
                        }
                        audioEncoder.releaseOutputBuffer(outIdx, false)
                        if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                            audioDone = true
                        }
                    }
                }

                // Keep draining video encoder until muxer finishes
                val vd = drainEncoder(videoEncoder, muxer, bufferInfo, videoTrackIdx, muxerStarted) { fmt ->
                    val newIdx = muxer.addTrack(fmt)
                    var startedNow = muxerStarted
                    if (audioTrackIdx >= 0 && !startedNow) {
                        muxer.start()
                        startedNow = true
                    }
                    newIdx to startedNow
                }
                videoTrackIdx = vd.first
                muxerStarted = vd.second
            }

            // Final video drain
            drainEncoderUntilEos(videoEncoder, muxer, bufferInfo, videoTrackIdx, muxerStarted)
        } finally {
            try { videoEncoder.stop() } catch (_: Exception) {}
            try { videoEncoder.release() } catch (_: Exception) {}
            try { audioEncoder.stop() } catch (_: Exception) {}
            try { audioEncoder.release() } catch (_: Exception) {}
            try { inputSurface.release() } catch (_: Exception) {}
            try { if (muxerStarted) muxer.stop() } catch (_: Exception) {}
            try { muxer.release() } catch (_: Exception) {}
        }

        // 4. Save finished MP4 + Thumbnail straight to Android Phone Gallery
        onProgress(95, "Saving 1080p MP4 to Gallery...")
        val galleryUri = saveVideoToGallery(outputFile, "$safeName.mp4")?.toString()
        val galleryThumbnailUri = if (thumbFile.exists()) {
            saveImageToGallery(thumbFile, "${safeName}_thumb.jpg")?.toString()
        } else null

        onProgress(100, "Done! Saved to Gallery.")
        RenderOutput(outputFile, thumbFile, galleryUri, galleryThumbnailUri)
    }

    private fun drainEncoder(
        encoder: MediaCodec,
        muxer: MediaMuxer,
        info: MediaCodec.BufferInfo,
        trackIdx: Int,
        muxerStarted: Boolean,
        onFormatReady: (MediaFormat) -> Pair<Int, Boolean>
    ): Pair<Int, Boolean> {
        var tIdx = trackIdx
        var started = muxerStarted
        while (true) {
            val outIdx = encoder.dequeueOutputBuffer(info, 0)
            when {
                outIdx == MediaCodec.INFO_TRY_AGAIN_LATER -> break
                outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                    if (tIdx < 0) {
                        val res = onFormatReady(encoder.outputFormat)
                        tIdx = res.first
                        started = res.second
                    }
                }
                outIdx >= 0 -> {
                    val buf: ByteBuffer? = encoder.getOutputBuffer(outIdx)
                    if (buf != null && started && tIdx >= 0 && info.size > 0 && (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                        buf.position(info.offset)
                        buf.limit(info.offset + info.size)
                        muxer.writeSampleData(tIdx, buf, info)
                    }
                    encoder.releaseOutputBuffer(outIdx, false)
                    if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break
                }
            }
        }
        return tIdx to started
    }

    private fun drainEncoderUntilEos(
        encoder: MediaCodec,
        muxer: MediaMuxer,
        info: MediaCodec.BufferInfo,
        trackIdx: Int,
        muxerStarted: Boolean
    ) {
        var attempts = 0
        while (attempts < 120) {
            val outIdx = encoder.dequeueOutputBuffer(info, 10_000)
            if (outIdx == MediaCodec.INFO_TRY_AGAIN_LATER) {
                attempts++
                continue
            }
            if (outIdx >= 0) {
                val buf = encoder.getOutputBuffer(outIdx)
                if (buf != null && muxerStarted && trackIdx >= 0 && info.size > 0 && (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                    buf.position(info.offset)
                    buf.limit(info.offset + info.size)
                    muxer.writeSampleData(trackIdx, buf, info)
                }
                encoder.releaseOutputBuffer(outIdx, false)
                if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break
            }
        }
    }

    private fun loadSceneBitmap(scene: SceneItem, width: Int, height: Int): Bitmap {
        val path = scene.localPath
        if (!path.isNullOrBlank() && File(path).exists() && !scene.isVideo) {
            val decoded = BitmapFactory.decodeFile(path)
            if (decoded != null) return decoded
        }
        // Rich cinematic fallback gradient card when offline or clip missing
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val colors = when (scene.index % 4) {
            0 -> intArrayOf(Color.parseColor("#0F172A"), Color.parseColor("#1E3A5F"))
            1 -> intArrayOf(Color.parseColor("#1A1025"), Color.parseColor("#4A1D4E"))
            2 -> intArrayOf(Color.parseColor("#0C1E1C"), Color.parseColor("#14532D"))
            else -> intArrayOf(Color.parseColor("#1E120A"), Color.parseColor("#78350F"))
        }
        val paint = Paint().apply {
            shader = LinearGradient(0f, 0f, width.toFloat(), height.toFloat(), colors[0], colors[1], Shader.TileMode.CLAMP)
        }
        c.drawRect(0f, 0f, width.toFloat(), height.toFloat(), paint)
        return bmp
    }

    private fun openVideoRetriever(scene: SceneItem): MediaMetadataRetriever? {
        val path = scene.localPath ?: return null
        if (!scene.isVideo || !File(path).exists()) return null
        return try {
            MediaMetadataRetriever().apply { setDataSource(path) }
        } catch (_: Exception) {
            null
        }
    }

    private fun drawKenBurns(
        canvas: Canvas,
        bmp: Bitmap,
        cw: Int,
        ch: Int,
        progress01: Float,
        sceneIdx: Int,
        isHook: Boolean,
        paint: Paint
    ) {
        val zoomRange = if (isHook) 0.14f else 0.08f
        val scaleBase = max(cw.toFloat() / bmp.width, ch.toFloat() / bmp.height)
        val zoom = if (sceneIdx % 2 == 0) 1.0f + progress01 * zoomRange else (1.0f + zoomRange) - progress01 * zoomRange
        val scale = scaleBase * zoom
        val panX = if (sceneIdx % 2 == 0) (progress01 - 0.5f) * 32f else (0.5f - progress01) * 32f

        val m = Matrix().apply {
            postTranslate(-bmp.width / 2f, -bmp.height / 2f)
            postScale(scale, scale)
            postTranslate(cw / 2f + panX, ch / 2f)
        }
        canvas.drawBitmap(bmp, m, paint)
    }

    private fun drawVignetteAndCaptions(
        canvas: Canvas,
        width: Int,
        height: Int,
        text: String,
        isHook: Boolean,
        fontScale: Float
    ) {
        // Subtle lower scrim for guaranteed caption readability
        val scrim = Paint().apply {
            shader = LinearGradient(
                0f, height * 0.58f, 0f, height.toFloat(),
                Color.TRANSPARENT, Color.argb(190, 6, 10, 18),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRect(0f, height * 0.58f, width.toFloat(), height.toFloat(), scrim)

        if (text.isBlank()) return
        val maxTextW = (width * 0.86f).toInt()
        val textSizePx = ((if (width < height) 66f else 54f) * fontScale).coerceIn(36f, 92f)

        // Bold dark outline for Shorts-style pop
        val strokePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            textSize = textSizePx
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            style = Paint.Style.STROKE
            strokeWidth = textSizePx * 0.14f
        }
        val fillPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = if (isHook) Color.parseColor("#FBBF24") else Color.WHITE
            textSize = textSizePx
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            style = Paint.Style.FILL
        }

        val strokeLayout = StaticLayout.Builder.obtain(text, 0, text.length, strokePaint, maxTextW)
            .setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setLineSpacing(4f, 1.12f)
            .build()
        val fillLayout = StaticLayout.Builder.obtain(text, 0, text.length, fillPaint, maxTextW)
            .setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setLineSpacing(4f, 1.12f)
            .build()

        val x = (width - maxTextW) / 2f
        val y = (if (width < height) height * 0.72f else height * 0.78f) - fillLayout.height / 2f

        canvas.save()
        canvas.translate(x, y)
        strokeLayout.draw(canvas)
        fillLayout.draw(canvas)
        canvas.restore()
    }

    private fun buildColorGradeFilter(preset: ColorGradePreset): ColorMatrixColorFilter {
        val m = ColorMatrix()
        when (preset) {
            ColorGradePreset.CINEMATIC_WARM -> {
                m.setSaturation(1.12f)
                m.postConcat(ColorMatrix(floatArrayOf(
                    1.08f, 0f, 0f, 0f, 6f,
                    0f, 1.02f, 0f, 0f, 2f,
                    0f, 0f, 0.94f, 0f, -4f,
                    0f, 0f, 0f, 1f, 0f
                )))
            }
            ColorGradePreset.MOODY_TEAL -> {
                m.setSaturation(1.06f)
                m.postConcat(ColorMatrix(floatArrayOf(
                    0.96f, 0f, 0f, 0f, -2f,
                    0f, 1.02f, 0f, 0f, 3f,
                    0f, 0f, 1.10f, 0f, 8f,
                    0f, 0f, 0f, 1f, 0f
                )))
            }
            ColorGradePreset.CLEAN_CRISP -> {
                m.setSaturation(1.08f)
                m.postConcat(ColorMatrix(floatArrayOf(
                    1.04f, 0f, 0f, 0f, 4f,
                    0f, 1.04f, 0f, 0f, 4f,
                    0f, 0f, 1.04f, 0f, 4f,
                    0f, 0f, 0f, 1f, 0f
                )))
            }
            ColorGradePreset.NOIR_CONTRAST -> {
                m.setSaturation(0.75f)
                m.postConcat(ColorMatrix(floatArrayOf(
                    1.18f, 0f, 0f, 0f, -12f,
                    0f, 1.18f, 0f, 0f, -12f,
                    0f, 0f, 1.18f, 0f, -12f,
                    0f, 0f, 0f, 1f, 0f
                )))
            }
        }
        return ColorMatrixColorFilter(m)
    }

    private fun saveThumbnailSnapshot(
        source: Bitmap,
        hookText: String,
        outFile: File,
        width: Int,
        height: Int,
        paint: Paint
    ) {
        val thumb = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val c = Canvas(thumb)
        drawKenBurns(c, source, width, height, 0.25f, 0, true, paint)
        drawVignetteAndCaptions(c, width, height, hookText, true, 1.18f)
        FileOutputStream(outFile).use { fos ->
            thumb.compress(Bitmap.CompressFormat.JPEG, 90, fos)
        }
        thumb.recycle()
    }

    private fun saveVideoToGallery(file: File, displayName: String): Uri? {
        return try {
            val values = ContentValues().apply {
                put(MediaStore.Video.Media.DISPLAY_NAME, displayName)
                put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/TopicVideoStudio")
                    put(MediaStore.Video.Media.IS_PENDING, 1)
                }
            }
            val resolver = context.contentResolver
            val uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values) ?: return null
            resolver.openOutputStream(uri)?.use { out ->
                file.inputStream().use { it.copyTo(out) }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                values.clear()
                values.put(MediaStore.Video.Media.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            }
            uri
        } catch (_: Exception) {
            null
        }
    }

    private fun saveImageToGallery(file: File, displayName: String): Uri? {
        try {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, displayName)
                put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/TopicVideoStudio")
                }
            }
            val resolver = context.contentResolver
            val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return null
            resolver.openOutputStream(uri)?.use { out ->
                file.inputStream().use { it.copyTo(out) }
            }
            return uri
        } catch (_: Exception) {
            return null
        }
    }
}
