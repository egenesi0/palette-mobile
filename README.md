# palette-mobile

iOS and Android apps for [Palette](https://github.com/egenesi0/colorPaletteGenerator), the colour palette generator, built with Capacitor.
The generator itself lives in the `web/` submodule and is never edited from here.

> **Status: all eight phases of [`docs/PLAN.md`](docs/PLAN.md) are done; not released yet.**
> Android is tested on the emulator. iOS builds in CI but has not run on a device yet
> (see [`docs/IOS-TODO.md`](docs/IOS-TODO.md) and [`docs/IOS-XTOOL.md`](docs/IOS-XTOOL.md)).
> The repo follows the same shape as
> [color-game-mobile](https://github.com/egenesi0/color-game-mobile)
> and [sudoku-mobile](https://github.com/egenesi0/sudoku-mobile).

## Setup

```bash
git clone --recurse-submodules <this repo>
npm ci
```

## Commands

| Command | What it does |
|---|---|
| `npm run build` | copies the generator from `web/` into `www/` and injects `native/` |
| `npm run sync` | build + `cap sync` (copies into the native projects) |
| `npm run android` | sync + open Android Studio |
| `npm run ios` | sync + open Xcode (macOS only) |
| `npm run ios:xtool` | build and install on a USB iPhone from Linux with xtool (`docs/IOS-XTOOL.md`); `ios:xtool:prep` only prepares the files |
| `WEB_DIR=../colorPaletteGenerator npm run sync` | build from a local, unpushed web checkout |
| `PREVIEW=ios npm run build` | app UI in a desktop browser with a fake Capacitor (`python3 -m http.server -d www`); run `npm run build` again before syncing |
| `npm test` | checks the in-app update rules (`scripts/test-update.mjs`) |
| `npm run assets` | regenerate all icons and splash screens (and the Android 12+ splash vector) from the mark drawn in `scripts/make-assets.mjs` |

Update the generator: `git submodule update --remote web && git add web && git commit`.


## Releasing Android

One-time setup (yours, never in the repo): create a **separate** upload key for this app,
e.g. `keytool -genkeypair -keystore ~/keys/palette-upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000`,
then add the repo secrets `ANDROID_KEYSTORE_BASE64` (`base64 -w0 ~/keys/palette-upload.jks`),
`ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_ALIAS` (`upload`). Play Console: enable Play App Signing.

1. Bump `versionCode` / `versionName` in `android/app/build.gradle`.
2. Commit, then `git tag v1.0 && git push origin main v1.0`.
3. The Release workflow signs with the upload key, checks that `versionName` matches the tag, and publishes `palette-v1.0` with the APK, the AAB and checksums. Upload the AAB to Play Console.

Local signed build: copy `android/keystore.properties.example` to `android/keystore.properties` (git-ignored), fill in the password, then `cd android && ./gradlew assembleRelease bundleRelease`.

## Android without Android Studio

```bash
cd android && ./gradlew assembleDebug    # needs ANDROID_HOME or android/local.properties
~/Android/Sdk/emulator/emulator -avd <avd> -gpu host   # -gpu host: default GPU mode crashes on Wayland
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Layout

- `web/` — the generator (submodule, public repo)
- `scripts/build-web.mjs` — the copy step (no bundler); ships `index.html`, `css/`, `js/`, `lang/`, `fonts/`, `icons/` only
- `scripts/preview-stub.js` — fake Capacitor for `PREVIEW` builds
- `scripts/make-assets.mjs` — draws the app icon (the "P": five round-ended strokes in teal, purple, orange and pink on white, a vector redraw of the approved design) into `assets/` (icon, adaptive layers, light/dark splash with the P alone) for `capacitor-assets`, and writes the Android 12+ splash icon `res/drawable(-night)/splash_mark.xml` and `res/values(-night)/splash_colors.xml` from the same strokes. The website keeps its own favicon
- `native/bridge.js` — storage (Preferences, `window.PaletteStorage`), clipboard, file export and share, haptics (`window.PaletteNative`), Android back button, status bar, splash
- `native/ui.js` — the app's interface around the generator (see `docs/mockups`): top bar (iOS glass capsules; Android top app bar + overflow menu), a chip row (base colour, the generator's own harmony select and stepper, photo, vision), colour bands (tap the hex to copy, tap the band to edit, hold to drag), bottom bar (iOS Save · Generate · Export; Android bottom app bar + Generate FAB), Edit colour sheet (hex, HSL sliders, shades, contrast), Saved page (the generator's own list, moved), Settings (iOS sheet, Android page) and pickers. It only calls `window.Palette` and the generator's own controls, so history, saving and the link behave as on the website
- `native/updates.js` — in-app updates on Android (Settings › About › Updates), ported from color-game-mobile: checks the latest palette-mobile release (on launch / resume, at most every 6 h, and when Settings opens) and offers its `palette-*.apk` if it is newer and GitHub published its SHA-256
- `android/app/src/main/java/com/egenesio/palette/ApkInstallerPlugin.java` — downloads the APK, checks the SHA-256 and hands it to the system installer (`REQUEST_INSTALL_PACKAGES`); Android keeps the install only if the signing key matches
- `native/strings.js` — the app-only strings in the generator's 6 languages (follows `<html lang>`; everything the website already says comes from its own lang files)
- `native/app.css` — app-only CSS, scoped to `html[data-platform="ios|android"]`: Slate's neutrals (`#1b1b1b` / `#f0eee8`), chalk as the one fixed accent (`#f0eee8` on dark, `#1b1b1b` on light; not a setting), system font for the interface, Syne for hex codes and titles; restyles the generator's bands and dialogs as native sheets
- `.github/workflows/` — `build.yml` (debug APK on every push, iOS Simulator build on `main` or by hand), `release.yml` (signed APK/AAB on a `v*` tag)
- `android/keystore.properties.example` — template for local release signing
- `docs/mockups/` — the Phase 5 design, iOS and Android; `node docs/mockups/src/make.mjs` renders them again (headless Chrome)
- `android/app/src/main/java/com/egenesio/palette/WindowBackgroundPlugin.java` — paints the window behind the system bars on WebView < 140
- `docs/IOS-TODO.md` — what's needed to build and test on iOS
- `docs/IOS-XTOOL.md` — testing on an iPhone from Linux with xtool (setup, build route, what to test, risks)
- `ios-xtool/` — SwiftPM wrapper that xtool builds (uses `ios/App/CapApp-SPM`, bundle ID `com.egenesio.palette.dev`); `scripts/xtool-prep.mjs` fills its git-ignored `Resources/`
- `android/`, `ios/` — generated native projects (committed), app id `com.egenesio.palette`

- `docs/` — plan, iOS notes, mockups
- `store/` — Google Play listing (`listing.md`, English and Italian), icon, feature graphic and phone / 7" / 10" screenshots (Italian ones in `store/it/`); `store/src/` rebuilds them from emulator captures

## App behaviour

- Saved values (last palette, saved palettes, prefs, theme, language) live in Preferences, mirrored to localStorage; existing localStorage is migrated on first launch. The theme is re-applied from Preferences on start, because WebView localStorage can lose its last write when the app is killed.
- Copy uses the system clipboard (`@capacitor/clipboard`).
- Export file and PNG: written to the app's cache directory and handed to the share sheet (`@capacitor/filesystem` + `@capacitor/share`), since `<a download>` does nothing in a WebView.
- Share: the share sheet with the colours and the `palette.egenesio.com/#…` link.
- Android back: closes the language menu → closes the open sheet (shades, export, image, help) → scrolls back to the top → exits.
- The logo scrolls to the top instead of reloading the app.
- Haptics: medium tap on Generate, light tap on lock, copy, undo/redo and unsave, selection tick while dragging, success on save. Settings › Haptics (`native:haptics`).
- Edit colour drives the swatch's own hidden colour input, so a whole edit is one undo step; Cancel (Android) puts the colour back and leaves no undo step. The base colour chip opens the same sheet for the base colour.
- Hold a band to drag it (forwarded to the generator's drag handle); hold a saved palette to show its delete button.
- Settings: Haptics, Shake to generate (`native:shake`, devicemotion; iOS asks for motion access when it is turned on), Copy colours as HEX/RGB/HSL (the generator's own setting), Appearance System/Light/Dark (System clears the saved `theme`), Language, links to the website and Ko-fi.
- Ko-fi pop-up: right after saving a palette, from the 3rd save, at least 5 saves since it last showed, then a 1 in 4 chance (color-game-mobile's rules, with saves instead of games); "Don't show this again" turns it off for good. Keys: `native:saves`, `native:kofiLast`, `native:kofiNever`.
- In-app updates (Android only; iOS updates will come from the App Store): `native:updateCheck` holds the last check. Settings › About › Updates shows the status, Install / Check now, and a dot on ⋮ while an update waits. Android asks once to allow installs from Palette, then confirms the install itself.
- Android back: closes a picker / menu / Edit colour / Saved / Settings first, then the generator's sheets, then exits.

## License

GPL-3.0, see [LICENSE](LICENSE). The web generator in `web/` keeps its own MIT license.

## Development

[Claude](https://claude.ai), Anthropic's AI assistant, is used to assist in the development of this project.
