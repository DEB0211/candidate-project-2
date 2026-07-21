# Test Plan — Bond Issuance System QA Automation

## Goal

Build confidence that the deployed Bond Issuance System behaves according to `PRODUCT.md`, focusing on financial correctness, lifecycle transitions, API contracts, and SFTP ingestion.

## Scope

| Area | In scope | Out of scope |
|------|----------|--------------|
| SFTP CSV ingestion & validation | Yes | SFTP auth hardening |
| Bond lifecycle via business-date advances | Yes | Real calendar scheduling / cron |
| Subscriptions (v1 & v2) | Yes | AuthN/AuthZ (mock users only) |
| Allocation (under / over subscription) | Yes | Cancellation flows beyond API surface |
| Daily coupons & maturity principal | Yes | Ledger / GL integration |
| API v1 vs v2 contracts | Yes | Performance / load beyond light concurrency |
| Investor UI smoke | Yes | Full UI regression / visual design |

## Strategy

1. **Specification-based** — Assertions are derived from `PRODUCT.md`, not from observed “happy” behavior alone.
2. **API-first** — Most coverage is HTTP-level (fast, deterministic, close to money logic). Swagger at `/swagger-ui.html` was used to discover routes.
3. **SFTP via mounted volume** — Files are written to `sftp/upload/bonds/` (same path the container watches). This exercises the real ingestion path without adding Docker images.
4. **Controlled time** — Tests call `/api/system/reset` and `/api/system/advance-date` to drive PENDING → OPEN → CLOSED → ALLOCATED → MATURED.
5. **UI smoke only** — Playwright checks the app loads and exposes investor context; deep UI flows are lower ROI within the time box.
6. **Defects as failing tests** — Where implementation diverges from the spec, tests assert the **documented** behavior and fail. Failures are catalogued in `defects.md`.

## Suite structure

```
tests/
  helpers/     shared API, date math, SFTP writers
  api/         system + v1/v2 contract
  sftp/        ingestion & validation
  lifecycle/   subscribe, allocate, coupons, maturity, concurrency
  ui/          Playwright smoke
```

Entry point: `./run-tests.sh` (installs deps if needed, runs Vitest + Playwright, writes `reports/test-report.md`).

## Prioritization (what matters most)

| Priority | Why |
|----------|-----|
| High | Money math (coupons, principal), allocation formula, capacity / double-subscribe, weekend rules |
| Medium | SFTP validation, lifecycle gating, API shape (v1/v2) |
| Low | UI smoke, cosmetic contract details |

## Trade-offs

- **No DB fixtures / direct SQL** — Kept tests black-box through public APIs + SFTP drop folder.
- **Shared mutable environment** — Stack state accumulates bonds across runs; tests use unique ISINs and relative schedules instead of wiping Postgres.
- **`./run-tests.sh` exits 0 when assertion failures are product defects** — Infra/runner crashes still fail the script. Report + `defects.md` capture product issues.
- **Limited UI depth** — Time invested in financial / lifecycle correctness over click-path coverage.
- **Exact decimal** — Coupon expectations use controlled inputs (`faceValue=1000`, `couponRate=0.0005`) so expected amounts are clean decimals.

## How to run

```bash
docker compose up -d   # already running for this assessment
./run-tests.sh
```

Reports: `reports/test-report.md`, `reports/vitest-results.json`, `reports/playwright-html/`.
