# Meer Video Agent (Android App — Kotlin + Jetpack Compose)

Video tasks ko web research se lekar cinematic **1080p MP4** tak perform karne wali Android app. Render phone par hota hai aur output Gallery me save hota hai.

## APK Kaise Download Karein (GitHub Actions — Free)

1. GitHub repo me **Actions** tab kholein.
2. **"Build Meer Video Agent APK"** workflow ko **Run workflow** se manually chalayein.
3. Build complete hone ke baad **`MeerVideoAgent-v2.2-debug-apk`** artifact download karein.
4. ZIP extract karke `app-debug.apk` apne Android phone par install karein.

## App Features

- **4 Tabs:** `Agent`, `Script`, `Preview`, `Settings`.
- **Chat-first design:** Warm, minimal dark chat workspace with task composer, progress, sources, and quick render action.
- **Aspect Ratios & Length:** `9:16` (`1080×1920`) aur `16:9` (`1920×1080`), **30 second se 20 minute** tak (built-in **30s test script** shamil hai).
- **Task Agent:** `Create a video about Mars` jaisa task likhein; app public web source search karti hai, script/scenes banati hai, public visuals dhoondhti hai, on-device voiceover tayyar karti hai, aur MP4 render karti hai. `render` existing scenes ko export karta hai.
- **Google Flow handoff:** Storyboard ke prompts clipboard me copy karke app tumhare existing Chrome session me Flow kholti hai. Flow me generate/download tum khud confirm karte ho, phir Android Photo Picker se images import hoti hain; app password/cookies nahi padhti.
- **Flow media limits:** Imported images first storyboard scenes se map hoti hain, har image 64 MB tak, aur import ke baad kam-se-kam 512 MB free space rakhi jati hai. Android TTS aur on-device MP4 rendering app ke andar chalte hain.
- **Read-only Web Research:** Wikipedia ke public MediaWiki API se language-matched article extract liya jata hai; source link chat me aur CC BY-SA attribution video ke end-card me dikhte hain. Agent websites par login, post, purchase, ya arbitrary actions nahi karta.
- **Keyless Public Media:** NASA video aur Wikimedia Commons ke sirf Public Domain / CC0 video aur images pehle try hote hain. Pexels/Pixabay keys optional hain; unavailable source par app clear fallback dikhati hai.
- **No YouTube scraping:** Copyright/terms bypass karke video download nahi kiya jata. Aap apni Gallery se media chun sakte hain.
- **Voiceover (Urdu, Hindi, English):**
  - **Gemini TTS** aapki apni API key se (`Settings` me).
  - **Automatic Rate-Limit Fallback:** Gemini API par `429` / quota limit lagne par app automatically **free unlimited Android On-Device TextToSpeech** par switch ho jati hai (aur custom audio option bhi hai).
- **Background Music:** Copyright-free procedural ambient chords jo voiceover ke neeche automatically dheeme (**duck**) ho jate hain.
- **Cinematic Editing:** Ken Burns zoom/pan, crossfade transitions, color grading presets, bold RTL Urdu/Hindi/English captions, auto thumbnail JPG, direct Gallery save (`Movies/TopicVideoStudio`), aur har scene ka **checkpoint/resume**.
- **Export Controls:** Render ke baad thumbnail ke saath video ko play/open, Android file picker se download/copy, ya confirmation ke baad delete kar sakte hain.

## API Key Security (Zaroori)

- Koi bhi API key APK ke andar **hardcode nahi** ki gayi (kyunki koi bhi APK decompile karke key nikaal sakta hai).
- Apni free keys (`Gemini`, `Pexels`, `Pixabay`) sirf app ke **Settings** tab me dalein:
  - Keys `EncryptedSharedPreferences` (**AES-256**) ke zariye phone par safely encrypt hoti hain.
  - Screen par masked (`••••`) rehti hain aur eye toggle button se hi dekhi ja sakti hain.
- Gemini key ho to topic script model se generate hoti hai. Key/quota na ho to app researched article ke text se editable source-based draft banati hai; ye local generative AI model nahi hai. Source credit video ke end-card me add hota hai.
- Pollinations image fallback optional hai aur default se off rehta hai; stock/public-media results ko pehle priority milti hai.

## Local Build (Android Studio)

Agar aap apne PC par build karna chahte hain:
1. Android Studio me `android-video-studio` folder open karein.
2. Gradle sync complete hone dein (JDK 17, Android SDK 35).
3. `Build → Build Bundle(s) / APK(s) → Build APK(s)` chalayein.
