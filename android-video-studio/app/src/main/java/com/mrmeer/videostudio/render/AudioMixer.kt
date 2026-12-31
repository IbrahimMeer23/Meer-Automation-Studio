package com.mrmeer.videostudio.render

import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin

/**
 * Generates copyright-free cinematic ambient music procedurally,
 * decodes/resamples per-scene voiceover WAV files, and mixes them with
 * smooth automatic sidechain-style ducking under narration.
 */
object AudioMixer {

    const val TARGET_SAMPLE_RATE = 44100

    fun readWavAsMonoFloat(file: File): Pair<FloatArray, Int> {
        if (!file.exists() || file.length() <= 44) return FloatArray(0) to TARGET_SAMPLE_RATE
        return try {
            val bytes = FileInputStream(file).use { it.readBytes() }
            val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            if (bytes.size < 44) return FloatArray(0) to TARGET_SAMPLE_RATE
            val channels = buf.getShort(22).toInt().coerceAtLeast(1)
            val sampleRate = buf.getInt(24).coerceAtLeast(8000)
            val bitsPerSample = buf.getShort(34).toInt().coerceAtLeast(8)

            // Find "data" chunk safely
            var offset = 12
            var dataStart = 44
            var dataSize = bytes.size - 44
            while (offset + 8 <= bytes.size) {
                val id = String(bytes, offset, 4, Charsets.US_ASCII)
                val size = buf.getInt(offset + 4)
                if (id == "data") {
                    dataStart = offset + 8
                    dataSize = size.coerceAtMost(bytes.size - dataStart)
                    break
                }
                offset += 8 + size.coerceAtLeast(0)
            }

            if (bitsPerSample != 16 || dataSize <= 0) return FloatArray(0) to sampleRate
            val frameCount = dataSize / (2 * channels)
            val out = FloatArray(frameCount)
            var idx = dataStart
            for (i in 0 until frameCount) {
                var sum = 0f
                for (c in 0 until channels) {
                    val sample = ((bytes[idx + 1].toInt() shl 8) or (bytes[idx].toInt() and 0xFF)).toShort()
                    sum += sample / 32768f
                    idx += 2
                }
                out[i] = (sum / channels).coerceIn(-1f, 1f)
            }
            out to sampleRate
        } catch (_: Exception) {
            FloatArray(0) to TARGET_SAMPLE_RATE
        }
    }

    fun resampleLinear(input: FloatArray, fromRate: Int, toRate: Int): FloatArray {
        if (input.isEmpty() || fromRate == toRate) return input
        val ratio = fromRate.toDouble() / toRate.toDouble()
        val outLen = (input.size / ratio).toInt().coerceAtLeast(1)
        val out = FloatArray(outLen)
        for (i in 0 until outLen) {
            val pos = i * ratio
            val i0 = pos.toInt().coerceIn(0, input.lastIndex)
            val i1 = (i0 + 1).coerceIn(0, input.lastIndex)
            val frac = (pos - i0).toFloat()
            out[i] = input[i0] * (1f - frac) + input[i1] * frac
        }
        return out
    }

    /**
     * Builds a warm, royalty-free cinematic chord pad track and ducks it
     * smoothly beneath the spoken voiceover. Outputs 16-bit mono PCM bytes.
     */
    fun mixWithAmbientDucking(
        voiceTrack: FloatArray,
        voiceVolume: Float,
        musicVolume: Float
    ): ShortArray {
        val totalSamples = voiceTrack.size
        val mixed = ShortArray(totalSamples)

        // Subtle documentary chord progression (Am - F - C - G)
        val chords = arrayOf(
            floatArrayOf(110.0f, 130.81f, 164.81f, 220.0f),
            floatArrayOf(87.31f, 130.81f, 174.61f, 220.0f),
            floatArrayOf(130.81f, 164.81f, 196.0f, 261.63f),
            floatArrayOf(98.0f, 123.47f, 146.83f, 196.0f)
        )
        val chordLen = TARGET_SAMPLE_RATE * 5
        var envelope = 0f

        for (i in 0 until totalSamples) {
            val t = i.toFloat() / TARGET_SAMPLE_RATE
            val vRaw = voiceTrack[i] * voiceVolume
            val absV = abs(vRaw)

            // Smooth sidechain envelope follower
            val attack = 0.008f
            val release = 0.00018f
            envelope = if (absV > envelope) {
                envelope + (absV - envelope) * attack
            } else {
                envelope + (absV - envelope) * release
            }

            // Duck music smoothly down to ~18% during active voiceover
            val duckFactor = (1f - (envelope * 4.5f).coerceIn(0f, 0.82f))

            val chordIdx = (i / chordLen) % chords.size
            val chord = chords[chordIdx]
            var pad = 0f
            for (f in chord) {
                pad += sin(2.0 * PI * f * t).toFloat() * 0.12f
                pad += sin(2.0 * PI * (f * 2.0) * t).toFloat() * 0.03f
            }
            // Gentle slow swell so chord transitions breathe smoothly
            val posInChord = (i % chordLen).toFloat() / chordLen
            val swell = sin(posInChord * PI).toFloat().coerceIn(0.25f, 1f)
            val musicSample = pad * swell * musicVolume * duckFactor

            // Fade in first 0.5s and fade out last 1.2s
            val fadeIn = (i.toFloat() / (TARGET_SAMPLE_RATE * 0.5f)).coerceIn(0f, 1f)
            val fadeOut = ((totalSamples - i).toFloat() / (TARGET_SAMPLE_RATE * 1.2f)).coerceIn(0f, 1f)
            val sample = (vRaw + musicSample) * fadeIn * fadeOut
            mixed[i] = (sample.coerceIn(-0.98f, 0.98f) * 32767f).toInt().toShort()
        }
        return mixed
    }

    fun writeShortsAsWav(samples: ShortArray, sampleRate: Int, outFile: File) {
        val dataSize = samples.size * 2
        val header = ByteArray(44)
        val buf = ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN)
        buf.put("RIFF".toByteArray(Charsets.US_ASCII))
        buf.putInt(dataSize + 36)
        buf.put("WAVE".toByteArray(Charsets.US_ASCII))
        buf.put("fmt ".toByteArray(Charsets.US_ASCII))
        buf.putInt(16)
        buf.putShort(1)
        buf.putShort(1)
        buf.putInt(sampleRate)
        buf.putInt(sampleRate * 2)
        buf.putShort(2)
        buf.putShort(16)
        buf.put("data".toByteArray(Charsets.US_ASCII))
        buf.putInt(dataSize)

        val pcmBytes = ByteArray(dataSize)
        ByteBuffer.wrap(pcmBytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().put(samples)

        FileOutputStream(outFile).use { fos ->
            fos.write(header)
            fos.write(pcmBytes)
        }
    }
}
