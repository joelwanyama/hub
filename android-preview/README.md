# Hub Android preview launcher

This is a separate, non-debuggable preview package `com.hub.preview`, Android 8.0+.
It binds to the installed stable Brave package and attempts a Trusted Web Activity for the live Cloudflare Hub origin after the Hub intro. It is not a WebView and does not contain the web app: website updates are delivered by that origin. Brave and a network connection are required; browser controls may appear if Digital Asset Links verification fails. Third-party pages and login can hand off to browser UI.

This preview uses the live origin and therefore its real web data and network services, not the read-only Android staging origin. Browser/site storage belongs to the browser and origin; staging profiles do not move across automatically. Android backup is disabled for launcher data, not browser-owned data. Verify features, playback, navigation, identity and notifications on an actual device. Background push is not guaranteed; Android staging closed-app alerts remain unavailable. APK signing and build success alone do not establish device compatibility, trustworthy third-party playback, production readiness, or legal rights to lyrics.

The preview signing certificate is registered in `public/.well-known/assetlinks.json`. Its isolated private key is not in source control. The prior staging signer was unavailable, so this package cannot update the earlier staging app; it can coexist. Treat the preview key as testing-only. Before public release, establish durable release signing, ownership, secure offline backups and a release migration plan.

Build using JDK 17, Android SDK 35 and the pinned Gradle wrapper. Set `HUB_PREVIEW_KEYSTORE` and `HUB_PREVIEW_KEYPASS` securely; the alias is `hub-preview`. Run `./gradlew :app:assembleDebug :app:lintDebug`. The build type uses a preview signing key and explicitly sets `debuggable false`.
