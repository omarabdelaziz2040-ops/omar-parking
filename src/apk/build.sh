#!/bin/bash
# Build and sign OmarParking.apk from the built HTML plus the Android wrapper.
#
#   ./build.sh [path-to-OmarParking.html]
#
# Needs: JDK 11+ (JAVA_HOME), Android SDK build-tools 33.0.2 and platform android-33.
# Override locations with env vars:
#   ANDROID_SDK=/path/to/android-sdk  JAVA_HOME=/path/to/jdk
#
# The HTML is copied to assets/index.html, so the APK always carries the same build
# as the page. The APK is signed with apk/debug.keystore (created on first run) with
# the debug alias; same key, same package com.omar.parking, minSdk 29.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
HTML="${1:-$HERE/../OmarParking.html}"
ANDROID_SDK="${ANDROID_SDK:-/workspace/android-sdk}"
JAVA_HOME="${JAVA_HOME:-/workspace/jdk17}"
BT="$ANDROID_SDK/build-tools/33.0.2"
PLAT="$ANDROID_SDK/platforms/android-33/android.jar"
KS="$HERE/debug.keystore"

export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"

[ -f "$HTML" ] || { echo "missing HTML: $HTML (run build3d.py first)"; exit 1; }
[ -d "$BT" ] || { echo "missing build-tools at $BT"; exit 1; }

mkdir -p "$HERE/assets"
cp "$HTML" "$HERE/assets/index.html"
cd "$HERE"
# launcher icons ship as icons.zip so the whole res/ tree is one file
if [ ! -d res ] && [ -f icons.zip ]; then
  unzip -q -o icons.zip -d .
  echo "== unpacked icons.zip into res/"
fi
rm -rf build out && mkdir -p build/gen build/classes build/dex out

echo "== aapt2 compile"
"$BT/aapt2" compile --dir res -o build/res.zip

echo "== aapt2 link"
"$BT/aapt2" link -o build/base.apk \
  -I "$PLAT" \
  --manifest AndroidManifest.xml \
  -A assets \
  --java build/gen \
  --min-sdk-version 29 \
  --target-sdk-version 33 \
  --version-code 1 --version-name 1.0 \
  --auto-add-overlay \
  build/res.zip

echo "== javac"
javac -source 11 -target 11 -encoding UTF-8 -classpath "$PLAT" -d build/classes \
  build/gen/com/omar/parking/R.java \
  "$HERE/MainActivity.java" 2>&1 | grep -v "bootstrap class path" || true

echo "== d8"
"$BT/d8" --lib "$PLAT" --min-api 29 --output build/dex $(find build/classes -name '*.class')

echo "== package dex into apk"
python3 - "$HERE" <<'PY'
import shutil, sys, zipfile
here = sys.argv[1]
shutil.copy(here + '/build/base.apk', here + '/build/unsigned.apk')
with zipfile.ZipFile(here + '/build/unsigned.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(here + '/build/dex/classes.dex', 'classes.dex')
print('dex added')
PY

echo "== zipalign"
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

echo "== keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -v -keystore "$KS" \
    -alias androiddebugkey -storepass android -keypass android \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" >/dev/null
  echo "created $KS (keep it: updates must be signed with the same key)"
fi

echo "== sign"
"$BT/apksigner" sign --ks "$KS" \
  --ks-pass pass:android --key-pass pass:android \
  --min-sdk-version 29 \
  --out out/OmarParking.apk build/aligned.apk

echo "== verify"
"$BT/apksigner" verify --print-certs out/OmarParking.apk
"$BT/aapt2" dump badging out/OmarParking.apk | head -20
ls -la out/
