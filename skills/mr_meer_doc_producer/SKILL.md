---
name: "mr-meer-doc-producer"
description: >
  Mr Meer Official programmatic documentary & motion-graphics production skill.
  Combines patterns from remotion-dev/skills, heygen-com/hyperframes, ffmpeg-skill,
  and Vox / Johnny Harris / MagnatesMedia / Dhruv Rathee editing grammar for
  Pakistani Roman Urdu YouTube documentaries.
---

# Mr Meer Official — Documentary Motion Graphics & Editing Skill

## 1. Visual Craft & Motion Physics (Remotion + HyperFrames Rules)
- **No Linear Transitions**: Always use spring or ease-out physics (`cubic-bezier(0.16, 1, 0.3, 1)` or overshoot spring) for card entrances, bar charts, and badges.
- **Staggered Entrances**: Never pop all elements on frame 0. Stagger eyebrow badge (`+0ms`), headline (`+90ms`), highlighter sweep (`+240ms`), and proof stamp (`+420ms`).
- **No Flat Digital Backgrounds**: Always layer subtle tactile textures—grid lines, 12–16% paper/film grain, radial vignette, and soft ambient breathing motion (`sin(t)`) so zero frames feel dead or PowerPoint-static.
- **Vox 12fps Stutter Accent**: Supporting annotations, circles, and highlighter sweeps should have tactile hand-crafted pacing rather than sterile robotic smoothness.

## 2. Investigative Documentary Grammar (Dhruv / Johnny Harris / Vox)
- **In-Media-Res Cold Open (0:00–0:20)**: Never open with "Assalam-o-Alaikum dosto aaj hum baat karenge". Open inside a vivid scene, shock number, or relatable 2 AM human tension, then weave in "Mr Meer Official".
- **3–5 Second Pattern Interrupts**: Switch visual shot, scale (`in` / `out` / `crash`), motion-graphic proof card, or host reaction cut every 2.5–4.5 seconds.
- **Highlighter Evidence & Geo-Context**: When citing a policy, year, report, or quote, sweep a translucent yellow/amber marker across the exact phrase while firing a `paper` or `typewriter` micro-SFX.

## 3. Two-Stage Rendering Pipeline (FFmpeg + Headless Compositor)
1. **Stage 1 (Motion Graphics Plates)**: Render deterministic HTML/CSS/SVG motion cards via headless Chromium (`1280x720` or `1920x1080` / `720x1280`) with tactile textures and export crisp H.264 pieces.
2. **Stage 2 (FFmpeg Mastering)**: Normalize stock B-roll (`docGrade` subtle contrast/saturation + micro-vignette), synthesize `-14 LUFS` warm `Charon` Pakistani Urdu voiceover (`voiceMasterFilter`), duck BGM + micro-SFX cleanly (`dualDuckMixFilter`), burn clean `BorderStyle=1` ASS karaoke captions (zero bottom dark shade box), and verify streams with `ffprobe`.

## 4. Packaging & High-CTR Thumbnail Standard
- **Left-Side Masked Anonymous Host**: Keep the masked host on the LEFT side (never reveal a real face) pointing or reacting toward the right-hand visual subject.
- **1 + 1 = 3 Curiosity Gap**: Thumbnail displays 2–4 bold Roman Urdu shock words while the title completes the mystery without repeating identical wording.
