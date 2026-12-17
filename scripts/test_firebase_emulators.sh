#!/usr/bin/env bash
set -euo pipefail
# Both suites must run against emulators, never against production.
case "${FIRESTORE_EMULATOR_HOST:-}" in 127.0.0.1:*|localhost:*) ;; *) echo 'Local Firestore emulator required' >&2; exit 1;; esac
case "${FIREBASE_STORAGE_EMULATOR_HOST:-}" in 127.0.0.1:*|localhost:*) ;; *) echo 'Local Storage emulator required' >&2; exit 1;; esac
case "${FIREBASE_AUTH_EMULATOR_HOST:-}" in 127.0.0.1:*) ;; *) echo 'Local Auth emulator required' >&2; exit 1;; esac
status=0
node tests/firebase_rules.test.mjs || status=1
npm test --prefix functions || status=1
exit "$status"
