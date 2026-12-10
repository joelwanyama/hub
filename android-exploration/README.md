# Hub Android research prototype

This is an experimental Android launcher, not a finished or release-ready app. Read [RESEARCH.md](RESEARCH.md) first. It launches the actual installed Brave browser in a Custom Tab; it does not embed Brave itself or implement ad blocking. It has not been run on an Android device. It requires Brave and Custom Tabs enabled. The supplied build is debug signed and must not be used as a production release or trusted with sensitive accounts.

Build with JDK 17 and Android SDK 35: `./gradlew assembleDebug`. Branch `research/android-hub-browser`; no Hub web production changes.
