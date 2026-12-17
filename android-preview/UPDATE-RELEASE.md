# Android update channels

The old APK checks `public/android/update.json`. Keep its versionCode at 11: older installs have a different signing key and must use the legacy replacement notice instead of an incompatible update offer.

Hub 2.11 (versionCode 14) and later check `public/android/update-current.json`. For every future compatible release, build the complete APK using the current Hub signing key, set its versionCode above the previous release, and update `public/android/Hub.apk` and `public/android/update-current.json` together in one deployment. The manifest contains versionCode, versionName, and lowercase SHA-256 of that exact APK. Verify the signer, package name, hash and live assets before release. The updater checks the downloaded package's signer, package, version and hash before installation. Never put the signing key or password in the repository.

Hub 2.9 and 2.10 still check the old address and need a one-time manual install of 2.11 or newer. The prompt appears when Hub checks on app resume; this is not a background push notification.
