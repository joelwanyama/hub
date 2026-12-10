# Reezn.org APK investigation and implications for Hub

## Scope and verdict

This is an independent **static inspection**, not a complete behavioral or security audit. The APK was not installed or executed; no content, API, login, server failover, region availability, ads, or playback were tested. A static string or class proves that a component or reference is present, not that it is active, functional, licensed, or safe. The binary contains obfuscation and a shell, and remote configuration can change behavior. A clean-room Android emulator test, network observation, and rights verification would be needed for stronger conclusions.

**Most important finding:** the downloaded app appears to combine TMDB-style discovery, numerous third-party video extractors, and an Android native Media3/ExoPlayer player. It is not evidence of a single free, licensed API offering all current premium titles without ads. Native stream playback could account for a different viewing experience than an embedded third-party page, but the investigation does not establish what ads appear or why. Bundled Google ads components and an app-specific PlayerAdHelper make the website's unconditional ad-free claim especially uncertain.

## Exact sample and provenance

- Source page: https://reezn.org/download/ (downloaded from the APK link on that page, a third-party file host). The site calls it v2.0.20 and lists 17.05 MB/Android 5+, but its URL names v2.0.19 and the binary identifies itself as **2.0.19**, version code **38**, approximately **33.6 MiB**, minimum SDK **24 (Android 7)**, target SDK **35**.
- Package: `com.rmedia.rplayer`; label: Reezn.
- SHA-256: `0506056eadcfa9ef1887d9b77a18e3aacad3b712e09d7d3a624279def80fa9c7`.
- Embedded signer certificate SHA-256: `17ecb978bcf2da1d3743eb59a4b7fbfb316f801fecb54fd319d8b30ac5595c41`. This is a certificate fingerprint, **not an independently verified publisher identity or complete signature verification**.
- Local copy: `/home/user/reezn-investigation/reezn.apk`. Treat it as untrusted; do not install on a personal device or use real accounts based on this report.
- The site calls the app open source but provides no verifiable source repository or license in the reviewed material. Free to download does not establish open-source licensing or permission to copy code.

## What the package contains

| Area | Direct static evidence | What it does and does not establish |
|---|---|---|
| Discovery | `TmdbApiService`, `TmdbDetailsDataSource`, `TmdbBatchExecutor`, references to `api.themoviedb.org` and image host | Likely TMDB metadata/artwork integration; TMDB is not itself a source of licensed full-length streams. |
| Playback | `ReeznPlayer`, AndroidX Media3 **1.7.1** strings, HLS and DASH media source classes, bundled FFmpeg JNI libraries for four Android ABIs | Native playback capability, not proof all formats, tracks, servers or DRM work in practice. Generic Widevine/DRM strings are library evidence, not evidence of a working license. |
| Sources | Numerous `com.rmedia.rplayer.extractors` classes, third-party host strings, regexes looking for `.m3u8`, `.mpd` and `.mp4`, error messages about source and server failure, HTTP Referer handling | Strong evidence of a multi-provider extraction architecture, with provider-specific parsing and requests. Hostnames in code may be stale, unused or unauthorized; no endpoint was verified or reused. This is not proof of content rights or stable streams. |
| Quality/fallback | Quality selection classes and logs, including a server-failure-and-continue string | Indicates intended quality and fallback flows; automatic failover speed, accuracy and playback remain untested. |
| TV series | Season and episode adapters; VOD detail screen | Indicates season/episode UI structures, not tested completeness. |
| Subtitles | Subtitle fetcher and source classes for OpenSubtitles, SubDL, SubSource and Wyzie; subtitle settings screen | Multiple-source integration appears intended. API usage terms, language matching, CORS, licensing, availability and user experience remain unverified. |
| Sports | Match, league and channel adapters, data repository, player launcher, push manager | Indicates a structured match/league/channel design; **does not prove matches are mapped to the correct channel** or that feeds are licensed. |
| Downloads/history | Download control service, Media3 download database strings, local downloads and watched activities | Suggests infrastructure, not proof of functioning offline playback or permission to download. Hub downloads remain gated. |
| Ads | Google Mobile Ads activity/service and AD_ID permission, interstitial-related SDK strings, plus app-specific `PlayerAdHelper` | The APK contains ad-related components. It does not prove ads were shown in this version, on every source, or during playback; components can be inactive. Site itself both claims ad-free and mentions ads in its cons. |
| Accounts/notifications | Login/signup activities, Firebase Auth components, OneSignal and Firebase messaging components | Capability evidence, not proof that login is required or that any particular privacy practice is followed. |
| Protection/packing | `ProxyApplication`, `ProxyComponentFactory`, `assets/d_shell_data_001`, obfuscated asset and native shell-like libraries | Suggests packaging/obfuscation. Not itself proof of malware. It limits confidence in static analysis. |

## Security and privacy observations

- Requests internet and network access, Google advertising ID, notification and boot-related permissions, storage-related permissions, and `REQUEST_INSTALL_PACKAGES`. Permission declarations do not establish that they are exercised, or that the app is malicious. Installation of other APKs is a sensitive capability that merits scrutiny.
- Manifest declares `usesCleartextTraffic=true` and `allowBackup=true`. This permits some cleartext communication in principle; it does **not** show that a particular request uses HTTP or that backups contain sensitive material. Android versions, network-security configuration and backup rules affect actual behavior.
- Exported Android components exist, including the main activity and various SDK receivers/services. Exported status alone is not a vulnerability; permissions, intent filters, validation and platform behavior require separate review.
- No malware scan, independent signature verification, dynamic analysis or forensic audit was completed. No personal data, credentials or APK contents were uploaded to any scanning service.

## What Hub can responsibly learn and implement

1. **Player architecture:** maintain separate metadata, entitlement/source discovery, and playback layers. For permitted direct streams, a native Android Media3 player could support adaptive HLS/DASH, track selection, captions and lifecycle handling. Web Hub still needs browser-compatible authorized sources; an Android wrapper does not bypass iframe restrictions or automatically provide rights.
2. **Transparent source management:** represent each authorized source with provider, rights/region, protocol, expiry, subtitle/audio/quality availability and last verified status. Retry a *verified alternate for the same title and episode* after timeout or error, show the actual source, and never switch to an unrelated match/channel. Do not claim ad-free unless the agreement and player actually establish it.
3. **Better series flow:** fast season/episode switching, remembered position and episode, and an optional next-episode action. Preserve source-specific rights and availability.
4. **Subtitle UX:** allow available embedded captions and user-selected licensed external sources, with language, styling and sync adjustment where supported. Review each service's terms, age suitability and privacy before integrating. Browser CORS and source formats matter.
5. **Sports UX:** explicitly model competition → match → verified channel(s), with stream status and honest fallback; do not fabricate listings. Notifications should be opt-in.
6. **Security baseline:** avoid broad APK-install permission and cleartext where unnecessary; minimize ad identifiers, collect minimal telemetry, review backup/exported components, and explain third-party privacy.
7. **Ad honesty:** keep Hub's own ad banners off per current preference. A native player may avoid a webpage's overlay, but cannot guarantee ad-free playback or strip ads lawfully from every service; ads can be embedded server-side or required by provider terms. YouTube embeds and API clients remain subject to YouTube rules.
8. **Distribution and rights:** native distribution, API access and streams need individual licensing/terms review. The package's extractor implementation, keys, tokens and third-party stream URLs are not a license for Hub to use them. Do not copy APK code, credentials or brand assets.

## Practical validation plan

1. Obtain a known publisher/source and compare signer fingerprint to a trusted publisher-provided fingerprint; obtain permission and usage terms for sources. Confirm the user’s installed APK fingerprint matches this sample if exact equivalence matters.
2. In an isolated, disposable Android emulator with snapshots, no personal accounts and restricted network, test the app's own visible flows and log only necessary metadata. Do not defeat protections or enter real credentials. Capture install/launch, discovery, a rights-cleared test title, track controls, failure recovery, notifications, ads and network destinations. Clearly record region/date and reproduce results.
3. For Hub, choose a demonstrably authorized, ad-free sample stream, confirm browser CORS, mobile/desktop playback and a signed permission/license; implement a small provider adapter with honest failure states. Verify same-content failover against deliberately broken fixtures, and confirm subtitles/quality on actual devices.
4. Review YouTube minimized/background player behavior separately against current policies, and rotate the previously exposed tester-request secret into secret storage.

## Workspace cleanup and changes

Removed only regenerable Hub build artifacts `.next`, `.open-next` and `tsconfig.tsbuildinfo` before the download. Source, credentials, tests and prior research were retained. These artifacts will be regenerated by builds. No Hub production code, stream provider, deployment or user data was changed during this investigation.

## Evidence and caveats

The observed data comes from the linked website, APK ZIP entries, decoded binary Android manifest, certificate metadata, and printable DEX strings/classes, using static analysis. Reference: https://reezn.org/ and https://reezn.org/download/. Website descriptions are claims and contain contradictions. Static inspection does not establish legal rights, publisher authenticity, safety, actual ad behavior or reliable availability. Achieving a broad, current, free and ad-free catalog cannot be guaranteed from these findings.
