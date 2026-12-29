# Sauger

[sauger.dev](https://sauger.dev) · [Download](https://github.com/sauger-dev/sauger/releases/latest) · [Install guide](docs/install.md) · [Report a problem](https://github.com/sauger-dev/sauger/issues)

Sauger is a free, open-source Samsung TV client for [Silo](https://siloserver.org), the self-hosted media server.
It is a fork of [Auger](https://github.com/Artic0din/Auger-Tizen) by Artic0din and contributors, and it follows the interface and behavior of [Silo's own TV apps](#credits).
Without Auger and Silo there would be no Sauger; see [Credits](#credits).

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Sauger, a Silo client for Samsung TV. An independent project, not affiliated with Silo Media L.L.C." />
</p>

Sauger is not made by, endorsed by, or affiliated with Silo Media L.L.C.

It is a Tizen web app (`.wgt`) for Samsung TVs running Tizen 5.0 or later.
Sauger has been tested on a Tizen 5.0 TV (a 2019 Q60R), and Auger was checked on a Tizen 9 TV.
Support for other versions older than 8.0 still needs testing on real TVs, so please [report what you find](docs/reporting-bugs.md).
The installed OS version, not the TV's model year, decides compatibility.
[FEATURES.md](FEATURES.md) lists what it does today and tracks parity with Silo's Apple TV app.

## Screenshots

These are captured from Sauger running against a demo library, so the titles and artwork are placeholders.

<p align="center">
  <img src="./assets/readme/screenshots/home.png" width="49%" alt="Sauger's Home screen with a hero title, Continue Watching and Recently Added rows." />
  <img src="./assets/readme/screenshots/movies.png" width="49%" alt="Sauger's Movies screen with a Library Picks row." />
</p>
<p align="center">
  <img src="./assets/readme/screenshots/settings-general.png" width="32%" alt="Sauger's General settings." />
  <img src="./assets/readme/screenshots/settings-playback.png" width="32%" alt="Sauger's Playback settings, with quality, bitrate and episode options." />
  <img src="./assets/readme/screenshots/settings-subtitles.png" width="32%" alt="Sauger's Subtitles settings, with a live preview of the subtitle style." />
</p>

## How it works

<p align="center">
  <img src="./assets/readme/how-it-works.svg" width="100%" alt="Sauger on a Samsung TV signs in to your Silo server, browses it over /api/v2, and plays the stream the server plans through Samsung's AVPlay." />
</p>

1. **Sign in.** Approve a device code from another device, or use a password, then pick a profile and enter its PIN if it has one.
2. **Browse.** Sauger reads your libraries through Silo's native `/api/v2`, and nothing else.
3. **Play.** The server plans Direct Play, Remux or an HLS Transcode from what the TV can decode, and Samsung's AVPlay plays it.

## Install

Sauger is not in Samsung's app store, so you install it yourself.
The short version, with the full steps in the [install guide](docs/install.md):

1. Put the TV in Developer Mode: open **Apps**, type `12345`, turn **Developer Mode** on, enter your computer's IP address and restart the TV.
2. Download `Sauger.wgt` from [GitHub Releases](https://github.com/sauger-dev/sauger/releases/latest).
3. Install it with [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) as a custom `.wgt`. It signs the app with a certificate made for your TV.

Sauger is not in the Apps2Samsung catalog yet. Until it is, use its custom `.wgt` option as above.
Once it is listed, you can pick Sauger from its app list instead.

Sauger installs as a new app, separate from Auger, so you sign in again.
If you use Tizen Studio instead, see [Sideloading a build](docs/releasing.md#sideloading-a-build).

## Build from source

You need:

- Node.js 26 or later
- Tizen Studio Web CLI and a Certificate Manager security profile, for packaging
- A running Silo server for sign-in, browsing and playback validation
- A Samsung TV in Developer Mode, or the Samsung TV simulator, for runtime checks

```sh
npm ci
npx playwright install chromium   # browser for the screen tests
npm run build
```

`scripts/build.mjs` stages `app/` into `dist/wgt/` and emits `js/main.js` and `js/main.css`.
The bundle's app version comes from `app/config.xml`, or from the checked-out `vX.Y.Z` release tag when `app/config.xml` holds its `0.0.1` placeholder.

Tizen 8.0 uses Chromium 108 ([Samsung web engine specifications](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html)).
TypeScript checks ES2022 and DOM code in strict mode; tests additionally load Node types.
esbuild emits a classic script targeting `chrome108`.
Neither step supplies missing browser APIs or CSS support.

### Test

`npm test` runs both strict type checks, the production build, native contract/session/player tests and Playwright screen/composition tests.
See [test/README.md](test/README.md) for the test boundaries, and [Samsung simulator evidence](docs/evidence/simulator-evidence.md) for the simulator recipe, signed-package identity checks and Apple TV comparisons.

### Sign, package, and release

Packaging signs `dist/Sauger.wgt` with a local Tizen Studio Certificate Manager security profile (`export TIZEN_SECURITY_PROFILE="YourProfileName" && ./scripts/build-wgt.sh`).
Keep certificates, profile XML, and passwords outside Git.
CI packages PR and `main` builds with the Tizen SDK public distributor certificate (`.github/workflows/tizen-build.yml`), and the Release workflow tags `vX.Y.Z` and publishes `Sauger.wgt` on GitHub Releases; see [Releasing](docs/releasing.md) for signing and sideloading details.

For repository layout, canonical domain terms, and documentation pointers, see [AGENTS.md](AGENTS.md) and [GLOSSARY.md](GLOSSARY.md).

## Contributing

Right now, the most helpful way to contribute is a clear, accurate issue.
Pull requests are welcome when accompanied by an issue; we close other pull requests without review.
See [CONTRIBUTING.md](CONTRIBUTING.md) for issue guidelines, validation steps, and pull request conventions, and [docs/reporting-bugs.md](docs/reporting-bugs.md) for where to find your TV model, Sauger version, and the player's **Stats** tab.

Problems with the server or its API belong in [silo-server](https://github.com/Silo-Server/silo-server/issues/new/choose), not here.

## Credits

Sauger is a small change on top of other people's much bigger work.

- **Auger.** Sauger is a fork of [Auger](https://github.com/Artic0din/Auger-Tizen) by Artic0din and the Auger contributors, who built the Tizen app that Sauger is forked from. Sauger adds Tizen 5.0 support and a new brand on that foundation. If you like Sauger, please [support Auger's author](https://buymeacoffee.com/plaintextlab) and star [Auger](https://github.com/Artic0din/Auger-Tizen).
- **Silo.** Sauger is a client for [Silo](https://siloserver.org), the media server made by Silo Media L.L.C. and the [Silo-Server](https://github.com/Silo-Server) community. Everything Sauger shows comes from a Silo server over its `/api/v2`, and the server does the hard work of planning and transcoding playback.
- **Silo's TV apps.** The interface follows Silo's [Skyline design guide](https://github.com/Silo-Server/silo-apple/blob/main/docs/skyline-design-guide.md).
  Behavior is ported from [silo-apple](https://github.com/Silo-Server/silo-apple) and compared with [silo-android](https://github.com/Silo-Server/silo-android), both shared under the AGPL.
  The signal blue, red and orange in Sauger's brand are Silo's published colors.
- **Apps2Samsung.** [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) is how most people install Sauger on a TV.
- **Fonts and libraries.** Space Grotesk and the other third-party code, fonts and marks are listed with their licenses in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Sauger is an independent project. It is not made by, endorsed by, or affiliated with Silo Media L.L.C. or Auger's authors.
See [NOTICE.md](NOTICE.md) for what was changed from Auger.

## License and trademarks

Sauger is licensed under `AGPL-3.0-or-later`; see [LICENSE](LICENSE).
An additional permission under AGPL section 7 allows combining it with platform SDKs; see [PLATFORM-EXCEPTION.md](PLATFORM-EXCEPTION.md).

Silo and the Silo logo are trademarks of Silo Media L.L.C.

The Sauger mark and wordmark are this project's own artwork.
[TRADEMARK.md](TRADEMARK.md) summarizes Sauger's trademark notice and links to Silo's canonical policy.

Samsung, Tizen, Apple TV, TMDB and other names belong to their owners.
Third-party code, fonts and marks retain their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
