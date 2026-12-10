# Hub Android follow-up: findings and debug-build verification

**Status:** Follow-up to the lead's Android exploration. Phone-first; Android TV later. Cloudflare is the selected Hub origin for this test. Distribution is a private sideload. Camel1.tv browser/ad-blocking remains research-only. No production deployment or Hub web-app source change was made.

This file is on a follow-up branch based on `research/android-hub-browser` at `ea96cab89ca363775fe57a60ddbec274133d89bf`. The source APK project itself is unchanged; this commit adds review/build findings only.

## Executive result

The existing Java prototype builds successfully as a debug APK. It is a **launcher that opens Hub in Brave Custom Tabs**, not a native implementation of the Hub web app. It does not embed Brave, include an ad blocker, add native playback, or provide native notifications. Its APK signature and zip alignment verify, but it has **not** been installed or tested on a physical Android phone or emulator.

## What the prototype does

- App ID `com.hub.experimental`, launcher label `Hub Research`, version `0.1-research` (version code 1), minimum SDK 26, compile/target SDK 35, Java 17.
- The Hub button opens `https://hub-cloudflare.hub-2d4.workers.dev/` in an explicitly selected Brave Custom Tab. Brave must be installed and its Custom Tabs service available; the app does not silently fall back to another browser.
- The Camel button is separate and confirmation-gated. It opens the third-party site in Brave; it does not inspect or filter requests. The warning states that ads/popups may remain.
- There is no app-owned WebView, embedded Brave engine, `adblock-rust`, TWA, native media session/player, native push integration, login/session transfer, or browser-data migration.

Android Custom Tabs run in the chosen browser and use browser-owned state. Brave settings/Shields remain under user/browser control. This is not an app-owned browser and does not attest that any specific request was blocked. Reference: [Android Custom Tabs](https://developer.android.com/develop/ui/views/layout/webapps/overview-of-android-custom-tabs).

## Local build and APK verification

Build command, from `android-exploration/`:

```sh
./gradlew --no-daemon assembleDebug
```

Environment used: JDK 17, Gradle wrapper 8.7, Android SDK 35. Result: `BUILD SUCCESSFUL`. `lintDebug` also completed with **0 errors and 4 warnings**:

1. `androidx.browser:browser:1.8.0` is behind the newer stable version detected by lint (`1.10.0`).
2. `android:allowBackup` is deprecated on Android 12+; the prototype currently sets it to `false`.
3. The launcher bitmap sits in a densityless `drawable` directory.
4. The launcher artwork fills its square bounds; an adaptive icon/shape review is needed for a polished launcher experience.

AGP additionally emitted a non-fatal warning that it understands SDK XML only through v3 while the installed SDK included v4 metadata. This did not stop the build, but Android Gradle Plugin and SDK tooling should be aligned before release.

The built APK was aligned (`zipalign -c -p 4`) and verified by `apksigner`: v2 signature valid. APK metadata: `com.hub.experimental`, `Hub Research`, version `0.1-research`, min API 26, target API 35. Its SHA-256 is:

```text
bf9591a450ca270bb3b29c2047afa0a47ce46b65c5d4632d280d50680fdbc005
```

The signer is a generated Android **debug** certificate (SHA-256 `e881779d95082ea832b121910fddbcd5c02c81d655c68ffe90de2227fe9c6a88`). It is not a production signing key and must not be used for Play distribution or production Digital Asset Links. The generated APK is in the shared workspace as `artifacts/Hub-Research-debug.apk`; it is intentionally **not committed** to this branch. `adb devices -l` found no connected device, so installation, Brave Custom Tab launch, navigation, rotation, playback, and Samsung launcher behavior remain unverified.

## Hub host, state, and TWA findings

The prototype's Hub URI is the Cloudflare Worker above, which the user confirmed for the private test. The repository README still labels `https://hub-chi-dusky.vercel.app` as the live production URL. Read-only checks returned HTTP 200 from both roots and from the Vercel `manifest.webmanifest` and `sw.js`; this is a host/configuration inconsistency to reconcile before a release. Do not silently redirect the APK or deploy anything based on this review.

`/.well-known/assetlinks.json` returned HTTP 404 on both the Cloudflare Worker and Vercel host. There is no verified TWA at either origin. A TWA would require Digital Asset Links on the chosen owned origin and the correct **release** signing-certificate fingerprint. The debug key is unsuitable. See the [TWA quick start](https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2).

The Worker, Vercel site, and Brave Custom Tab are different origin/browser contexts. Local profile state, cookies, and web-push subscriptions are origin-specific; this APK neither copies nor synchronizes them. Do not promise that a profile or logged-in session from a different browser or Hub origin will appear automatically.

## Hub feature coverage and the remaining native gap

The Hub source is a Next.js/React PWA. Its documented surfaces already include profile selection, Kids filtering, discovery/search, My List and history/Continue Watching, series/episode flows, captions, playback speed, chapters, intro skip, next-episode controls, Picture-in-Picture/fullscreen, Live TV/HLS, YouTube features, a service worker, and browser/PWA Web Push. Avoid rebuilding these in Android without identifying a measured gap. Existing browser/PWA features do not become native Android services just because this launcher opens the site.

Candidate phone-specific work for a later phase is reliable app/deep-link/back behavior; accessible and lifecycle-tested playback controls; native audio focus/media-session support if an app-owned player is justified; and offline playback only for content with verified download rights. These are recommendations, not implemented or tested features. Keep source selection, provider authorization, territory, DRM, and download rights distinct; an extractor or stream URL in another APK does not grant Hub rights to use it.

## Reezn comparison and sample provenance

The local baseline Reezn APK `artifacts/Reezn.apk` is version 2.0.20 / code 39, SHA-256 `0b4a21911bd7b6b4967915a47d1cb5906358e3098433216272d99b1a0dc2e64b`. It was inspected statically only; no runtime, rights, or security audit was performed.

The lead's `REEZN-STATIC-INVESTIGATION.md` refers to a different version 2.0.19 / code 38 sample with hash `0506056eadcfa9ef1887d9b77a18e3aacad3b712e09d7d3a624279def80fa9c7`; that binary is not present in this workspace. The public `reezn.org/download/` page labels its offering v2.0.20 but links to a filename marked v2.0.19. Keep these samples and provenance separate; do not combine static observations as though they were the same APK. Reezn's native-player/source-selection patterns are comparison points only, not code, endpoint, key, or stream licenses for Hub.

Netflix-like profile-specific discovery and Continue Watching concepts are also already represented in Hub's web UI. Use Netflix only as high-level UX guidance; do not copy its protected assets or proprietary UI.

## Camel, ads, and policy limits

A read-only request to `https://www.camel1.tv/` returned HTTP 200 with `Content-Security-Policy: frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`. This restricts normal third-party iframe embedding; it does not prevent top-level navigation and does not establish that a live player loads, that a stream is authorized, or that any ad is blocked. No device, live-match, or ad-filtering test was performed.

Keep Camel browser/ad-blocking as research-only for now. Do not claim complete ad removal. YouTube's policies prohibit blocking advertisements served by YouTube or its API services and prohibit modifying player functionality ([YouTube API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies)). Google Play's Device and Network Abuse policy lists blocking or interfering with ads displayed by another app as prohibited ([policy](https://support.google.com/googleplay/android-developer/answer/16559646?hl=en)). These rules are distinct from the user's browser-controlled Shields behavior in a Brave Custom Tab.

## Before calling this release-ready

1. Complete a physical-device test on the user's Samsung phone. Record model and Android version; check install, launcher icon, Brave availability, Custom Tab open/back/return, orientation, network error handling, Hub profile/session behavior, and playback. No device test has happened yet.
2. Keep the Cloudflare Worker for the private test. Before a release, reconcile the repo README's Vercel label and decide whether `workers.dev` is the final public origin or a Cloudflare custom domain.
3. Decide the production package ID, release key custody, update/signing path, icon, privacy disclosures, and current distribution requirements. Address lint/toolchain warnings and verify the current target-API rule if publishing in Play.
4. If moving to TWA, establish Digital Asset Links on the chosen owned origin using the release certificate; do not use the debug signature. No TWA or server deployment was created in this review.
5. Keep Camel out of any production release unless the user explicitly changes scope and a separate legal, technical, and policy review supports it.
