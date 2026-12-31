# Topic Video Studio (Android App — Kotlin + Jetpack Compose)

Topic ya poori script se cinematic **1080p MP4** video (`9:16` Shorts/Reels ya `16:9` YouTube, **30s se 20 minute** tak) seedha Android phone par banane aur Gallery me save karne wali app.

## APK Kaise Download Karein (GitHub Actions — Free)

1. Is repo ko apne GitHub account par push karein (`main` ya `master` branch par).
2. GitHub repo me **Actions** tab kholein.
3. **"Build Android Debug APK"** workflow automatically run hoga (ya manually **Run workflow** dabayein).
4. Build complete hone ke baad neeche **Artifacts** section se **`TopicVideoStudio-debug-apk`** ZIP download karein.
5. ZIP extract karke `app-debug.apk` apne Android phone par install karein.

## App Features

- **3 Tabs:** `Script`, `Preview`, `Settings`.
- **Aspect Ratios & Length:** `9:16` (`1080×1920`) aur `16:9` (`1920×1080`), **30 second se 20 minute** tak (built-in **30s test script** shamil hai).
- **One-tap Script-to-Video Assistant:** Topic ya pasted script se scenes banata hai, public media dhoondhta hai, on-device voiceover tayyar karta hai aur MP4 render karta hai.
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
- Topic se AI script banane ke liye Gemini API key Settings me save karein. Key/quota na ho to app editable offline draft banati hai; publish se pehle facts verify karein.
- Pollinations image fallback optional hai aur default se off rehta hai; stock/public-media results ko pehle priority milti hai.

## Local Build (Android Studio)

Agar aap apne PC par build karna chahte hain:
1. Android Studio me `android-video-studio` folder open karein.
2. Gradle sync complete hone dein (JDK 17, Android SDK 35).
3. `Build → Build Bundle(s) / APK(s) → Build APK(s)` chalayein.
