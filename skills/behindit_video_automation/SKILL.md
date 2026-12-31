---
name: behindit-video-automation
description: Complete end-to-end AI video automation skill for producing "Behind It" (@behindit_official) style 2D & 3D cutout motion-graphics explainer Shorts and documentaries using Python (Edge-TTS, Faster-Whisper, Rembg, Pillow/OpenCV, Blender bpy, Manim, MoviePy, FFmpeg) or optional Remotion/Three.js compositors. Drop this SKILL.md into Claude Code, Gemini, Cursor, or any coding agent to generate full audio-synced MP4 videos from a single topic prompt.
---

# BehindIt-Style AI Video Automation Pipeline (`SKILL.md`)

> **Agent Execution Mandate:** Whenever a user asks you to create a video, Short, Reel, or documentary using this skill, you MUST execute the **entire 6-stage deterministic pipeline** below in sequence (`Plan -> Voice + Word Timestamps -> 2D/3D Cutout & Asset Factory -> Motion Compositing -> Sound Design & Audio Mastering -> FFprobe & Visual Verification`). NEVER stop at planning, NEVER output fake placeholders, and NEVER ship unverified video/audio!

---

## 1. Visual & Editorial DNA (The `@behindit_official` Signature Style)

This skill reproduces the high-retention engineering/explainer motion-graphics format popularized by **Behind It (`@behindit_official`)** & dark-studio 3D infographic channels:

1. **Monochrome World + Selective Color-Pop Rule (CRITICAL):**
   - **Environments, roads, railway tracks, skylines, terrain, skies, and architecture** MUST be desaturated matte slate/charcoal (`#14161B` to `#4B5563`, contrast `1.15`, radial studio vignette).
   - ONLY **1–3 storytelling focal subjects** carry vivid saturated color:
     - **Primary Hero Subject:** Electric Cyan (`#00B8FF` / `#0EA5E9`)
     - **Hazard / Problem / Human Actor:** Signal Crimson Red (`#EF4444` / `#E11D48`)
     - **Energy / Sensor / Mechanism Highlight:** Neon Amber-Gold (`#FACC15` / `#F59E0B`)
2. **2.5D Cutouts + 3D Miniature Isometric Dioramas:**
   - Mix **real transparent PNG cutouts** (`rembg` extracted with dark directional studio cast shadows) AND **true 3D objects** (`.glb` / procedural meshes rendered via Blender `bpy`, Three.js WebGL, or isometric 3D renders).
   - Every floating diorama/cutout casts a soft grounded shadow + subtle rim backlight (`#00B8FF` or `#FACC15`) on dark sweep backgrounds (`radial-gradient(#242832 -> #090B0E)`).
3. **Strict Minimal-Text Rule (Show, Don't Clutter!):**
   - Keep **80%+ of the viewport pure clean 3D visual** at all times — NEVER slap giant permanent headlines, extra corner badges, or stacked telemetry boxes over the action.
   - Show **short pointer callout tags (1–3 words max)** or a **single hero number** (`715 M/S`, `2,010 J`, `5 LAYERS`) ONLY at the exact moment an important fact or mechanism is revealed, then fade it out cleanly within `1.8–2.5s`.
   - Zero unnecessary static banners or repetitive top/bottom bars. Only **moment-triggered key labels** + **clean word-synced subtitles**.
4. **Photorealistic / Blender-Grade 3D Quality Bar (Zack D. Films + `@behindit_official`):**
   - **Never ship boxy, low-poly, or flat-colored primitives.** Use smooth curved geometry (`LatheGeometry`, beveled `ExtrudeGeometry`, high-segment capsules/cylinders, smooth normals), realistic real-world proportions, and proper physical colors (wood grain, brushed steel, copper, Fresnel tinted glass, concrete range floor).
   - **Studio Lighting Rig:** Soft overhead key + warm camera-side fill + crisp cyan/amber rim separation + contact shadows + subtle volumetric fog so hero subjects pop sharply off the dark background at native `1080x1920` (zero upscale blur).
   - **Natural Motion & Real-Life Storytelling:** When explaining a real-world object (e.g., rifle, car brake, dam, submarine, phone battery), show the actual human/machine context in action — proper recoil, particles, cross-section cutaways, and smooth cinematic camera tracking every `2.5–3.5s`.
5. **Tight Hook-Explain-Payoff Pacing (`35–55s` Vertical `9:16` or `16:9` Explainer):**
   - **0–3s Hook:** Immediate visual paradox + question (*"Bina brake ke 40-ton truck pahad par rukta kaise hai?"*).
   - **3–35s Mechanism Steps:** Step-by-step cause -> sensor/physics -> real consequence, visually tracked with animated glowing lines, arrow trajectories, cross-sections, and zoom-ins every `2.5–4.0s`.
   - **35–48s Payoff + Loop/CTA:** Crisp punchline or curiosity question that triggers comments and seamlessly loops back to Beat 1.
6. **Tactile Sound Design & Captions:**
   - Frame-locked SFX (`whoosh` on transitions, `pop` on callout tags, `tick` on counters/scanners, `thud` on impacts, `hum/riser` on danger buildup).
   - Subtitles centered in lower safe zone (`y = 78%–84%` height), crisp white with dark outline stroke (`BorderStyle=1` or bold outline — **no ugly opaque black box**), active spoken word highlighted in `#FACC15`.

---

## 2. System Environment & Python Dependencies

Verify or install these tools before running the pipeline:

```bash
# System binaries (Linux / macOS)
# ffmpeg (>=4.4 with libx264, libass, sidechaincompress, loudnorm), optionally blender (for true 3D .blend/.glb renders)
ffmpeg -version

# Core Python Automation Stack
pip install --upgrade \
  edge-tts \
  faster-whisper \
  pillow \
  numpy \
  opencv-python-headless \
  rembg \
  onnxruntime \
  moviepy \
  requests
# Optional pure-vector/diagram animation engine:
pip install manim
```

> **Tool Selection Matrix (Pick Best Tool per Asset Type):**
> - **3D Vehicles, Mechanical Cutaways, Isometric Terrain/Ramps/Tracks:** **Blender Python (`bpy`) headless** (`film_transparent=True` PNG sequences) OR **Three.js + Playwright headless WebGL transparent PNG sequence** OR AI 3D isometric renders on `#111318` isolated via `rembg`.
> - **Real World Objects / People / Icons / Hardware Cutouts:** Fetch clean photo (Wikimedia/Pexels/Unsplash/user assets) -> **`rembg` (`u2net` or `birefnet-general`)** -> **OpenCV matte erosion** (removes white border halo) -> **Pillow soft drop shadow**.
> - **Vector Graphs, Physics Trajectories, Glowing Routes, Blueprint Lines:** **Manim (`manim -qh -t`)** OR **OpenCV/Pillow super-sampled (`2x` AA) vector frame drawer**.
> - **Compositing & Easing Engine:** **Python Pillow/NumPy frame renderer piped directly to FFmpeg stdin (`rawvideo` / `png`)** OR **MoviePy v2** (`ffmpeg` pipe is 4x faster and handles infinite layers cleanly!).

---

## 3. Standard Project Directory Structure

Always scaffold a clean workspace per video job:

```text
video_project/
├── brief.json              # Scene-by-scene visual plan & beat sheet
├── audio/
│   ├── vo_beat_00.mp3      # Raw TTS voice per beat
│   ├── words.json          # Word-level millisecond timestamps (Whisper/EdgeTTS)
│   ├── sfx_*.wav           # Synthesized/normalized sound effects
│   ├── bg_score.wav        # Procedural tension / tech underscore
│   └── master_lufs14.wav   # Ducked & loudnorm -14 LUFS master audio
├── assets/
│   ├── raw/                # Downloaded/generated raw plates & 3D renders
│   ├── cutouts/            # Cleaned RGBA transparent PNG cutouts
│   ├── 3d_frames/          # Rendered transparent RGBA sequences from Blender/Three.js
│   └── bg_plates/          # Monochrome desaturated + vignette 1080x1920 plates
├── frames/                 # Optional debug frames
├── cuts/                   # Per-beat encoded H.264 30fps segments
├── scripts/
│   ├── 01_plan_beats.py
│   ├── 02_voice_and_sync.py
│   ├── 03_assets_2d_3d.py
│   ├── 04_motion_render.py
│   ├── 05_sound_master.py
│   └── 06_verify.py
└── output/
    ├── final_short.mp4
    └── cover_thumb.jpg
```

---

## 4. Detailed Step-by-Step Pipeline Implementation

### Stage 1: Visual Beat-Sheet Planning (`01_plan_beats.py`)

Before touching any renderer, generate `brief.json` mapping **every sentence of narration** to concrete 2D/3D objects, selective color masks, camera motion, callout labels, and SFX cues. Never animate abstract filler shapes — every visual element must depict an actual mechanism from the narration.

Required JSON schema per beat:
```json
{
  "format": "9:16",
  "width": 1080,
  "height": 1920,
  "fps": 30,
  "language": "hinglish",
  "title": "How Does a Truck Stop Without Brakes?",
  "beats": [
    {
      "id": "b01_hook",
      "spoken_text": "Socho, ek 40 ton ka truck full speed mein neeche aa raha hai... aur uske brakes fail ho jayein!",
      "bg_style": "monochrome_highway_curve",
      "camera_move": "isometric_push",
      "hero_3d_or_cutout": {
        "type": "3d_isometric_truck",
        "asset": "truck_hazard.png",
        "color_pop": "red",
        "motion": "slide_down_slope"
      },
      "callout_tags": [
        { "text": "NO BRAKES", "bg": "#E11D48", "fg": "#FFFFFF", "anchor": [0.50, 0.44], "appear_frac": 0.48 }
      ],
      "glow_paths": [
        { "color": "#EF4444", "points": [[0.25, 0.35], [0.50, 0.50], [0.72, 0.62]], "dashed": true }
      ],
      "sfx_cues": [
        { "type": "whoosh", "offset_frac": 0.02 },
        { "type": "thud", "offset_frac": 0.50 }
      ]
    }
  ]
}
```

---

### Stage 2: Voiceover & Frame-Exact Word Sync (`02_voice_and_sync.py`)

Generate crisp narration AND extract exact word-level timestamps so **captions + callouts + 3D reveals fire on the exact spoken syllable**. Choose between **Option A (Free Unlimited `edge-tts`)** or **Option B (AI Studio / Gemini Native Audio TTS — Ultra-Realistic Human Narration)**:

#### Option A: `edge-tts` (Zero API Key, Built-in WordBoundary)
- **Hindi / Hinglish / Roman Urdu Voices (`edge-tts`):**
  - Energetic Male Explainer: `hi-IN-MadhurNeural` (`rate="+6%"`) or `ur-PK-AsadNeural`
  - English Explainer: `en-US-AndrewMultilingualNeural` or `en-GB-RyanNeural`
- **Timestamp Extraction:** Use `edge_tts.Communicate(...).stream()` (`WordBoundary` events) OR run `faster-whisper` (`model_size="small"`) on the generated MP3/WAV for 100% alignment accuracy!

```python
# 02_voice_and_sync.py
import asyncio, json, os, subprocess
import edge_tts

VOICE = "hi-IN-MadhurNeural"  # Switch to ur-PK-AsadNeural or en-US-AndrewNeural as needed

async def synth_beat(text: str, mp3_out: str):
    comm = edge_tts.Communicate(text, VOICE, rate="+5%", pitch="-2Hz")
    words = []
    with open(mp3_out, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append({"word": chunk["text"], "start": round(start_s, 3), "end": round(start_s + dur_s, 3)})
    return words

def get_duration(path: str) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ], text=True)
    return float(out.strip())

async def main():
    with open("brief.json") as f:
        brief = json.load(f)
    os.makedirs("audio", exist_ok=True)
    timeline = []
    cursor = 0.0
    fps = brief.get("fps", 30)

    for idx, beat in enumerate(brief["beats"]):
        mp3_path = f"audio/vo_beat_{idx:02d}.mp3"
        words = await synth_beat(beat["spoken_text"], mp3_path)
        dur = get_duration(mp3_path)
        pause = 0.55 if idx == len(brief["beats"]) - 1 else 0.18
        frames = max(30, round((dur + pause) * fps))
        seg_dur = frames / fps

        # Fallback uniform word timing if provider omits WordBoundary chunks
        if not words:
            toks = beat["spoken_text"].split()
            dt = max(0.15, dur / max(1, len(toks)))
            words = [{"word": w, "start": round(i * dt, 3), "end": round((i + 1) * dt, 3)} for i, w in enumerate(toks)]

        timeline.append({
            "beat_id": beat["id"],
            "audio_path": mp3_path,
            "start_sec": round(cursor, 4),
            "duration_sec": round(seg_dur, 4),
            "frames": frames,
            "words": words,
        })
        cursor += seg_dur

    with open("audio/words.json", "w") as f:
        json.dump({"total_sec": round(cursor, 4), "beats": timeline}, f, indent=2)

if __name__ == "__main__":
    asyncio.run(main())
```

#### Option B: AI Studio / Gemini Native Audio TTS (Recommended for Broadcast Realism)
When running inside **Google AI Studio** or with `GEMINI_API_KEY`, use Gemini's native audio generation models (`gemini-2.5-flash-preview-tts` / `gemini-3.8-flash-tts`) with prebuilt voices (`Charon` deep authoritative baritone, `Puck` energetic explainer, `Fenrir` crisp narrator, `Aoede` warm female).

1. **Roman Urdu / Hinglish Pronunciation Rule:** For authentic Pakistani/Indian accent without robotic mistakes, transliterate Urdu words into **Urdu script (`اردو`)** or Devanagari while keeping English technical terms (`AK-47`, `Polycarbonate`, `7.62mm`, `Subscribe`) in clean Latin letters!
2. **PCM-to-WAV + Studio Warmth EQ:** Gemini returns raw `audio/pcm;rate=24000` (24kHz mono 16-bit LE) base64 bytes. Wrap in a 44-byte RIFF/WAV header, master with crisp chest EQ (`highpass=f=70,equalizer=f=125:g=2.4,equalizer=f=2600:g=2.4,acompressor=threshold=-17dB:ratio=3,loudnorm=I=-14`), and extract word timings via **`faster-whisper`** (`word_timestamps=True`)!

```python
# 02b_ai_studio_gemini_tts.py (pip install google-genai faster-whisper)
import base64, os, subprocess, wave
from google import genai
from google.genai import types
from faster_whisper import WhisperModel

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
whisper = WhisperModel("small", compute_type="int8")

def synth_ai_studio_beat(spoken_text: str, out_wav: str, voice_name: str = "Charon"):
    resp = client.models.generate_content(
        model="gemini-2.5-flash-preview-tts",
        contents=spoken_text,
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice_name)
                )
            ),
        ),
    )
    part = resp.candidates[0].content.parts[0].inline_data
    pcm_bytes = base64.b64decode(part.data) if isinstance(part.data, str) else part.data
    raw_wav = out_wav.replace(".wav", ".raw24k.wav")
    with wave.open(raw_wav, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(pcm_bytes)

    # Studio chest EQ + -14 LUFS normalization @ 44.1kHz stereo
    subprocess.run([
        "ffmpeg", "-y", "-i", raw_wav,
        "-af", "highpass=f=70,equalizer=f=125:width_type=h:width=100:g=2.4,equalizer=f=2600:width_type=h:width=1000:g=2.4,acompressor=threshold=-17dB:ratio=3,loudnorm=I=-14:TP=-1.2:LRA=7",
        "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", out_wav
    ], check=True)

    segments, _ = whisper.transcribe(out_wav, word_timestamps=True)
    words = [
        {"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)}
        for seg in segments for w in (seg.words or [])
    ]
    return words
```

> **TypeScript / Node.js Note (`@google/genai`):** Use `ai.models.generateContent({ model: 'gemini-2.5-flash-preview-tts', contents: [{ role: 'user', parts: [{ text: urduText }] }], config: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } } } })` (and cache generated `.wav` by SHA-1 hash so re-renders never burn duplicate TTS quota!).

---

### Stage 3: 2D Cutouts & Real 3D Objects Asset Factory (`03_assets_2d_3d.py`)

Never draw crude flat rectangles/circles as fake illustrations. Generate **clean real-world cutouts AND real 3D isometric renders**:

#### A) Auto-Cutout + Edge Matte Cleanup (`rembg` + OpenCV)
Eliminates white/jagged halos and creates studio cast shadows:

```python
# cutout_helper.py
import cv2, numpy as np
from PIL import Image, ImageFilter
from rembg import remove

def make_clean_cutout(src_path: str, out_png: str, erode_px: int = 1, add_shadow: bool = True):
    img = Image.open(src_path).convert("RGBA")
    cut = remove(img)  # Automated foreground extraction with alpha channel
    arr = np.array(cut)

    # Trim light matte fringe around alpha boundary
    if erode_px > 0:
        alpha = arr[:, :, 3]
        kernel = np.ones((erode_px * 2 + 1, erode_px * 2 + 1), np.uint8)
        alpha_eroded = cv2.erode(alpha, kernel, iterations=1)
        arr[:, :, 3] = cv2.GaussianBlur(alpha_eroded, (3, 3), 0)

    clean = Image.fromarray(arr, "RGBA")
    bbox = clean.getbbox()
    if bbox:
        clean = clean.crop(bbox)

    if add_shadow:
        pad = 40
        canvas = Image.new("RGBA", (clean.width + pad * 2, clean.height + pad * 2), (0, 0, 0, 0))
        shadow_alpha = clean.split()[3].point(lambda p: int(p * 0.68))
        shadow = Image.new("RGBA", clean.size, (0, 0, 0, 255))
        shadow.putalpha(shadow_alpha)
        shadow = shadow.filter(ImageFilter.GaussianBlur(18))
        canvas.paste(shadow, (pad, pad + 18), shadow)
        canvas.paste(clean, (pad, pad), clean)
        clean = canvas

    clean.save(out_png, "PNG")
```

#### B) Selective Color-Pop Grading (`Behind It` Signature Background Look)
Turns any real photograph or 3D scene into a **desaturated charcoal environment** while keeping **Cyan (`180-220 deg`), Red (`340-20 deg`), or Amber (`35-60 deg`)** vivid!

```python
def apply_selective_color_pop(bgr_img: np.ndarray, keep_hues=("red", "cyan", "amber")) -> np.ndarray:
    hsv = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]  # OpenCV H: 0..179

    mask = np.zeros_like(h, dtype=bool)
    if "red" in keep_hues:
        mask |= ((h <= 12) | (h >= 165)) & (s > 75)
    if "cyan" in keep_hues:
        mask |= (h >= 85) & (h <= 115) & (s > 65)
    if "amber" in keep_hues:
        mask |= (h >= 15) & (h <= 34) & (s > 85)

    # Desaturate everything outside focal color masks & darken slightly for contrast
    s_new = np.where(mask, np.clip(s * 1.25, 0, 255), s * 0.06)
    v_new = np.where(mask, np.clip(v * 1.06, 0, 255), v * 0.72)

    out_hsv = np.stack([h, s_new, v_new], axis=-1).astype(np.uint8)
    return cv2.cvtColor(out_hsv, cv2.COLOR_HSV2BGR)
```

#### C) True 3D Isometric Objects & Dioramas (Headless Blender `bpy` OR Fallback Isometric Prompting)
When **Blender** is installed (`shutil.which("blender")`), execute a headless Python script (`blender --background --python render_3d.py`) to build/load `.glb` models, apply **monochrome world + glowing cyan/red accents**, orbit an orthographic/isometric camera, and render **transparent RGBA 3D frames** (`film_transparent = True`):

```python
# render_3d_diorama.py (invoked via: blender --background --python render_3d_diorama.py)
import bpy, math

def render_3d_ramp_scene(out_dir: str, total_frames: int = 90):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if hasattr(bpy.types, "BLENDER_EEVEE_NEXT") else "BLENDER_EEVEE"
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1080
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    # Camera isometric 3/4 view
    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.lens = 55
    cam = bpy.data.objects.new("IsoCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = (7.5, -7.5, 5.8)
    cam.rotation_euler = (math.radians(58), 0, math.radians(45))

    # Studio Rim Lighting
    key = bpy.data.lights.new("KeyLight", type="AREA")
    key.energy = 800
    key_obj = bpy.data.objects.new("KeyLight", key)
    scene.collection.objects.link(key_obj)
    key_obj.location = (4, -4, 8)

    # Example: Load 3D .glb asset OR build procedural concrete ramp + red vehicle block
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.25))
    truck = bpy.context.active_object
    truck.scale = (1.6, 0.85, 0.75)
    mat_red = bpy.data.materials.new("SignalRed")
    mat_red.use_nodes = True
    bsdf = mat_red.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.88, 0.09, 0.16, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.25
    truck.data.materials.append(mat_red)

    for f in range(1, total_frames + 1):
        u = (f - 1) / max(1, total_frames - 1)
        truck.location.x = -3.0 + u * 5.2
        truck.location.z = 0.35 + max(0, u - 0.45) * 1.8
        truck.rotation_euler.y = -math.radians(18) if u > 0.45 else 0
        scene.frame_set(f)
        scene.render.filepath = f"{out_dir}/f_{f:04d}.png"
        bpy.ops.render.render(write_still=True)
```

> **Fallback When Blender Is Unavailable:** Use `playwright` + **Three.js WebGL** (`renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })`) to render real lit 3D `.glb`/procedural meshes frame-by-frame at `0ms` latency via `page.screenshot({ type: 'png', omitBackground: true })`, OR fetch/generate isometric 3D diorama PNGs over a `#14161B` sweep and isolate foreground objects via `rembg`.

#### D) Generative 2D/3D Isometric Prompt Formula (Gemini Imagen / Flux)
When generating custom visuals for a beat:
> `"3D isometric miniature engineering diorama floating on a pure smooth matte dark charcoal background (#14161B), desaturated monochrome grey environment and tracks, ONE vivid signal-red cargo truck and glowing cyan sensor strip, cinema rim lighting, clean crisp edges, zero text, zero watermark, photorealistic miniature studio render"`

---

### Stage 4: Motion Compositing Engine (`04_motion_render.py`)

Render smooth **30fps keyframed 2D/3D animation** using easing physics (`ease_out_back` overshoot, `ease_out_expo`, `smooth_step`, camera drift/push) and pipe raw frames directly into `ffmpeg` (`stdin`). Never dump static slides!

#### Built-in Python Easing + Motion Primitives + Callout Tag Renderer:

```python
# 04_motion_render.py
import json, math, os, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))

def ease_out_expo(x: float) -> float:
    t = clamp01(x)
    return 1.0 if t == 1.0 else 1.0 - math.pow(2.0, -10.0 * t)

def ease_out_back(x: float) -> float:
    t = clamp01(x)
    c1 = 1.65
    c3 = c1 + 1.0
    return 1.0 + c3 * math.pow(t - 1.0, 3) + c1 * math.pow(t - 1.0, 2)

def make_studio_sweep_bg(w: int = W, h: int = H) -> Image.Image:
    # Dark obsidian matte radial studio sweep matching @behindit_official
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = (xx - w * 0.5) / (w * 0.65)
    dy = (yy - h * 0.44) / (h * 0.55)
    dist = np.sqrt(dx * dx + dy * dy)
    val = np.clip(42.0 - dist * 29.0, 8.0, 44.0)
    rgb = np.stack([val * 0.96, val * 0.99, val * 1.06], axis=-1).astype(np.uint8)
    return Image.fromarray(rgb, "RGB").convert("RGBA")

def draw_pointer_callout(canvas: Image.Image, text: str, center_xy, bg_hex: str, fg_hex: str, scale: float, font):
    if scale <= 0.04:
        return
    txt = text.upper()
    pad_x, pad_y = 26, 14
    tmp_draw = ImageDraw.Draw(canvas)
    bbox = tmp_draw.textbbox((0, 0), txt, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    bw, bh = tw + pad_x * 2, th + pad_y * 2 + 18

    tag = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    d = ImageDraw.Draw(tag)
    # Main crisp badge rectangle + bottom pointer triangle
    r_h = bh - 16
    d.rounded_rectangle([0, 0, bw - 1, r_h], radius=10, fill=bg_hex)
    cx = bw // 2
    d.polygon([(cx - 14, r_h - 1), (cx + 14, r_h - 1), (cx, bh - 1)], fill=bg_hex)
    d.text((pad_x, pad_y - 4), txt, font=font, fill=fg_hex)

    nw, nh = max(1, int(bw * scale)), max(1, int(bh * scale))
    tag_s = tag.resize((nw, nh), Image.Resampling.LANCZOS)
    px = int(center_xy[0] - nw // 2)
    py = int(center_xy[1] - nh)
    canvas.alpha_composite(tag_s, (px, py))

def draw_glow_path(canvas: Image.Image, norm_pts, progress: float, color_rgba=(250, 204, 21, 255), width: int = 10):
    if progress <= 0.01 or len(norm_pts) < 2:
        return
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    pts = [(p[0] * canvas.width, p[1] * canvas.height) for p in norm_pts]
    # Subdivide & draw up to progress fraction
    seg_total = len(pts) - 1
    upto = clamp01(progress) * seg_total
    draw_pts = [pts[0]]
    for i in range(seg_total):
        if i + 1 <= upto:
            draw_pts.append(pts[i + 1])
        else:
            frac = upto - i
            if frac > 0:
                x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * frac
                y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * frac
                draw_pts.append((x, y))
            break
    if len(draw_pts) >= 2:
        # Outer bloom + crisp core line
        d.line(draw_pts, fill=(color_rgba[0], color_rgba[1], color_rgba[2], 70), width=width * 3, joint="curve")
        d.line(draw_pts, fill=color_rgba, width=width, joint="curve")
    canvas.alpha_composite(overlay)

def draw_synced_captions(canvas: Image.Image, words: list, t_sec: float, font):
    # Chunk into 3-4 words max per caption window
    if not words:
        return
    chunks = [words[i:i + 4] for i in range(0, len(words), 4)]
    active_chunk = chunks[-1]
    for ch in chunks:
        if ch[0]["start"] <= t_sec <= ch[-1]["end"] + 0.15:
            active_chunk = ch
            break
    d = ImageDraw.Draw(canvas)
    y_center = int(H * 0.82)
    spacing = 16
    widths = [d.textbbox((0, 0), w["word"], font=font)[2] for w in active_chunk]
    total_w = sum(widths) + spacing * (len(active_chunk) - 1)
    cur_x = (W - total_w) // 2
    for idx, w in enumerate(active_chunk):
        is_now = w["start"] <= t_sec <= w["end"] + 0.06
        color = "#FACC15" if is_now else "#FFFFFF"
        d.text(
            (cur_x, y_center),
            w["word"],
            font=font,
            fill=color,
            stroke_width=7,
            stroke_fill="#06080D",
        )
        cur_x += widths[idx] + spacing
```

> **Diagram / Equation / Route Alternative (`Manim`):**
> When the script calls for animated flowcharts, world map flight paths, or mechanical blueprints, run:
> ```bash
> manim -qh -t --format=png scene_diagram.py MechanismDiagram
> ```
> The `-t` flag outputs **transparent RGBA frames** which `04_motion_render.py` alpha-composites straight over the dark monochrome studio plate!

> **Optional Remotion Mode (React Motion Graphics):**
> When UI cards, data dashboards, or smooth typography systems are requested alongside Python assets, generate TTS + `rembg` cutouts via Python Stages 1–3, then render via `npx remotion render` using `spring()` and `interpolate()` synced to `audio/words.json`.

---

### Stage 5: Sound Design, Tension Bed & `-14 LUFS` Master (`05_audio_and_ffmpeg_master.py`)

A silent or monotone visual reel fails retention. Synthesize crisp SFX & a dark ambient tech/tension bed, then mix via FFmpeg `sidechaincompress` + `loudnorm`:

1. **Procedural SFX Bank:**
   - `whoosh` (band-pass swept pink noise, `0.45s`) -> Scene switches & object slide-ins
   - `pop` (pitch-swept sine `420Hz -> 920Hz`, `0.18s`) -> Pointer callout tags appearing
   - `thud` (sub impact `110Hz -> 38Hz`, `0.28s`) -> Heavy mechanical / problem reveal
   - `tick` (crisp `2200Hz` micro impulse, `0.06s`) -> Numbers / sensors / radar scan
2. **Dark Tech Tension Underscore:** Low-pass filtered sub pulse (`55Hz` minor drone) + subtle rhythmic pluck at `-18dB` underneath narration.
3. **Mandatory Broadcast Mix Filter (`FFmpeg`):**
```text
[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.85[mus];
[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vsc1][vsc2][vmix];
[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.65[sfx];
[mus][vsc1]sidechaincompress=threshold=0.035:ratio=1.7:attack=20:release=280[mus_duck];
[sfx][vsc2]sidechaincompress=threshold=0.025:ratio=3.0:attack=12:release=180[sfx_duck];
[mus_duck][vmix][sfx_duck]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.96,loudnorm=I=-14:TP=-1.0:LRA=7[outa]
```
4. **Final YouTube Color & Metadata Lock:**
   - Video: `-c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 30 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv`
   - Audio: `-c:a aac -b:a 160k -ar 44100`
   - Cover Thumbnail: Attach `cover_thumb.jpg` cleanly via `-map 1:v:0 -c:v:1 mjpeg -disposition:v:1 attached_pic` (**never** append cover frames onto playback stream `v:0`!).

---

### Stage 6: Mandatory Verification Gate (`06_verify.py`)

Before reporting completion to the user, ALWAYS run:

```python
import json, subprocess

probe = json.loads(subprocess.check_output([
    "ffprobe", "-v", "quiet", "-print_format", "json",
    "-show_format", "-show_streams", "output/final_short.mp4"
], text=True))

v = next(s for s in probe["streams"] if s["codec_type"] == "video")
a = next(s for s in probe["streams"] if s["codec_type"] == "audio")
assert v["codec_name"] == "h264", f"Bad video codec: {v['codec_name']}"
assert a["codec_name"] == "aac", f"Bad audio codec: {a['codec_name']}"
assert int(v["width"]) in (1080, 1920), f"Unexpected width: {v['width']}"
assert float(probe["format"]["duration"]) > 5.0, "Video too short"

# Check loudness via ffmpeg ebur128
ebur = subprocess.run([
    "ffmpeg", "-i", "output/final_short.mp4", "-af", "ebur128=framelog=quiet", "-f", "null", "-"
], capture_output=True, text=True).stderr
print("VERIFIED:", v["width"], "x", v["height"], "dur:", probe["format"]["duration"])
```

And extract `3–5` sample frames (`0.2s`, mid-scenes, `end - 0.3s`) to confirm:
- No text overlaps captions.
- Cutouts have clean alpha edges without white halos.
- Selective color-pop hierarchy draws the eye straight to the hero 2D/3D object.

---

## 5. High-CTR Viral Topic Playbook (`@behindit_official` Formula)

Use this checklist when choosing or refining topics for the user:
1. **Invisible Everyday Infrastructure:** *"How do authorities weigh a moving 40-ton truck without stopping it?"*
2. **Fail-Safe Engineering:** *"How does a truck stop on a steep mountain if its brakes completely fail?"*
3. **Hidden Railway / Aviation Logic:** *"How does a slow goods train let a 130 km/h express pass on the same single track?"*
4. **Daily Life Micro-Physics:** *"Why does food stay ice-cold in the center inside a microwave?"*
5. **City Underground / Grid Mysteries:** *"Where does all sewage & rainwater disappear in 10 minutes during a cloudburst?"*
