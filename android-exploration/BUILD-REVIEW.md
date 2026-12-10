# Hub Android follow-up: findings and build verification

**Updated:** 2026-10-27

**Scope:** Phone-first Android work plus a separate, preliminary Android TV/Google TV launcher APK for private sideload testing. The Cloudflare Hub URL remains `https://hub-cloudflare.hub-2d4.workers.dev/`. Camel1.tv browser/ad-blocking remains research-only. No production deployment or Hub web-app source edit was made.

## Branch and provenance status

The earlier findings branch was pushed as `research/android-hub-browser-findings` at `83edde3cf8d1a4a71446fda2e78580cf80f1dd0a` (based on `research/android-hub-browser` at `ea96cab89ca363775fe57a60ddbec274133d89bf`). This workspace initially lacked the original `.git` history. For this continuation, GitHub authentication was completed, the remote branch was fetched, and the local branch was restored to that existing remote commit before applying the TV follow-up. This report describes the current source and build; the remote branch history is the source of truth for its commit state.

## Executive result

Both Gradle modules now build successfully: the existing phone research app and a new, separate `app-tv` module. Both debug APKs pass APK alignment and signature verification, and both lint tasks complete with zero errors. A separate TV APK is available at `artifacts/Hub-TV-Research-debug.apk`.

The TV APK is a **remote-operable launcher to the Hub website**, not a native TV browser or streaming client. Its D-pad-focusable button attempts AndroidX Custom Tabs, then falls back to an HTTPS `ACTION_VIEW` browser intent. It includes no embedded WebView, ad blocker, native player, or ad-filtering logic. The actual TV browser/provider may lack Android TV compatibility or reliable remote navigation.

No Android TV, emulator, or phone runtime test was performed. The user does not currently have a TV available. A successful build and static APK checks do not establish that a browser launches, the screen is comfortable at 10 feet, remote navigation works in the browser, or Hub playback behaves on a TV.

## Current phone research app

- Package `com.hub.experimental`, label `Hub Research`, version `0.1-research` / code 1, min SDK 26, target SDK 35, compile SDK 36, Java 17.
- Its Hub button explicitly opens the Cloudflare URL in Brave Custom Tabs. Camel is separate and confirmation-gated. The phone app requires Brave and does not silently switch browsers.
- It remains a launcher using browser-owned state; it does not embed Brave or own browser cookies, add ad blocking, provide native playback, or integrate native notifications.
- AndroidX Browser is now 1.10.0. The rebuilt phone APK is `artifacts/Hub-Research-phone-debug-latest.apk`. The earlier `artifacts/Hub-Research-debug.apk` is an older build and predates the latest project changes.

## Android TV gap review

The earlier phone-only project lacked a Leanback launcher entry, TV banner, touchscreen-not-required declaration, and explicit remote-focus handling. The TV module adds the following:

| TV requirement/gap | Current implementation | Verification limit |
|---|---|---|
| TV launcher discovery | Declares `android.software.leanback` as required and `CATEGORY_LEANBACK_LAUNCHER`; app-level TV banner supplied at 320×180 | Manifest statically inspected; launcher appearance not tested on a TV |
| Touch-free operation | Declares touchscreen and fake-touch optional; one large, focusable “Open Hub” control requests initial focus | D-pad behavior is implemented in the launcher only; no physical remote test |
| Hub navigation | Opens the confirmed Cloudflare URL through a Custom Tabs provider when available, otherwise an HTTPS browser intent; displays a recovery message if no handler exists | Provider selection, browser launch, back/return, and URL handling not runtime-tested |
| TV usability | High-contrast, large-type layout; no hard-coded screen-orientation lock | No 10-foot viewing, resizing, accessibility, or device layout test |
| TV playback and content controls | Uses the Hub web app in the external browser | Remote behavior, captions, playback, fullscreen/PiP, and browser/site compatibility depend on that browser and Hub; not verified |
| Browser/ad filtering | None in this APK | Brave TV availability and TV-specific Custom Tabs/D-pad support remain unverified; do not advertise this as an ad blocker |

The standard Android TV/Google TV target is provisional. Fire TV compatibility was not checked. TV quality guidance emphasizes Leanback discovery, banner art, touch-free remote navigation, and 10-foot usability ([TV app quality](https://developer.android.com/docs/quality-guidelines/tv-app-quality), [TV setup](https://developer.android.com/training/tv/get-started/create)).

## Build and APK verification

Build command, from `android-exploration/`:

```sh
./gradlew --no-daemon clean \
  :app:assembleDebug :app-tv:assembleDebug \
  :app:lintDebug :app-tv:lintDebug
```

Environment: JDK 17, Gradle wrapper 8.13, Android Gradle Plugin 8.13.2, Android SDK platform 36, and Build Tools 35.0.0. The wrapper is now executable. The build completed successfully. The SDK tooling emitted a non-fatal SDK XML v4 compatibility warning; `TvMainActivity` also produced a Java compiler note about a deprecated API. These did not block either APK.

| Artifact | Package / version | SDK min / target / compile | Size | SHA-256 |
|---|---|---|---:|---|
| `artifacts/Hub-TV-Research-debug.apk` | `com.hub.experimental.tv` / `0.1-tv-research` (1) | 26 / 35 / 36 | 2,592,115 bytes | `f151252457c574e96c1378b31359cd5d196c40dcdd3d875957da6024a4c86a3c` |
| `artifacts/Hub-Research-phone-debug-latest.apk` | `com.hub.experimental` / `0.1-research` (1) | 26 / 35 / 36 | 2,578,371 bytes | `55a250dd1d31d7fce5ece9d006dad66dc6b6035fce4c9466db9ab8cdb80e5e6a` |

Both APKs pass `zipalign -c -p 4` and `apksigner verify`; APK Signature Scheme v2 is valid. The current debug certificate SHA-256 is `92996f5a3ef738b90829e098d80b8cdf98b9a0d26104d8c4400b46287dd779c6`. It is a debug certificate, not a release key. The TV package is separate from the phone app. Because the newly built phone APK uses a different debug certificate from the older phone APK (`e881779d95082ea832b121910fddbcd5c02c81d655c68ffe90de2227fe9c6a88`), Android may require uninstalling the older phone app before sideloading this new phone build.

Lint: phone module **0 errors, 2 warnings** (target API 35 is below compile SDK 36; Gradle 8.14.9 is available while the wrapper is pinned to 8.13). TV module **0 errors, 2 warnings** (same target-API warning; missing additional drawable density variants for the TV resource set). Target 35 is intentionally retained pending runtime compatibility testing; these are research/debug APKs, not Play submissions. The TV banner is supplied at the documented 320×180 size. Revisit target/API and density warnings during device QA.

Static APK metadata confirms the TV package, min/target SDK, required Leanback feature, optional touchscreen, banner reference, and `LEANBACK_LAUNCHER` category. `adb devices -l` listed no connected device. No APK installation or runtime test took place.

## Hub host, state, and TWA findings

The prototype's Hub URI is the Cloudflare Worker above, which the user confirmed for the private test. The repository README still labels `https://hub-chi-dusky.vercel.app` as the live production URL. Earlier read-only checks returned HTTP 200 from both roots and from the Vercel `manifest.webmanifest` and `sw.js`; this is a host/configuration inconsistency to reconcile before a release. Do not silently redirect the APK or deploy anything based on this review.

`/.well-known/assetlinks.json` returned HTTP 404 on both the Cloudflare Worker and Vercel host. There is no verified TWA at either origin. A TWA would require Digital Asset Links on the chosen owned origin and the correct **release** signing-certificate fingerprint. The debug key is unsuitable. See the [TWA quick start](https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2).

The Worker, Vercel site, and Brave Custom Tab are different origin/browser contexts. Local profile state, cookies, and web-push subscriptions are origin-specific; these APKs neither copy nor synchronize them. Do not promise that a profile or logged-in session from a different browser or Hub origin will appear automatically.

## Hub feature coverage and the remaining native gap

The Hub source is a Next.js/React PWA. Its documented surfaces already include profile selection, Kids filtering, discovery/search, My List and history/Continue Watching, series/episode flows, captions, playback speed, chapters, intro skip, next-episode controls, Picture-in-Picture/fullscreen, Live TV/HLS, YouTube features, a service worker, and browser/PWA Web Push. Avoid rebuilding these in Android without identifying a measured gap. Existing browser/PWA features do not become native Android services just because a launcher opens the site.

Candidate phone-specific work for a later phase is reliable app/deep-link/back behavior; accessible and lifecycle-tested playback controls; native audio focus/media-session support if an app-owned player is justified; and offline playback only for content with verified download rights. These are recommendations, not implemented or tested features. Keep source selection, provider authorization, territory, DRM, and download rights distinct; an extractor or stream URL in another APK does not grant Hub rights to use it.

## Reezn comparison and sample provenance

The local baseline Reezn APK `artifacts/Reezn.apk` is version 2.0.20 / code 39, SHA-256 `0b4a21911bd7b6b4967915a47d1cb5906358e3098433216272d99b1a0dc2e64b`. It was inspected statically only; no runtime, rights, or security audit was performed.

The lead's `REEZN-STATIC-INVESTIGATION.md` refers to a different version 2.0.19 / code 38 sample with hash `0506056eadcfa9ef1887d9b77a18e3aacad3b712e09d7d3a624279def80fa9c7`; that binary is not present in this workspace. The public `reezn.org/download/` page labels its offering v2.0.20 but links to a filename marked v2.0.19. Keep these samples and provenance separate; do not combine static observations as though they were the same APK. Reezn's native-player/source-selection patterns are comparison points only, not code, endpoint, key, or stream licenses for Hub.

Netflix-like profile-specific discovery and Continue Watching concepts are also already represented in Hub's web UI. Use Netflix only as high-level UX guidance; do not copy its protected assets or proprietary UI.

## Camel, ads, and policy limits

A read-only request to `https://www.camel1.tv/` returned HTTP 200 with `Content-Security-Policy: frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`. This restricts normal third-party iframe embedding; it does not prevent top-level navigation and does not establish that a live player loads, that a stream is authorized, or that any ad is blocked. No device, live-match, or ad-filtering test was performed.

Keep Camel browser/ad-blocking as research-only for now. Do not claim complete ad removal. YouTube's policies prohibit blocking advertisements served by YouTube or its API services and prohibit modifying player functionality ([YouTube API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies)). Google Play's Device and Network Abuse policy lists blocking or interfering with ads displayed by another app as prohibited ([policy](https://support.google.com/googleplay/android-developer/answer/16559646?hl=en)). These rules are distinct from the user's browser-controlled Shields behavior in a Brave Custom Tab.

## Before calling this release-ready

1. Install the TV APK on a real Android TV/Google TV device and test D-pad focus, launch, browser selection, back/return, text visibility at 10 feet, site navigation, and playback. The user has no TV available, so this remains pending.
2. Test the phone APK on the user's Samsung phone. Record the exact model and Android version; check install, launcher icon, Brave availability, Custom Tab open/back/return, network errors, Hub profile/session behavior, and playback. Model/OS remain unknown.
3. Keep the Cloudflare Worker for the private test. Before a release, reconcile the repo README's Vercel label and decide whether `workers.dev` is the final public origin or a Cloudflare custom domain.
4. Restore authenticated Git access, fetch the existing `research/android-hub-browser-findings` branch, reconcile this workspace's uncommitted state, and only then claim or push the current TV changes on that branch.
5. Decide the production package ID, release key custody, update/signing path, privacy disclosures, and current distribution requirements. Address target-API and tooling warnings after testing; verify the current Play target-API rule if distribution changes.
6. If moving to TWA, establish Digital Asset Links on the chosen owned origin using the release certificate. No TWA or server deployment was created in this review.
7. Keep Camel out of any production release unless the user explicitly changes scope and a separate legal, technical, and policy review supports it.
