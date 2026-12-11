#!/usr/bin/env bash
set -euo pipefail
: "${ANDROID_HOME:?Set ANDROID_HOME to Android SDK}"
APK=${1:-android-exploration/app-research-preview/build/outputs/apk/debug/app-research-preview-debug.apk}
TOOLS="$ANDROID_HOME/build-tools/35.0.0"
origin='https://hub-android-research-preview.hub-2d4.workers.dev'
package='com.hub.researchpreview'
fp="$($TOOLS/apksigner verify --print-certs "$APK" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p' | tr -d ':\n' | tr '[:lower:]' '[:upper:]')"
test -n "$fp"
"$TOOLS/aapt" dump badging "$APK" | grep -F "package: name='$package'" >/dev/null
"$TOOLS/aapt" dump --values resources "$APK" | grep -F "$origin" >/dev/null
manifest="$($TOOLS/aapt dump xmltree "$APK" AndroidManifest.xml)"
for required in 'com.hub.staging.CamelActivity' 'hubresearchpreview' 'android.intent.category.BROWSABLE'; do
  grep -F "$required" <<<"$manifest" >/dev/null
done
"$TOOLS/zipalign" -c 4 "$APK"
curl -fsS --max-time 20 "$origin/.well-known/assetlinks.json" | node -e 'let s="";process.stdin.on("data",x=>s+=x);process.stdin.on("end",()=>{let a=JSON.parse(s);const [name,fp]=process.argv.slice(1);if(!a.some(x=>x.relation?.includes("delegate_permission/common.handle_all_urls")&&x.target?.package_name===name&&x.target?.sha256_cert_fingerprints?.some(f=>f.replaceAll(":","").toUpperCase()===fp)))process.exit(1);});' "$package" "$fp"
echo 'PASS: preview APK signature, package, embedded origin, alignment, limited Camel handler and live assetlinks match'
