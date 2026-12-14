#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/.."
failed=0
run() {
  printf '\n== %s ==\n' "$*"
  "$@" || { printf 'FAILED: %s\n' "$*" >&2; failed=1; }
}
run python3 scripts/check_phase1.py
run node --test tests/phase2_privacy.test.cjs tests/phase3_marketplace.test.cjs tests/phase4_pwa.test.cjs tests/phase5_communication.test.cjs tests/phase6_price_alerts.test.cjs tests/release_stabilization.test.cjs tests/release199.test.cjs
run python3 scripts/stage_web.py
while IFS= read -r -d '' f; do
  case "$f" in ./functions/*|./tests/*.mjs) run node --check "$f" ;; *) run bash -c 'node --input-type=module --check < "$1"' _ "$f" ;; esac
done < <(find . \( -name node_modules -o -name dist -o -name .git -o -name build \) -prune -o \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) -type f -print0)
while IFS= read -r -d '' f; do run python3 -m py_compile "$f"; done < <(find . \( -name node_modules -o -name dist -o -name .git -o -name build \) -prune -o -name '*.py' -type f -print0)
for test in tests/model_catalog.test.mjs tests/lux_experiences.test.mjs tests/search_filters.test.mjs tests/client_state.test.mjs tests/marketplace_search_client.test.mjs tests/phase5_borderless.test.mjs tests/phase6_i18n.test.mjs tests/rule_photos.test.mjs; do
  run node --experimental-default-type=module "$test"
done
if command -v kotlinc >/dev/null && command -v java >/dev/null; then
  run bash scripts/test_kotlin_client.sh
else
  echo 'SKIPPED: Kotlin/JVM smoke tests (kotlinc or java missing)'
fi
if [[ ${LIMBA_RUN_BROWSER_QA:-0} == 1 ]]; then
  run python3 build_preview.py
  for test in test_swipe_pointer.py tests/web_storage_smoke.py tests/web_privacy_smoke.py tests/web_photo_order_smoke.py tests/web_release199_smoke.py tests/web_release201_smoke.py tests/web_design_smoke.py tests/web_phase5_smoke.py tests/web_pwa.py qa_regression.py tests/web_mvp.py tests/web_security.py; do run python3 "$test"; done
else
  echo 'SKIPPED: browser tests (set LIMBA_RUN_BROWSER_QA=1)'
fi
exit "$failed"
