# SimpleMaths — 3D Kids Math Adventure (Android / Capacitor + Three.js)

A playful, offline-first Android math app for kids built with **React + TypeScript + Three.js + Capacitor**.

## Features
- **Progressive Adventure Mode**: Starts with **Addition (`+`)** only. Every **150 independent first-try correct answers** unlocks the next world (`+ → − → × → ÷`), mixing unlocked operations while scaling number difficulty across 4 tiers.
- **3D Visual Explanations (Three.js)**: Answering a question wrong immediately plays a colorful, kid-friendly 3D animation (rotating across **Glass Crystals**, **Glowing Jelly Cubes**, **Rainbow Candy Orbs**, **Starry Magic Gems**, and **Floating Pastel Orbs**).
  - Small numbers use individual numbered 3D objects (`1, 2, 3...`).
  - Large numbers (e.g., `100 + 24`) use value-labeled 3D objects showing the number right inside the object.
- **Spaced Review**: Missed questions return later for reinforcement; only first-try correct answers count toward the 150-answer unlock milestone.
- **Offline Audio & Voice**: Synthesized Web Audio chimes & counting pops + optional spoken equations via device TTS.
- **Sibling Profiles & Parent Dashboard**: Multi-profile support + a Parent Gate dashboard to inspect accuracy, adjust difficulty tiers, manually unlock operations, or reset progress.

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
