#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-../dev}
TOOLS=${BUILD_TOOLS:-$SDK/android-15}
ANDROID=${ANDROID_JAR:-$SDK/android-35/android.jar}
LIB=${KOTLIN_LIB:-$SDK/gradle-8.10.2/lib}
SIGN=${KEYSTORE:-../chaizi-local.p12}
: "${KSPASS:?Set a local signing password in KSPASS}"
rm -rf build
mkdir -p build/dex
"$TOOLS/aapt2" compile --dir res -o build/res.zip
"$TOOLS/aapt2" link -I "$ANDROID" --manifest AndroidManifest.xml -A assets -o build/raw.apk build/res.zip
java -cp "$LIB/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-reflect -no-stdlib -jvm-target 1.8 -cp "$ANDROID:$LIB/kotlin-stdlib-1.9.24.jar" -d build/app.jar src/Main.kt
"$TOOLS/d8" --min-api 26 --lib "$ANDROID" --output build/dex build/app.jar "$LIB/kotlin-stdlib-1.9.24.jar"
(cd build/dex && zip -q ../raw.apk classes*.dex)
"$TOOLS/zipalign" -f 4 build/raw.apk build/aligned.apk
if [[ ! -e "$SIGN" ]]; then
keytool -genkeypair -alias chaizi -keyalg RSA -keysize 3072 -keystore "$SIGN" -storetype PKCS12 -storepass:env KSPASS -dname 'CN=Chaizi Personal Build' -validity 10000
fi
"$TOOLS/apksigner" sign --ks "$SIGN" --ks-pass env:KSPASS --out build/ChaiZi.apk build/aligned.apk
"$TOOLS/apksigner" verify --verbose build/ChaiZi.apk
