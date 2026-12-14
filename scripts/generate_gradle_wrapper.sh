#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../android"
# https://gradle.org/release-checksums/ (Gradle 8.9)
readonly distribution_sha=d725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab
readonly wrapper_sha=498495120a03b9a6ab5d155f5de3c8f0d986a449153702fb80fc80e134484f17
command -v gradle >/dev/null || { echo 'Install official Gradle 8.9 first.' >&2; exit 1; }
gradle --version | grep -q '^Gradle 8\.9$' || { echo 'Gradle 8.9 required.' >&2; exit 1; }
gradle --no-daemon wrapper --gradle-version 8.9 --distribution-type bin --gradle-distribution-sha256-sum "$distribution_sha"
printf '%s  %s\n' "$wrapper_sha" gradle/wrapper/gradle-wrapper.jar | sha256sum -c -
grep -Fx "distributionSha256Sum=$distribution_sha" gradle/wrapper/gradle-wrapper.properties
./gradlew --no-daemon --version
