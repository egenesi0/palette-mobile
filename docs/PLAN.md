# Palette app: plan

Goal: ship Palette ([colorPaletteGenerator](https://github.com/egenesi0/colorPaletteGenerator))
as an iOS and Android app, the same way Color Game and Sudoku were shipped: a thin Capacitor
shell around the unchanged web project, plus a small `native/` layer for what only an app can do.

## 1. Rules (same as the other apps)

- **The web project stays the source of truth.** It is a git submodule in `web/`. Anything the
  app needs from it lands there first as a small, app-aware hook (Phase 2), never as a fork.
- **No bundler.** `scripts/build-web.mjs` copies files into `www/` and injects `native/*.js` and
  `native/app.css`. The web project has no build step and neither does the app.
- **Local only.** No accounts, no tracking, no network except the Android update check.
  Palettes, history and settings live on the device.
- **Design system:** `DESIGN.md` (egenesio.com) and the Slate app look used by the other apps:
  Syne + DM Mono, hairlines, one accent. Palette's accent is mandarin `#ff9466` (light `#c2410c`);
  the app offers Slate's ten accents in Settings like Color Game, mandarin by default.
- **App id** `com.egenesio.palette`, app name **Palette**.

## 2. What the web app already does (and what changes in the app)

| Web feature | In the app |
|---|---|
| Nine harmonies, lock and shuffle (<kbd>Space</kbd>) | Shake to shuffle (optional, Settings) and a big Generate button in the bottom bar. Haptic tick on shuffle, on lock/unlock |
| Edit swatch with the colour picker | The system `<input type="color">` is poor on Android WebView: a native-looking bottom sheet with an HSL / OKLCH picker (built in `native/`, or upstreamed to the web if it is better there too) |
| Drag to reorder, 2–10 colours | Long-press to drag, with haptics; check touch targets are ≥ 44px |
| Shades, contrast, colour names, colour-blind preview | Unchanged; colour-blind preview moves into a sheet on phones |
| Palette from an image | Pick from the photo library or **take a photo** (`@capacitor/camera`); still extracted locally |
| Export (CSS, SCSS, Tailwind, JSON, array, SVG) and PNG | Files go through `@capacitor/filesystem` + `@capacitor/share` (the `<a download>` trick does nothing in a WebView) |
| Copy as HEX / RGB / HSL | `@capacitor/clipboard`, with a toast and a light haptic |
| Undo / redo | Two buttons in the top bar; Android back does **not** undo |
| Saved palettes in `localStorage` | `@capacitor/preferences`, mirrored to localStorage; migrate on first launch |
| Share via URL | Share sheet with the palette as text + the web URL; optionally the PNG |
| Keyboard shortcuts | Kept for hardware keyboards / tablets, hidden from the UI on phones |
| Light/dark theme, 6 languages | Follow the system by default; Appearance › System clears the saved theme |

### App-only additions (first release)

- **Open shared palette links** (`egenesio.com/palette/#…` or the current domain) in the app via
  Android App Links / iOS Universal Links. Optional for 1.0; needs the `assetlinks.json` /
  `apple-app-site-association` files on the website.
- **Settings**: Appearance, Accent, Language, Haptics, Shake to shuffle, Default export format,
  Updates (Android), About.
- **Ko-fi pop-up** with the same rules as Color Game (after the Nth saved palette, rare, "Don't show
  this again").
- **In-app updates on Android** from GitHub releases (`palette-*.apk` + SHA-256), ported from
  color-game-mobile; `npm test` checks the rules.

### Not planned

- Accounts, cloud sync, palette community or browsing other people's palettes.
- Widgets, Apple Watch, iPad-specific layouts (tablets use the responsive web layout).

## 3. Phases

Same phases as color-game-mobile, so commits and docs line up.

1. **Scaffold** — `npm init`, Capacitor 8, `android/` + `ios/`, `web/` submodule,
   `scripts/build-web.mjs` (with `WEB_DIR`), `.gitignore`, README.
2. **App-aware web** (in the colorPaletteGenerator repo) — small hooks the app can use:
   a storage adapter (`window.PaletteStorage` falling back to localStorage), an export hook so
   downloads/clipboard/share can be swapped, events for shuffle / lock / save, and a way to hide
   desktop-only UI. Bump the submodule.
3. **Native integration** — `native/bridge.js`: Preferences, clipboard, share, filesystem export,
   camera/photos for image extraction, haptics, status bar, splash, Android back button
   (close sheet/dialog → close picker → exit), pause nothing (no timers here).
4. **Icons and splash** — `scripts/make-assets.mjs` draws the mark (Slate icon style: a row of
   swatches with one in the accent, halo) for `capacitor-assets`; Android 12 splash vector.
5. **Native look** — `native/ui.js` + `native/app.css`: top bar (undo/redo, saved), bottom bar
   (Generate, export, more), swatches as full-height columns on phones, bottom sheets for
   picker / shades / export, Settings (iOS sheet, Android page), safe areas, no selection/callout,
   no overscroll. Mockups in `docs/mockups/{ios,android}` first.
6. **CI and release signing** — `build.yml` (debug APK every push, iOS Simulator build on `main`),
   `release.yml` (signed APK/AAB on `v*`, checks `versionName` matches the tag). Separate upload key.
7. **iOS on a device** — `ios-xtool/` and `docs/IOS-XTOOL.md` copied from color-game-mobile;
   `docs/IOS-TODO.md` with the checklist.
8. **Store** — `store/listing.md` (EN + IT), feature graphic, phone and tablet screenshots,
   privacy: "no data collected".

## 4. Open questions

- Repo/app naming: `palette-mobile` / "Palette", or a more distinctive store name
  ("Palette" alone is crowded on both stores).
- Picker: keep the system colour input on iOS (it is good there) and use the custom sheet only on
  Android, or one custom picker everywhere?
- Should export to Figma / Procreate (`.swatches`) / Adobe `.ase` be added? `.ase` and
  `.swatches` are useful on phones, but they belong in the web project first.
- Deep links need hosting changes on the website; ship 1.0 without them?

## 5. Done for 1.0

- Every web feature works on a phone without a keyboard.
- Export, copy, share and image import work on Android and iOS (Simulator at least).
- Saved palettes survive force-quit and an app update.
- Signed AAB on Play internal testing; iOS builds in CI.
