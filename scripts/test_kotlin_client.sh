#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
kotlinc android/app/src/main/java/ch/luma/auto/LimbaClientState.kt tests/kotlin/ClientStateSmoke.kt -include-runtime -d "$work/client-state.jar"
java -jar "$work/client-state.jar"
kotlinc android/app/src/main/java/ch/luma/auto/LimbaDesign.kt android/app/src/main/java/ch/luma/auto/LimbaExportPolicy.kt android/app/src/main/java/ch/luma/auto/LimbaBorderless.kt android/app/src/main/java/ch/luma/auto/LimbaMediaPolicy.kt tests/kotlin/DesignSmoke.kt -include-runtime -d "$work/design.jar"
java -jar "$work/design.jar"
