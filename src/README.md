# Omar Parking — source

A small 3D parking game: third-person chase camera, 12 levels, 3 lives, countdown,
stars, saved progress, Arabic RTL UI. Built as one offline HTML file and wrapped in
a WebView APK.

Published files (same repo root, served by GitHub Pages from `main` / root):

- `index.html` — the game (this is the build output, renamed from `OmarParking.html`)
- `OmarParking.apk` — signed Android build carrying the same HTML in `assets/index.html`

Live at:

- https://omarabdelaziz2040-ops.github.io/omar-parking/
- https://omarabdelaziz2040-ops.github.io/omar-parking/OmarParking.apk

## Layout

```
src/
  shell.html          page shell: CSS, HUD, overlays; placeholders __FONT_CSS__ __THREE__ __GAME__
  part1_core.js       levels, save/progress, sound, geometry math
  part2_3d.js         three.js scene, car model, ground texture, static batching, camera
  part3a_state.js     game state object
  part3b_particles.js spark particles
  part3c_physics.js   driving model, collisions, park check
  part3d_ui.js        HUD, overlays, level select, input, boot, diagnostics
  part3e_loop.js      main loop, sparks, compass, debug URL hooks
  build3d.py          assembles the single-file HTML
  apk/
    build.sh          builds, aligns and signs OmarParking.apk
    AndroidManifest.xml
    MainActivity.java the WebView wrapper (package com.omar.parking)
    icons.zip         res/ tree: launcher icons, styles, strings, plus logo_1024.png
    assets/           created at build time; build.sh copies index.html in here
```

## Rebuild the HTML

```bash
python3 src/build3d.py --out OmarParking.html
```

- three.js r149 (UMD) is inlined from `src/vendor/three.min.js`. If that file is
  missing the build falls back to a CDN `<script>` and the page needs internet.
  Get it with:
  `curl -L https://unpkg.com/three@0.149.0/build/three.min.js -o src/vendor/three.min.js`
- Cairo woff2 files (`cairo-arabic.woff2`, `cairo-latin.woff2`) are inlined from
  `src/assets/` when present; otherwise the UI falls back to a system font.
- The build prints the output size. Expect roughly 750 KB with three.js inlined.

## Rebuild the APK

Needs JDK 11+ and Android SDK build-tools 33.0.2 with platform android-33.

```bash
ANDROID_SDK=/path/to/android-sdk JAVA_HOME=/path/to/jdk \
  src/apk/build.sh OmarParking.html
```

`build.sh` unpacks `icons.zip` into `res/` if `res/` is missing, copies the HTML to
`apk/assets/index.html`, compiles the resources and
`MainActivity.java`, adds `classes.dex`, zipaligns, signs with `apk/debug.keystore`
(created on first run, alias `androiddebugkey`, password `android`) and verifies the
result. Package `com.omar.parking`, minSdk 29, targetSdk 33, versionCode 1.

Keep the keystore: Android only accepts an update signed with the same key. If the
keystore is lost, the new APK will not install over the old one and the package has
to be uninstalled first.

## Signing key

`src/apk/omar-parking-debug.keystore` is the key the published APK is signed with.
Android only accepts an update signed with the same key, so keep this file: without
it a new APK will not install over the copy already on a phone, and the package has
to be uninstalled first.

- alias: `androiddebugkey`
- store password: `android`
- key password: `android`
- key algorithm: RSA 2048, validity 10000 days
- `build.sh` uses `apk/debug.keystore`; copy this file to that name before building,
  or set `KS` in the script.

It is a debug key with a public password, which is why it is committed here.

## Deploy

The site is GitHub Pages on `main`, root folder, so deploying means replacing two
files at the repo root:

1. Upload the new `OmarParking.html` as `index.html` (GitHub web upload or a commit).
2. Upload the new `OmarParking.apk` over the old one.
3. Pages rebuilds in about 30-60 seconds. Check the served page is the new build by
   fetching `./index.html` and looking for the `<!-- omar-parking v2 3d build -->`
   marker, and check the served APK byte size.

## Debug URL hooks

Harmless and query-gated, useful for screenshots and tests:

- `?level=N` start a level directly
- `?selftest=1` runs park/win, crash and timeout checks, prints JSON in `#diag`
- `?stats=1` builds all levels and reports draw calls and triangles per level
- `?diag=1` environment dump, `?cam=dbg` per-frame camera/car dump
- `?shot=midpark` poses the car mid-manoeuvre, `?shot=win` shows the win screen
- `?perf=1` frame-time sampling into `#diag`

## Notes

- Rendering: one directional light with a 1024 shadow map that follows the car,
  hemisphere plus ambient fill, no per-pixel effects, no reflections.
- Static scene (walls, pillars, every parked car) is merged into one mesh per
  material at level build time: 51-66 draw calls, under 9k triangles per level.
- Device pixel ratio is capped at 1.4 to keep fill rate sane on mid-range phones.
- Progress is saved in `localStorage` under `omarParking.v1`.
