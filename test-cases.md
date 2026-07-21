# Test Cases — Bond Issuance System

Priority: **H** high · **M** medium · **L** low

## System control

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| SYS-01 | Get business date | `GET /api/system/date` | 200 with `business_date` `YYYY-MM-DD` | H |
| SYS-02 | Advance business date | `POST /api/system/advance-date` | Date +1 day; lifecycle events processed | H |
| SYS-03 | Reset system date | `POST /api/system/reset` | Business date restored to calendar today | M |

## SFTP ingestion

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| SFTP-01 | Valid CSV ingest | Drop well-formed `BONDS_YYYYMMDD_NNN.csv` | Bond created, status `PENDING` | H |
| SFTP-02 | Duplicate file name | Re-upload same file name with different ISIN | Second file not processed | H |
| SFTP-03 | Malformed rows | CSV missing required columns / bad types | No bond created for bad rows | H |
| SFTP-04 | Duplicate ISIN | Second file with existing ISIN | Rejected; single bond retained | H |

## Bonds API contract

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| API-01 | v1 list shape | `GET /api/v1/bonds` | Flat snake_case fields | M |
| API-02 | v1 detail | `GET /api/v1/bonds/{id}` | Matching bond payload | M |
| API-03 | v2 list envelope | `GET /api/v2/bonds` | `{ data, total }` camelCase nested | M |
| API-04 | v2 camelCase money fields | Inspect `terms` on v2 detail | `faceValue` camelCase (not `face_value`) | M |
| API-05 | v2 string amounts | Inspect monetary fields on v2 | Amounts serialized as strings | M |

## Subscriptions

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| SUB-01 | Open on book date | Advance to `bookOpenDate` | Status `OPEN` | H |
| SUB-02 | v1 subscribe | OPEN bond + `X-User-Id` + positive qty | 200, subscription `PENDING` | H |
| SUB-03 | v2 subscribe | Same via `/api/v2/.../subscribe` | 200 | M |
| SUB-04 | Missing user header | Subscribe without `X-User-Id` | 4xx | H |
| SUB-05 | Non-positive quantity | qty `0` or negative | 4xx | H |
| SUB-06 | One subscribe per investor | Same investor subscribes twice | Second rejected | H |
| SUB-07 | Before open | Subscribe while `PENDING` | 4xx not open | H |
| SUB-08 | After close | Subscribe after book closed / allocated | 4xx | H |

## Allocation

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| ALL-01 | Undersubscribed | Total qty ≤ `totalSize` | Full allocation to each subscriber | H |
| ALL-02 | Oversubscribed | Total qty > `totalSize` | `floor(qty/totalSubscribed×totalSize)` each | H |

## Coupons

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| CPN-01 | Daily amount | ALLOCATED bond on business day | `faceValue × couponRate × allocatedQty` | H |
| CPN-02 | Weekend skip | Business date Sat/Sun | No coupon payment that date | H |

## Maturity

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| MAT-01 | Principal return | Advance to maturity (business day) | Bond `MATURED`; principal `faceValue × allocatedQty` | H |

## Capacity

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| CAP-01 | Concurrent oversubscribe | Parallel subscribes exceeding `totalSize` | Accepted qty ≤ `totalSize` | H |

## UI smoke

| ID | Title | Scenario | Expected | Priority |
|----|-------|----------|----------|----------|
| UI-01 | App loads | Open frontend | Document title / shell visible | L |
| UI-02 | User switcher | Look for mock investor affordance | INV-* / investor name visible | L |
| UI-03 | Bond content | Landing content references bonds | Bond/ISIN/subscribe copy present | L |
