# Bond Issuance System — QA Automation Suite

Automated tests and documentation for the BIS candidate assessment.

## Prerequisites

1. Docker stack running from this directory:

```bash
docker login -u candidate -p ArnUqRw8VSj4xPnxLYDdjxcwVUAM4zHi9abxUJSbS3BjE05QQkVoJQQJ99CFACqBBLyEqg7NAAABAZCRAJpR interviewmarketnode.azurecr.io
docker compose up -d
```

2. Backend healthy: http://localhost:8080/swagger-ui.html  
3. Frontend: http://localhost:5173  
4. Node.js 18+ and npm available locally (tests run on the host, not in extra containers).

## Run tests

```bash
./run-tests.sh
```

This will:

1. Verify the API is reachable  
2. Install npm dependencies if needed  
3. Run API / SFTP / lifecycle tests (Vitest)  
4. Run UI smoke tests (Playwright / Chromium)  
5. Write `reports/test-report.md` and `reports/vitest-results.json`

## Architecture decisions

| Decision | Rationale |
|----------|-----------|
| **Vitest + native `fetch`** | Lightweight, fast API assertions without a heavy Java framework |
| **SFTP via bind mount** | `sftp/upload/bonds` is the real ingestion path; no extra images (TASKS constraint) |
| **Relative bond schedules** | Fixtures use May 2026 dates; suite builds CSVs from current business date |
| **Spec assertions over “green suite”** | Failures that contradict `PRODUCT.md` are intentional defect signals |
| **Playwright smoke only** | Money/lifecycle risk concentrated in API tests within the 2–6h effort box |

## Project layout

```
run-tests.sh          # single entry point
test-plan.md          # strategy
test-cases.md         # case catalogue
defects.md            # spec vs actual findings
ai-prompt.log         # AI usage log
tests/
  helpers/            # API client, dates, SFTP helpers
  api/                # system + contract tests
  sftp/               # ingestion tests
  lifecycle/          # subscribe → allocate → coupon → maturity
  ui/                 # Playwright smoke
scripts/generate-report.js
reports/              # generated output (gitignored patterns apply)
```

## Configuration

| Env var | Default | Meaning |
|---------|---------|---------|
| `API_BASE_URL` | `http://localhost:8080` | Backend |
| `FRONTEND_URL` | `http://localhost:5173` | UI |

## Notes

- `POST /api/system/reset` restores the business date but does **not** wipe bonds; tests use unique ISINs.
- Sample files under `fixtures/` are format examples only (per TASKS.md).
- Product behavior reference: `PRODUCT.md`.
