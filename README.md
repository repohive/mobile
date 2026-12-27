<div align="center">
  <picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg" />
  <img alt="RepoHive — Autonomous multi-bot GitHub repository maintenance" src="assets/banner-light.svg" width="560" />
</picture>
  <h1>RepoHive Mobile</h1>
  <p><strong>Expo + React Native mobile shell for the RepoHive control plane.</strong></p>
  <p>
    <a href="https://github.com/repohive/mobile/actions"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/repohive/mobile/ci.yml?branch=main&style=flat-square&label=CI&labelColor=181816" /></a>
    <a href="https://github.com/repohive/mobile/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-181816?style=flat-square&labelColor=181816" /></a>
    <a href="https://github.com/apps/repohive"><img alt="RepoHive GitHub App" src="https://img.shields.io/badge/GitHub%20App-RepoHive-181816?style=flat-square&logo=github&logoColor=F7F5F0" /></a>
  </p>
  <p>
    <a href="https://repohive.stashdev.com/?redirect=false">Website</a> &nbsp;•&nbsp;
    <a href="https://platform.repohive.stashdev.com">Platform</a> &nbsp;•&nbsp;
    <a href="https://docs.repohive.stashdev.com">Docs</a> &nbsp;•&nbsp;
    <a href="https://github.com/apps/repohive">GitHub App</a>
  </p>
</div>

---

`repohive/mobile` wraps [platform.repohive.stashdev.com](https://platform.repohive.stashdev.com) in a native iOS and Android shell. It gives you a zero-flash launch, persistent sign-in, native back navigation, pull-to-refresh, deep links, and a typed bridge from the web app to native features.

## Features

- **Zero-white-flash launch.** The native splash (`expo-splash-screen`), the React loading overlay, and the WebView background all use the warm alabaster `#F7F5F0` and the honeycomb BrandMark. The animated overlay stays up until the first page paints or the web app sends `READY`, fades out smoothly, and always clears after a 12-second safety timeout.
- **Persistent auth.** `sharedCookiesEnabled`, `thirdPartyCookiesEnabled`, `domStorageEnabled`, and `cacheEnabled` keep the control-plane session cookie and local storage across launches.
- **Native navigation.** Android pull-to-refresh, iOS bounce, swipe back/forward gestures, and the Android hardware Back button (which goes back in WebView history when possible).
- **Mobile identity.** Appends `RepoHiveMobile/1.0` to the User-Agent and injects JS/CSS that sets `document.documentElement.dataset.repohiveMobile = "1"`, enforces a mobile viewport, and prevents horizontal overflow.
- **Offline / error screen.** A branded screen with **Try again** and **Open in browser** appears on network errors and 5xx responses from the control plane.
- **Deep linking.** `repohive://` links and `https://platform.repohive.stashdev.com/...` Universal/App Links are resolved to safe canonical control-plane URLs on cold start and while the app is running. Foreign hosts are rejected.
- **Smart external routing.** Control-plane pages and GitHub sign-in / OAuth / App-install flows stay in the WebView so callbacks return to the same session. Other links (`github.com/...` repos and PRs, docs, marketing site) open in the in-app browser, and `mailto:`/`tel:` go to the OS.
- **Typed JS ↔ native bridge.** Schema-validated `postMessage` handling for `READY`, `HAPTIC`, `SHARE`, `OPEN_EXTERNAL`, and `PUSH_REGISTER_REQUEST`.

## Architecture

```
App.tsx                         SafeAreaProvider, alabaster shell, StatusBar, overlay lifecycle
└── src/
    ├── components/
    │   ├── PlatformWebView.tsx WebView wrapper: cookies, refresh, back button, routing, bridge
    │   ├── LoadingOverlay.tsx  Animated branded loader with fade-out
    │   ├── OfflineScreen.tsx   Offline / load-error screen with retry + browser fallback
    │   └── BrandMark.tsx       Honeycomb mark rendered with react-native-svg
    ├── useDeepLinks.ts         Cold-start + warm-start deep-link wiring
    ├── linking.ts              Deep-link resolution + navigation classification (pure)
    ├── bridge.ts               Bridge message schema + validation (pure)
    ├── bridgeHandlers.ts       Native handlers (haptics, share, browser, push)
    ├── notifications.ts        Expo push-notification registration hook
    ├── injected.ts             Injected JS/CSS (mobile marker, viewport, READY)
    ├── config.ts               Origins, scheme, UA suffix
    └── theme.ts                RepoHive palette
assets/                         Generated icons (scripts/generate-assets.py)
docs/                           Universal Links / App Links verification templates
```

### Brand

| Token | Value | Use |
| :--- | :--- | :--- |
| Paper (alabaster) | `#F7F5F0` | Splash, shell, overlay, offline screen |
| Obsidian | `#181816` | BrandMark tile, app icon background |
| Ink | `#141413` | Wordmark and headings |
| Accent | `#C23E1B` | BrandMark centre hexagon, buttons, spinner |

The BrandMark geometry is the same as `src/components/BrandMark.tsx` in `repohive/site` and `repohive/platform`. Regenerate the PNGs with `npm run assets` (needs Python 3 + Pillow).

## Deep-link routes

| Incoming link | Loaded URL |
| :--- | :--- |
| `repohive://` | `https://platform.repohive.stashdev.com/` |
| `repohive://dashboard` | `https://platform.repohive.stashdev.com/dashboard` |
| `repohive://runs` | `https://platform.repohive.stashdev.com/dashboard/runs` |
| `repohive://runs/123` | `https://platform.repohive.stashdev.com/dashboard/runs/123` |
| `repohive://approvals` | `https://platform.repohive.stashdev.com/dashboard/approvals` |
| `repohive://repos` | `https://platform.repohive.stashdev.com/dashboard/repos` |
| `repohive://rollbacks`, `logs`, `plans`, `billing`, `settings`, `setup` | `https://platform.repohive.stashdev.com/dashboard/<section>` |
| `repohive://login` / `repohive://signup` | `https://platform.repohive.stashdev.com/login` / `/signup` |
| `repohive://dashboard/runs/123?tab=logs` | `https://platform.repohive.stashdev.com/dashboard/runs/123?tab=logs` |
| `https://platform.repohive.stashdev.com/<path>?<query>` | Same path and query on the control plane |

Query strings and fragments are kept. Links to any other host, plaintext `http://`, userinfo (`user@host`), non-default ports, and path traversal (including `%2e%2e`) are rejected. Unrecognised links at launch open the control-plane home page.

Try it in development:

```bash
npx uri-scheme open "repohive://runs/123" --android
xcrun simctl openurl booted "repohive://approvals"
```

## JS ↔ native bridge

The web app talks to the shell with `window.ReactNativeWebView.postMessage(JSON.stringify(message))`:

| Message | Payload | Native effect |
| :--- | :--- | :--- |
| `READY` | none | Dismisses the loading overlay early (first paint) |
| `HAPTIC` | `style?`: `light` \| `medium` \| `heavy` \| `success` \| `warning` \| `error` \| `selection` | `expo-haptics` feedback |
| `SHARE` | `title?`, `message?`, `url?` (http/https) | Native share sheet |
| `OPEN_EXTERNAL` | `url` (http/https) | Opens in the in-app browser |
| `PUSH_REGISTER_REQUEST` | none | Asks for notification permission and gets an Expo push token, then sends it back as a `repohive:push-token` `CustomEvent` |

Malformed, oversized, or unknown messages are dropped. Push registration is ready for approvals, failed-run, and kill-switch alerts. Production push delivery needs an EAS `projectId` (`extra.eas.projectId`) and, on Android, FCM credentials.

```js
// Example: tell the shell the page has painted, then give success feedback.
window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "READY" }));
window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "HAPTIC", style: "success" }));
```

## Local development

```bash
npm ci
npx expo start          # scan the QR code with Expo Go, or press i / a
npm run typecheck       # tsc --noEmit
npm run lint            # eslint
npm test                # jest unit tests for linking + bridge
npx expo config --type public
```

The WebView shell runs in Expo Go. Push notifications and verified App Links behave fully only in a development or production build.

## EAS builds

```bash
npm install -g eas-cli
eas login
eas init                # links the project and writes extra.eas.projectId
eas build --profile development --platform android
eas build --profile preview --platform android      # internal APK
eas build --profile preview --platform ios          # simulator build
eas build --profile production --platform all
```

| Profile | Distribution | Android | iOS |
| :--- | :--- | :--- | :--- |
| `development` | internal, dev client | APK | simulator |
| `preview` | internal | APK | simulator |
| `production` | store | App Bundle | App Store build |

## Universal Links (iOS) and App Links (Android)

The app already declares:

- iOS: `associatedDomains: ["applinks:platform.repohive.stashdev.com"]`
- Android: an `intentFilters` entry with `autoVerify: true` for `https://platform.repohive.stashdev.com` with `pathPrefix: "/"`

The control-plane host must serve the matching verification files over HTTPS, with no redirects and `Content-Type: application/json`:

1. **iOS:** `https://platform.repohive.stashdev.com/.well-known/apple-app-site-association`. Start from [`docs/apple-app-site-association.example.json`](docs/apple-app-site-association.example.json) and replace `TEAMID` with your Apple Developer Team ID. The App ID must have the *Associated Domains* capability enabled.
2. **Android:** `https://platform.repohive.stashdev.com/.well-known/assetlinks.json`. Start from [`docs/assetlinks.example.json`](docs/assetlinks.example.json) and fill in the SHA-256 fingerprints of the Play App Signing key (`eas credentials -p android` or Play Console → App integrity).
3. Verify:
   ```bash
   curl -i https://platform.repohive.stashdev.com/.well-known/apple-app-site-association
   curl -i https://platform.repohive.stashdev.com/.well-known/assetlinks.json
   adb shell pm verify-app-links --re-verify com.repohive.app
   adb shell pm get-app-links com.repohive.app
   ```

Until those files are hosted, `repohive://` links still work, and https links open in the browser.

## CI

`.github/workflows/ci.yml` runs on pushes and pull requests to `main`: `npm ci`, typecheck, lint, unit tests, `expo config` validation, and a check that the brand PNGs exist at the expected sizes.


## Where Mobile fits

Mobile is a native shell around the RepoHive console, hosted or self-hosted through the same platform origin configured in `src/config.ts`. It uses `@repohive/tokens@0.1.1` from the shared libraries in [`repohive/libs`](https://github.com/repohive/libs). Bot setup, slash commands, plans, and billing are handled by the console and [`repohive/core`](https://github.com/repohive/core).

## Prerequisites

Node.js 22, npm, and Expo Go or a development build on iOS or Android. EAS builds use the profiles in `eas.json`.

## Related repositories

[`repohive/platform`](https://github.com/repohive/platform) · [`repohive/core`](https://github.com/repohive/core) · [`repohive/docs`](https://github.com/repohive/docs) · [organization profile](https://github.com/repohive)

## License

[MIT](LICENSE) © 2026 RepoHive
