# Defects — Bond Issuance System

Findings below compare **actual** behavior against `PRODUCT.md`. Each item includes reproduction steps observed during automated testing (July 2026 assessment run). Business date control: `POST /api/system/reset`, `POST /api/system/advance-date`.

---

## DEF-001 — Weekend coupon payments are generated

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §8: “No coupon is paid on weekends (Saturday, Sunday).” |
| Actual | Coupons created with `payment_date` on Saturday/Sunday and status `PAID`. |
| Severity | High |
| Evidence | Test `Coupon payments > does not pay coupons on weekends`. Example: payment on `2026-08-01` (Saturday) for an ALLOCATED bond. Earlier exploratory run also paid on `2026-07-26` (Sunday). |
| Repro | 1. Reset system. 2. Ingest bond; subscribe; advance past close to `ALLOCATED`. 3. Advance until business date is Sat/Sun. 4. `GET /api/v1/portfolio/coupons` with `X-User-Id`. Observe rows dated on the weekend. |

---

## DEF-002 — Investors can subscribe more than once to the same bond

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §6: “Each investor may only subscribe once per bond.” |
| Actual | Second `POST /api/v1/bonds/{id}/subscribe` for the same `X-User-Id` returns **200** and creates another subscription. |
| Severity | High |
| Evidence | Test `allows only one subscription per investor per bond`. Portfolio for `INV-001` can contain multiple rows for one `bond_id`. |
| Repro | Open bond → subscribe as `INV-001` qty 10000 → subscribe again qty 50 → both succeed. |

---

## DEF-003 — Non-positive subscription quantities are accepted

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §6: “`quantity` must be a positive integer.” |
| Actual | `quantity: 0` and `quantity: -1` return **200** while the bond is OPEN. |
| Severity | High |
| Evidence | Test `rejects non-positive quantity`. |
| Repro | With an OPEN bond: `POST /api/v1/bonds/{id}/subscribe` body `{"quantity":0}` header `X-User-Id: INV-003`. |

---

## DEF-004 — Concurrent subscriptions can exceed `totalSize`

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §6: “Available size must be tracked atomically — concurrent subscriptions exceeding remaining capacity must not all succeed.” |
| Actual | Five parallel subscribes of 400 against `totalSize=1000` accepted **2000** total quantity. |
| Severity | High |
| Evidence | Test `does not allow concurrent subscriptions to exceed totalSize`. |
| Repro | OPEN bond size 1000; `Promise.all` five users each qty 400; sum accepted quantities > 1000. |

---

## DEF-005 — Oversubscription allocation off-by-one vs documented floor formula

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §7: `floor(their_quantity / total_subscribed × totalSize)` |
| Actual | For 40k/30k/50k on size 100k (total subscribed 120k), INV-001 received **33334** instead of **33333**. |
| Severity | Medium |
| Evidence | Test `proportionally allocates when oversubscribed`. Likely binary floating-point intermediate (`quantity/total*size`) before truncating. |
| Repro | Subscribe 40000/30000/50000 as INV-001/002/003; advance past close; compare portfolio `allocated_quantity` to `Math.floor(qty/120000*100000)`. |

---

## DEF-006 — API v2 `terms.face_value` is snake_case and numeric

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §11: v2 uses **camelCase**, nested structures, **string amounts**. |
| Actual | `GET /api/v2/bonds/{id}` returns `terms.face_value` (snake_case) as a **number** (e.g. `1000`), while sibling fields use camelCase (`couponRate`, `maturityDate`). |
| Severity | Medium |
| Evidence | Tests `v2 uses camelCase for monetary term fields` and `v2 amounts should be strings`. |
| Repro | Create any bond; inspect `/api/v2/bonds/{id}` → `terms`. |

---

## DEF-007 — Duplicate SFTP file names can be reprocessed

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §5: “Duplicate file names are rejected (not reprocessed).” |
| Actual | Overwriting an already-ingested `BONDS_*.csv` with a new valid ISIN often creates a second bond (`bond_name: "Second Upload Same Name"` observed). Behavior can appear timing-sensitive depending on watcher polls. |
| Severity | Medium |
| Evidence | Test `rejects duplicate file names (does not reprocess)` (intermittently fails with isin2 present). |
| Repro | Write `BONDS_YYYYMMDD_NNN.csv` with ISIN A; wait for ingest; overwrite same path with ISIN B; wait ≥5s; check `GET /api/v1/bonds` for ISIN B. |

---

## DEF-008 — Bond stays PENDING on book-open day until a later advance

| Field | Detail |
|-------|--------|
| Spec | PRODUCT §3: `OPEN` when “Business date is within book window.” |
| Actual | Bond uploaded with `bookOpenDate` equal to current business date remains `PENDING` until `advance-date` moves to a later day (then becomes OPEN even mid-window). Subscriptions fail with “Bond is not open” on the open day itself. |
| Severity | Medium |
| Evidence | Exploratory: ISIN `MYTST2607211` on BD `2026-07-21` with open `2026-07-21` stayed PENDING; after advance to `2026-07-22` became OPEN. |
| Repro | Reset; upload CSV with `bookOpenDate` = current BD; list bond; attempt subscribe before any advance. |
| Note | May be intentional if transitions run only inside advance-date hooks; still conflicts with the status definition as written. |

---

## DEF-009 — Portfolio `total_coupon_received` duplicated across an investor’s subscriptions

| Field | Detail |
|-------|--------|
| Spec | Portfolio should reflect per-subscription economics. |
| Actual | When an investor has multiple subscriptions on one bond (see DEF-002), each portfolio row shows the **same** `total_coupon_received` (sum across subscriptions), not a per-row total. |
| Severity | Low |
| Evidence | Exploratory portfolio for INV-001 with two allocations on bond 14 both showed `16695.0`. |
| Repro | Trigger DEF-002; allocate; pay coupons; `GET /api/v1/portfolio`. |

---

## Summary

| ID | Severity | Area |
|----|----------|------|
| DEF-001 | High | Coupons / calendar |
| DEF-002 | High | Subscriptions |
| DEF-003 | High | Subscriptions |
| DEF-004 | High | Capacity / concurrency |
| DEF-005 | Medium | Allocation math |
| DEF-006 | Medium | API v2 contract |
| DEF-007 | Medium | SFTP |
| DEF-008 | Medium | Lifecycle / status |
| DEF-009 | Low | Portfolio reporting |
