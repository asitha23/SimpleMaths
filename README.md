# SimpleMaths — 3D Kids Math Adventure (Android / Capacitor + Three.js)

A playful, offline-first Android math app for kids built with **React + TypeScript + Three.js + Capacitor**.

## Features
- **Progressive Adventure Mode**: Starts with **Addition (`+`)** only. Every **150 independent first-try correct answers** unlocks the next world (`+ → − → × → ÷`), mixing unlocked operations while scaling number difficulty across 4 tiers.
- **3D Visual Explanations (Three.js)**: Answering a question wrong immediately plays a colorful, kid-friendly 3D animation (rotating across **Glass Crystals**, **Glowing Jelly Cubes**, **Rainbow Candy Orbs**, **Starry Magic Gems**, and **Floating Pastel Orbs**).
  - Small numbers use individual numbered 3D objects (`1, 2, 3...`).
  - Large numbers (e.g., `100 + 24`) use value-labeled 3D objects showing the number right inside the object.
- **Spaced Review**: Missed questions return later for reinforcement; only first-try correct answers count toward the 150-answer unlock milestone.
- **Offline Audio & Voice**: Synthesized Web Audio chimes & counting pops + natural female spoken equations via a built-in native Android `TextToSpeech` Capacitor plugin (with Web Speech API fallback in browsers).
- **Kid-Friendly Screen Wake**: Automatically keeps the phone screen awake for up to 2 minutes of inactivity during play.
- **Sibling Profiles & Parent Dashboard**: Multi-profile support + a Parent Gate dashboard to inspect accuracy, adjust difficulty tiers, manually unlock operations, or reset progress.


### Core Architecture
- `src/engine/` — Math problem generator, progressive unlock logic (`+ → − → × → ÷`), spaced review, profile persistence (`profileStore.ts`), and audio/TTS engine (`audioEngine.ts`).
- `src/three/` — Lazy-loaded Three.js 3D visual explanation scene (`CrystalScene.tsx`) and pooled 3D gemstone/slate builders (`visualBuilder.ts`).
- `src/components/` — Quiz UI, memoized custom numpad, progress header, splash screen, profile switcher, unlock celebration, and Parent Gate dashboard.
- `scripts/` — Custom `esbuild` production (`build.mjs`) and dev (`dev.mjs`) scripts with ESM code-splitting for Three.js.
- `android/` — Capacitor Android project, launcher assets, native female TTS plugin (`NativeTtsPlugin.java`), Android 11+ TTS `<queries>` manifest entry, and 2-minute keep-screen-on lifecycle hooks (`MainActivity.java`).

---

## Patch Versions

### `0.1.3` (2026-11-30)
- **Keep screen awake during play** (`6bb4eec`): Added a 2-minute inactivity timeout using `FLAG_KEEP_SCREEN_ON` in `MainActivity.java` (reset on every user interaction and cleared on pause) so the screen stays on while kids solve problems without draining battery.
- **Mobile performance optimizations** (`406f04e`): Code-split Three.js from the main bundle (~81% smaller startup JS), pooled reusable 3D geometries/textures, reduced label textures to `256×256`, cached procedural slate canvases, capped phone WebGL pixel ratio at `1.5`, paused rendering when backgrounded, and memoized `CrystalScene`/`Numpad`.

### `0.1.2` (2026-11-30)
- **Native Android TTS** (`b5c79b2`): Added a custom Capacitor `NativeTtsPlugin`, updated `AndroidManifest.xml` for TTS engine discovery, and connected `audioEngine.ts` for reliable spoken equations on Android phones.

### `0.1.1` (2026-11-30)
- **3D graphics & gem polish** (`8a6952b`): Optimized oval ruby gem geometry, refined transparency, improved slate textures, and made 3D numbers bolder and easier to read.
- **Visual & branding upgrades** (`73c65ed`): Added an animated `SplashScreen`, updated app & Android launcher icons, enhanced CSS styling, and expanded audio feedback.

### `0.1.0` (2026-11-30)
- **Initial release** (`8b5ea05`): Launched the SimpleMaths 3D kids math app with progressive Adventure Mode (150 first-try answers per operation unlock), Three.js 3D mistake explanations, spaced review, Web Audio effects, sibling profiles, Parent Dashboard, and Capacitor Android packaging.


## Build & Run

### 1. Install Dependencies & Run Web Preview
```bash
npm install
npm run dev
```

### 2. Build Production Bundle
```bash
npm run build
```

### 3. Add & Build Android App (Capacitor)
```bash
npx cap add android
npx cap sync android
npx cap open android
```
Then build or run the APK directly from Android Studio (or with `cd android && ./gradlew assembleDebug`).
