# Blackhole Timer (Android, iPhone and iPad)

The phone and tablet version of Blackhole Timer, built with [Capacitor](https://capacitorjs.com/).
It runs the same app as the Windows version (`../windows-app/src`): the eclipse countdown face,
flying stars and the black hole, several timers at once, reminders and the time's-up alarm.

On a phone the alarm and the reminders are also scheduled as **system notifications**. So they go
off even when the app is in the background, closed, or the phone is locked, using the sound you
picked. Timers are saved, so they're still there when you open the app again.

## Android: install the APK

1. Download `BlackholeTimer-android.apk`. Get it from the **BlackholeTimer-android** artifact of
   the latest "Build Blackhole Timer for Android" run on GitHub (Actions tab), or from a build.
2. Open it on the phone. Android asks you to allow installing apps from that source (the browser
   or Files app). Allow it, then tap **Install**.
3. On first launch, allow notifications so the alarm can ring when the app isn't open.

It's a debug build signed with a development key: fine for installing directly, but not for the
Play Store (that needs a release build with your own signing key).

## iPhone and iPad

The `ios/` project is ready, but Apple only lets apps onto an iPhone through Xcode on a Mac:

```bash
npm install
npm run ios:open      # copies the web app, then opens the project in Xcode
```

In Xcode, choose your iPhone at the top, then under **Signing & Capabilities** pick your Team
(your Apple ID). Press ▶ Run.
- **A free Apple ID** works, but the app stops opening after 7 days until you run it from Xcode again.
- **An Apple Developer account** ($99/year) lets you share it through TestFlight and keep it
  installed.

On iOS the notifications currently use the system's default sound.

## Build

```bash
npm install
npm run android:apk   # android/app/build/outputs/apk/debug/app-debug.apk
```

This needs Java 21 and the Android SDK (`ANDROID_HOME`). The GitHub workflow
`.github/workflows/android-app.yml` builds the APK whenever `mobile-app/` or the shared web app
changes, and attaches it to the run as a download.

- `npm run web`: copies `../windows-app/src` into `www/` (the app's web content).
- `npm run sounds`: renders each alert tone into the WAV files the notifications play
  (`android/app/src/main/res/raw/`).
- `npm run icons`: redraws the app icons and splash screens from
  `../windows-app/scripts/icon.html` (needs Playwright with Chromium, and Python with Pillow).

Phone-only behaviour lives in `../windows-app/src/native.js` (it does nothing on the desktop),
plus the parts of `app.js` that check `alerts` and `mobile`. You can preview the phone layout in
a desktop browser by opening `www/index.html?mobile`.
