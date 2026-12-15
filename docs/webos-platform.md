# LG webOS TV Platform Notes

Status: **work in progress, not yet run on a TV.** This branch targets LG's 2018 and 2019 TVs (webOS TV 4.x, Chromium 53) until the owner's TV model and webOS version are confirmed. Newer webOS versions have newer engines, so a build that runs on webOS 4 is the safe floor.

## Target engines

| webOS TV | Platform year | Web engine |
| --- | --- | --- |
| 4.x | 2018 to 2019 | Chromium 53 |
| 5.x | 2020 | Chromium 68 |
| 6.x | 2021 | Chromium 79 |
| 22 / 23 / 24 | 2022 / 2023 / 2024 | Chromium 87 / 94 / 108 |

LG's year is the platform release year, not the TV model year. Check the real version on the TV under Settings, General, TV Information. Validate on hardware, not on model year.

## Build and install

```sh
npm ci
npm run build:webos          # stages dist/webos (Chromium 53 bundle, appinfo.json, icons)
npm install -g @webos-tools/cli   # LG tests this CLI on Node 14 and 16
npm run package:webos        # dist/dev.sauger.tv_<version>_all.ipk
```

Sideload with Developer Mode: install LG's Developer Mode app on the TV, sign in with an LG developer account, enable Dev Mode, then:

```sh
ares-setup-device            # register the TV (passphrase shown in the Developer Mode app)
ares-install -d <device> dist/dev.sauger.tv_<version>_all.ipk
ares-launch -d <device> dev.sauger.tv
ares-inspect -d <device> --open dev.sauger.tv
```

The Developer Mode session lasts 50 hours and must be extended in the app.

## What is different from the Tizen build

- **Entry and platform.** `src/main.webos.ts` loads the Tizen shims, then `src/compat/webos4.ts` (Chromium 53 additions), then `src/main.ts`. `scripts/build-webos.mjs` swaps `src/platform.ts` for `src/platform.webos.ts`.
- **Back key.** `appinfo.json` sets `disableBackHistoryAPI`, so the Magic Remote Back button arrives as key code 461 (mapped in `src/ui/keys.ts`). Without it, webOS turns Back into `history.back()`. LG forum reports a Back-key failure on one 2022 model in this mode; recheck when newer TVs are tested.
- **Exit.** `window.close()`, LG's documented way to leave a web app.
- **Device identity.** The device name comes from `webOSSystem.deviceInfo.modelName` and falls back to "LG TV". These fields are read defensively and are unverified on hardware.
- **Packaging.** No signing is needed to sideload. `appinfo.json` declares `requiredACG: []`; LG documents the field as unsupported up to webOS 25 and required for submission from webOS 27, so confirm webOS 4 accepts it when first installing.

## Known gaps

1. **No playback.** `platform.webos.ts` passes `player: undefined`. The Tizen player is built on Samsung AVPlay; webOS needs an HTML5 `<video>` backend behind `PlayerPlatform`, plus a codec and subtitle matrix per webOS version.
2. **CSS Chromium 53 lacks.** The build reports these counts in `main.css`: CSS grid (Chromium 57), `:focus-within` (60), `scroll-behavior` (61), `display: contents` (65), `backdrop-filter` (76). `scripts/lower-css.ts` only lowers the Chromium 63 gaps, so layouts that use grid will break on webOS 4 until a lowering step or a fallback exists.
3. **BigInt.** `src/ui/watchPartySeats.ts` uses BigInt literals, which esbuild warns about for Chromium 53 (and already for 63). Check that the code path is guarded or replace it.
4. **Credentials do not persist.** webOS has no KeyManager, so `src/session/secretStore.ts` keeps credentials in memory for each run and the user signs in at every launch. Decide on a webOS storage approach before release.
5. **Server platform value.** The client sends `device_platform: "webos"`. Confirm Silo accepts it, and that settings manifests that list platforms (`src/contracts/v2/settings.ts` checks for `tizen`) include it.
6. **Polyfills are untested.** `src/compat/webos4.ts` covers Object.entries and values, padStart and padEnd, Promise.finally and the DOM append family. Run the app on a real webOS 4 TV to find what else is missing.
7. **Tests.** The Playwright UI tests exercise the Tizen build only.

## Sources

- LG, [Web API and Web Engine](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine)
- LG, [appinfo.json reference](https://webostv.developer.lge.com/develop/references/appinfo-json)
- LG, [Back Button guide](https://webostv.developer.lge.com/develop/guides/back-button)
- LG, [ACG guide](https://webostv.developer.lge.com/develop/guides/acg-guide)
- LG, [App Self Checklist](https://webostv.developer.lge.com/distribute/app-self-checklist)
- webosbrew, [Web engine guide](https://www.webosbrew.org/develop/guides/web-app/web-engine)
