# Hub Android ad-block engine

Hub's Android WebView uses this JNI wrapper around Brave Software's open-source `adblock` Rust crate (MPL-2.0), with bundled EasyList and EasyPrivacy. The wrapper is initialized asynchronously and fails open. The current integration identifies requests as `other` and conservatively excludes navigations, Google/YouTube domains and common media formats. It does not implement Brave Shields in full, cosmetic filtering, or scriptlets. A user can turn blocking off in app settings.

The packaged Android shared libraries were cross-compiled for arm64-v8a, armeabi-v7a and x86_64. Rebuilding requires Rust Android targets and an Android NDK; rebuild all three libraries when the wrapper, dependency lockfile or build toolchain changes. Source code and filter licensing notices accompany the bundled filters. License compliance and actual Android playback still require release review and device testing.
