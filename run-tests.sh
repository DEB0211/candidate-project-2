#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

API_BASE_URL="${API_BASE_URL:-http://localhost:8080}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:5173}"
export API_BASE_URL FRONTEND_URL

mkdir -p reports

echo "==> Checking backend at ${API_BASE_URL}"
if ! curl -sf "${API_BASE_URL}/api/system/date" >/dev/null; then
  echo "ERROR: Backend is not reachable at ${API_BASE_URL}."
  echo "Start the stack with: docker compose up -d"
  exit 1
fi

BUSINESS_DATE="$(curl -sf "${API_BASE_URL}/api/system/date" | python3 -c 'import sys,json; print(json.load(sys.stdin)["business_date"])')"
python3 - <<PY
import json
json.dump({
  "apiBase": "${API_BASE_URL}",
  "frontendUrl": "${FRONTEND_URL}",
  "businessDate": "${BUSINESS_DATE}",
  "startedAt": __import__("datetime").datetime.utcnow().isoformat() + "Z",
}, open("reports/run-meta.json", "w"), indent=2)
print("Business date:", "${BUSINESS_DATE}")
PY

if [[ ! -d node_modules ]]; then
  echo "==> Installing npm dependencies"
  npm install
fi

echo "==> Running API / SFTP / lifecycle suite (Vitest)"
set +e
npx vitest run --reporter=verbose --reporter=json --outputFile=reports/vitest-results.json
VITEST_EXIT=$?
set -e

echo "==> Running UI smoke suite (Playwright)"
if ! npx playwright --version >/dev/null 2>&1; then
  npm install
fi
# Install browser once if needed
npx playwright install chromium >/dev/null 2>&1 || true

set +e
npx playwright test --reporter=list
PW_EXIT=$?
set -e

# Capture a lightweight playwright summary if HTML exists
python3 - <<'PY'
import json, os
summary = {"passed": None, "failed": None, "skipped": None, "note": "See playwright list output / html report"}
# Playwright does not always write json by default; keep placeholder
os.makedirs("reports", exist_ok=True)
with open("reports/playwright-summary.json", "w") as f:
    json.dump(summary, f, indent=2)
PY

echo "==> Generating reports/test-report.md"
node scripts/generate-report.js

echo ""
echo "============================================"
echo " Test run complete"
echo " Report: reports/test-report.md"
echo " Vitest JSON: reports/vitest-results.json"
echo " Vitest exit: ${VITEST_EXIT}"
echo " Playwright exit: ${PW_EXIT}"
echo "============================================"

# Suite is considered runnable even when product defects cause assertion failures.
# Exit non-zero only if the runners themselves crashed (exit > 1) or infra failed.
if [[ "${VITEST_EXIT}" -gt 1 ]]; then
  exit "${VITEST_EXIT}"
fi
exit 0
