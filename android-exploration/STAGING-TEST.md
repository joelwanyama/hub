# Android direct-launch staging test

The `app-staging` module is a separate experimental package `com.hub.staging`, with its own icon. It directly attempts a Trusted Web Activity using the installed stable Brave browser and `https://hub-android-staging.hub-2d4.workers.dev/`. Browser TWA support, fullscreen rendering, lifecycle and playback on the user's device remain unverified; when relationship verification fails the browser may display its usual toolbar. Brave is required. It does not silently switch to another browser.

The staging Cloudflare Worker is separate from live Hub. Its read-only service binding forwards public GET/HEAD requests to the existing live worker without cookies or auth headers; non-GET/HEAD and `/api/youtube/*`, `/api/updates/*` are blocked, response cookies are stripped. The stage is a **public test origin**, not a private secure environment: use a test-only profile and no sensitive information. Data saved here is separate from the live origin; YouTube sign-in and closed-app notifications are intentionally not tested. Other linkouts/third-party content remain third party. The live Cloudflare Hub and Vercel were not modified.

Staging's `/.well-known/assetlinks.json` names the staging package and staging certificate SHA-256 `89:F3:49:75:71:7E:BD:D9:8B:18:64:EA:65:7B:1E:72:1C:84:94:DD:36:2F:BC:7A:57:37:DA:98:54:09:5B:93`. The public Digital Asset Links API returned the matching statement; actual browser verification has not been tested. The signing key is isolated under `/home/user/.secrets` and is **test-only**; never use it for the final release. The staging package is separate from `com.hub.experimental` so no uninstall or signing-key migration is needed.

Checks: `:app-staging:assembleDebug` and `:app-staging:lintDebug` passed (lint warnings for dependency update and backup configuration); APK v2 signature and alignment verified. A headless mobile-sized browser loaded the staging site, created a test profile, and showed Movies without page errors. It is not an Android/Brave TWA test. Endpoint checks: staging home, manifest, service worker, films API and assetlinks HTTP 200; YouTube endpoint and POST rejected. No real Android device was available.

APK `/home/user/hub-android-research/Hub-Staging-test.apk`, SHA-256 `b4bc9ae0373f4aecce3e81f63739f5ed99c70d43df5dea77b2cb7c5aff78c269`. On phone: install alongside original Hub Research, open Hub Staging, inspect whether Hub opens directly and whether Brave's address bar appears; report errors and Back behavior. Do not sign in or enter private information on staging. This is not a finished app. Production TWA, real-origin state/notification integration, Camel access from Hub, update signing and release are separate tasks.

## Intro test update
Version 0.3-staging (version code 2) adds an original Hub-branded, short silent launch intro before the verified Brave TWA. Build and lint pass; it is signed with the same staging key as version 1, so it is intended to update that app. APK SHA-256 is recorded in the delivery message. The intro, upgrade and TWA behavior have not been tested on a real device. Existing stage limitations still apply. Camel remains a third-party navigation and is not made into an embedded Brave instance; its browser UI or handoff can still appear.

Version 0.4-staging (version code 3) replaces the basic launch screen with a dark, silent animated Hub mark, moving red light, wordmark and title. Sets dark window and Android 12+ system splash backgrounds to avoid the previous default grey; actual device startup/transition must still be checked. Respects Android's disabled animation setting. Build and lint pass; same test signing key, no runtime test or release claim.

## Focused intro work in progress

The Reezn-inspired Hub-specific silent black mark-to-wordmark intro uses a 2.4-second timeline, skips the wait when Android animations are disabled, and contains no soundtrack. A small JVM test checks timeline bounds, monotonic motion and reveal; it passed. `assembleDebug` and `lintDebug` passed after recovering the toolchain, using a newly generated **build-only** test key. This temporary signing certificate is not the registered staging certificate and the resulting APK is not an update for the user's existing install; do not distribute it or use it to claim verified TWA behavior. The original staging key remains unavailable. The launcher now defers opening the TWA while backgrounded and handles a disconnected browser on resume, but those lifecycle paths, visual quality and the transition have not been device-tested. No live deployment was changed.

## Home featured save action (research branch)

Featured Home items now offer a My List action alongside Play, using the existing profile-aware SaveButton; it follows the currently displayed hero item and wraps on small screens. This is not an offline-download feature. The adult Movies default remains unchanged. TypeScript check passed. A local mobile-sized Playwright test with mocked entertainment/discovery APIs checked Movies default, add/remove, switching hero, persistence through reload, presence in My List, and switching to Series. `browser-test/home-dynamic.js` also passed against the local app with mocked APIs. These are local browser tests, not tests of live sources, the TWA, or all profile-isolation scenarios. No production deployment.

## My List categories (research branch)

My List now displays direct category buttons for content actually saved, while retaining existing search and category filtering. The category resets to All if its final saved item is removed or the profile changes. Playback's Up next uses the visible filtered selection instead of all saved types. Missing thumbnails get a neutral placeholder. TypeScript and a mobile-sized local Playwright flow passed with mocked catalog APIs: film/series filtering, removal of the final item in a category, filtered queue, two-profile isolation and switching back. This does not validate live provider playback, downloads, TWA behavior or production deployment.

## Recently opened (research branch)

History now has direct category buttons for types present, retaining existing search/filter controls and the explicit warning that exact playback progress may not be recorded. Its filtered set is the Up next queue; switching profiles or removing the last item of a category resets invalid filters. Missing images use a neutral placeholder. TypeScript and mocked mobile Playwright passed category switching, filtered queue, removal, category reset and two-profile isolation. My List and daily Home regression tests also passed with mocked catalog data. This is history of opened items, not verified Continue Watching or precise resume progress, and does not demonstrate live provider behavior.

## Contextual featured discovery (research branch)

Film, series and anime featured headings now reflect the selected type and topic; selected topic buttons expose their pressed state. Opening a playable featured title supplies the other playable results from that same selection to Up next, rather than a one-item queue. Blank posters have a neutral background. Empty results and request failures have separate user-facing states. Local mobile-sized mocked Playwright tests passed topic request/selection, type-specific heading, selection queue, empty state, network failure and a Series switch. History and My List mocked regressions and TypeScript passed. This does not add new genre/year/country filters, test live providers or verify real playback.

## Series episode resilience (research branch)

The episode chooser now has distinct loading, empty and error states, plus retry; a failed season no longer leaves a stale error after a successful request. Previously selected season/episode behavior is retained. The section is labelled Browse rather than implying precise playback progress. Local mobile-sized Playwright with mocked catalogue and episode metadata passed episode switching, constructed embed URL, a 503 followed by retry, error clearing, reopening the saved season, and absence of series controls for a film. Featured-discovery and history regressions and TypeScript passed. Mocked results do not verify external video playback, precise playback resume or provider availability.

## Featured movie and series year filter (research branch)

The featured Films section can now filter by release year; Series uses first-aired year. Year can be combined with a supported genre or a title search. The option is deliberately absent from anime and other areas; the UI states that YouTube results aren't filtered by year. Server-side validation rejects invalid year inputs, and a pure query test checks correct movie versus TV search/discover parameters and Home rotation. Local mobile-sized mocked browser tests passed genre+year, clear, category switch and anime exclusion. Invalid-year local API requests returned 400; TypeScript and discovery/player/Home regression tests passed. Actual TMDB availability and correctness against live content were not tested. No deployment.

## Anime alternate-title safety (research branch)

When an anime title changes, the alternate-title lookup now clears the previous selection, season, episode and player immediately, cancels the old request, and shows a user-facing loading/error state. Exact unique matches still begin automatically; ambiguous matches require the viewer to choose. Local mocked mobile tests passed automatic exact match, ambiguity, failed lookup and checking that a previous title's player is absent. Existing anime-auto, series and film/series-year browser tests plus TypeScript passed. Iframe requests were blocked in tests: this does not verify actual playback or ad-free behavior.

## Featured partial-source recovery (research branch)

Featured discovery now loads catalogue and discovery feeds independently: failure of one no longer erases usable results from the other. If at least one yields items, those are shown without exposing a source-failure message; if no items remain and a request failed, an honest general error is shown. Empty success is distinct. Local mocked mobile tests passed either feed failing, both failing, and no stale results after topic changes; featured-context, year-filter, anime safety and TypeScript regressions passed. This does not establish whether any external video can actually play or guarantee ad-free playback.

## Home Back context (research branch)

When returning to Home with browser Back/Forward, the selected Home category for the same profile is restored from the corresponding in-session history entry. A reload, explicit Home navigation, new profile, or fresh launch still starts on Movies. Context is not stored as a lasting browsing preference. Local mobile-sized mocked Playwright passed Back after closing a player, reload, explicit Home and new-profile scenarios; it passed three repeated Back checks, dynamic Home and featured-discovery regressions, query tests and TypeScript. Player overlay and history behavior across Android Brave/TWA and other browsers remain unverified; scroll-position restoration is not claimed.

## Separate web research preview

Built the current research-branch frontend using OpenNext and deployed a separate worker `hub-android-research-web` with workers.dev disabled (direct URL checked 404). A new, separate read-only gateway `hub-android-research-preview` serves that frontend and forwards permitted read-only data APIs to the existing production service binding. It blocks POST and YouTube/updates APIs, strips cookies, authorization, origin/referrer and profile headers, and strips response cookies. This is public preview data: use only a test profile; no account or sensitive information. The prior Android staging gateway, live Hub worker and Vercel were not deployed or modified.

Production's older entertainment API does not implement the new year filter. The research gateway returns 503 for a year-filtered request rather than misrepresent unfiltered data. The year filter was tested locally with mocks and query-unit tests, not live in this preview. The new preview is not configured for TWA/Digital Asset Links; the existing staging APK still opens the old staging origin and does not show the new frontend.

Checks: build succeeded; unit test validated request routing and private header/cookie stripping; public GET home and assets returned 200, data API 200, year 503, blocked YouTube and POST 403; mobile headless browser with a test profile confirmed Movies default, year request fails closed, and empty History/My List. Real accounts, device/TWA behavior, real playback and alerts were not tested.
