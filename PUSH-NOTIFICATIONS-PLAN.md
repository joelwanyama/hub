# Hub: closed-app notifications and Reezn observations

## Status

Match and competition follow controls are live in Hub. They are scoped to the chosen local profile on the device. With content alerts enabled, Hub checks the current match feed while open; it can notify on observed upcoming-to-live transitions and score changes. The source must supply reliable stable IDs and scores. The first observed score establishes a baseline, and missing fixtures do not imply a result. Browser notification delivery on actual devices remains subject to browser/OS permission and device settings. A separate Cloudflare Worker and D1 database now provide opt-in Web Push, with the subscription and followed IDs synced from the active local profile. The live infrastructure is deployed; actual closed-device delivery still needs to be verified by a user on a real installed PWA.

## What the Reezn APK shows

Static examination of the exact `com.rmedia.rplayer` v2.0.19 APK found application-specific `SportsPushManager` and `ReeznFirebaseMessagingService` classes, strings for a sports notification channel, match-alert settings, sports match IDs, score data, OneSignal, and Firebase topic-subscription code. These indicate a native Android notification architecture with sports-specific controls and messaging infrastructure; they do not establish the app's server-side implementation, accuracy, delivery guarantee, authorization to use its backend, or that every embedded SDK is active. We did not run the APK or reuse its keys, backend, code or notification services. Design lessons: opt-in per sport/match, separate channel controls, preserve match IDs, route a notification tap to the relevant match, and deduplicate event updates.

## Recommended architecture for Hub

1. Standards-based Web Push with a service worker `push` handler and a `notificationclick` handler. VAPID public key reaches clients; private key remains a Worker secret. Use standard, maintained Web Crypto implementation with end-to-end tests. Every push event must produce a visible notification; Apple may revoke subscriptions that silently consume pushes.
2. An explicit user gesture requests permission and subscribes via `PushManager`. Offer per-device/profile settings and safe unsubscribe. On iOS/iPadOS 16.4+, the PWA must be installed to the Home Screen and launched from there to request Web Push. Browser/OS settings, power policy and network can delay or suppress alerts. No promise of 100% delivery.
3. Persist push subscriptions and followed match/league and title IDs in a dedicated Hub database. Protect writes/deletes with high-entropy per-device capability credentials stored only on that device, hashed at rest; validate endpoint scheme/host against supported browser push services, request size, subscriptions and follow counts. Authenticate calls, set limits, reject arbitrary outgoing destinations and never log endpoints or keys. Clearly disclose data sent to the server; support delete/unsubscribe.
4. A scheduled worker checks a supported, reliable sports feed and metadata updates, compares successive verified snapshots and deduplicates per user/event/score. Support match start and score changes when confirmed. Match IDs and league identifiers must remain stable across upcoming and live feeds. Do not invent goal details, match times, results or new episodes from missing data. Current Camel-derived feed is scrape-dependent, has no exact kickoff time and does not guarantee stable IDs/complete status; verify source access and use a properly licensed sports data provider for dependable notifications.
5. Batch fanout and respect Cloudflare plan limits (free cron CPU and outbound subrequest limits), retry transient delivery failures without flooding, remove HTTP 404/410 expired subscriptions, and monitor worker failures. Schedule timing and delivery are best-effort. Keep browser subscriptions origin-specific: the Cloudflare and Vercel Hub domains need separate subscriptions.
6. Test event comparison/deduplication with fixtures, security boundaries, unsubscribe and expired endpoints; then exercise an actual installed Android PWA and iOS Home Screen PWA with Hub closed, notifications enabled and a test push. Monitor real delivery and clicks without exposing subscription secrets.

## Deployment and limits

The user updated Cloudflare D1 permissions. Created a dedicated `hub-notifications` D1 database and a separate `hub-notifications` Worker with a one-minute schedule. The VAPID private key is stored as a Worker secret; a separate device capability token protects subscription changes. Push endpoint hosts are restricted, redirects are not followed, registrations are rate-limited, and expired subscriptions are removed. The app uses the active profile per device and syncs selected IDs; switching profiles changes what that device follows. Unrelated Supabase projects were not touched.

The scheduler handles up to ten subscriptions per minute in round-robin order; delivery latency rises as the subscriber base grows. Cloudflare free-tier CPU, subrequest and D1 limits need monitoring, and a queue plus a licensed, stable sports feed are needed for scale. Camel data is scrape-dependent; start times, scoring and match IDs are not guaranteed. Metadata release dates are not a guarantee of regional streaming availability. First observations establish a baseline rather than reporting unverified past changes.

Tested with a simulated score change and mocked push-service response: encrypted message construction, state comparison, deduplication, origin and endpoint validation, registration/unsubscription, service worker display and click routing. A headless Chromium push subscription returned permission denied, so real push delivery with Hub closed is **not yet verified**. Ask the user to install the PWA, enable closed-app alerts and choose Send a test alert, then close Hub. The test is queued at least 20 seconds later and processed by the scheduler, allowing a real closed-app test.

## Sources

- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/authorization/workers/
- https://developers.cloudflare.com/fundamentals/api/reference/permissions/
