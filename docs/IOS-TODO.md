# iOS: what's needed to continue

Everything for iOS is already in the repo (`ios/` project, plugins, `native/bridge.js`),
but it has **never been run**: iOS builds need macOS + Xcode, and this project is
developed on Linux. The CI Simulator build (Phase 6, `macos-latest`) proves it compiles;
running it needs a Mac, or xtool on an iPhone (see [`IOS-XTOOL.md`](IOS-XTOOL.md)).

## What I need from you

| Need | For | Required now? |
|---|---|---|
| A Mac (or the `macos-latest` GitHub runner, Phase 6) with **Xcode 26+** | building, iOS Simulator testing | Yes, to check Phase 3 on iOS |
| Free Apple ID signed into Xcode | running on your own iPhone (7-day builds) | Optional |
| **Apple Developer Program** membership ($99/yr) | TestFlight, App Store, 1-year signing | Only before release |
| App Store Connect app record for `com.egenesio.palette` | TestFlight / release | Only before release |

The Simulator does **not** need a paid account.

## Steps on the Mac

```bash
git clone --recurse-submodules https://github.com/egenesi0/palette-mobile.git && cd palette-mobile
npm ci
npm run ios          # build web → cap sync → opens Xcode
```

In Xcode: pick an iPhone simulator → Run. (Capacitor 8 uses Swift Package
Manager, so no CocoaPods step.)

## Phase 3 checks still to do on iOS

- [ ] App launches, splash hides once the swatches appear.
- [ ] Status bar icons are dark in light theme, light in dark theme, and flip when toggling.
- [ ] Notch / Dynamic Island: the nav sits below it; the home indicator doesn't cover
      the footer or the toast (`env(safe-area-inset-*)` in the generator's CSS).
- [ ] No text selection / callout on long-press (except the export code), no rubber-band bounce.
- [ ] Tap a hex → it's on the clipboard (paste in Notes).
- [ ] Export › Download file and Download PNG → share sheet with the file; Save to Files works.
- [ ] Share → share sheet with the colours and the `palette.egenesio.com` link.
- [ ] Force-quit (swipe up in app switcher) → reopen: palette, locks, saved palettes, theme
      and language kept.
- [ ] Image › choose a photo from the library: the palette is extracted.
- [ ] Haptics need a real iPhone (the Simulator has none).

## Known iOS-specific risks to watch

- `overscroll-behavior: none` stops bounce on iOS 16+. If bounce still appears,
  add `WKWebView.scrollView.bounces = false` in a small view controller tweak.
- Status bar style: Capacitor needs `UIViewControllerBasedStatusBarAppearance = YES`
  (the default in the generated `Info.plist`).
- The image sheet's file input offers "Take Photo" on iOS, which needs `NSCameraUsageDescription`
  in `Info.plist` (missing → crash when the picker opens). It and `NSPhotoLibraryUsageDescription`
  are already set; check the wording shows up in the permission prompt.
