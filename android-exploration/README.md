# Hub Android research prototype

This is an experimental Android launcher, not a finished or release-ready app. Read [RESEARCH.md](RESEARCH.md) first. It launches the actual installed Brave browser in a Custom Tab; it does not embed Brave itself or implement ad blocking. It has not been run on an Android device. It requires Brave and Custom Tabs enabled. The supplied build is debug signed and must not be used as a production release or trusted with sensitive accounts.

Build with JDK 17 and Android SDK 35: `./gradlew assembleDebug`. Base branch: `research/android-hub-browser`; findings follow-up: `research/android-hub-browser-findings`. No Hub web production changes. See [BUILD-REVIEW.md](BUILD-REVIEW.md) for the local build verification, source review, and outstanding device-test checklist. The debug APK is not committed and is not a release.
