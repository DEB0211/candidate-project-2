/** Date helpers using Asia/Kuala_Lumpur calendar semantics (YYYY-MM-DD strings). */

export function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso, days) {
  const d = parseDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDate(d);
}

export function dayOfWeek(iso) {
  // 0=Sun ... 6=Sat in UTC calendar for the date string
  return parseDate(iso).getUTCDay();
}

export function isWeekend(iso) {
  const dow = dayOfWeek(iso);
  return dow === 0 || dow === 6;
}

export function nextBusinessDay(iso) {
  let d = addDays(iso, 1);
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}

export function ensureBusinessDay(iso) {
  let d = iso;
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}

/**
 * Build a bond schedule relative to a business date.
 * openOffsetDays: days after BD when book opens (default 1 so bond starts PENDING)
 */
export function bondSchedule(businessDate, { openOffset = 1, bookDays = 2, couponDays = 5 } = {}) {
  const bookOpenDate = addDays(businessDate, openOffset);
  const bookCloseDate = addDays(bookOpenDate, bookDays);
  let maturityDate = addDays(bookCloseDate, couponDays);
  maturityDate = ensureBusinessDay(maturityDate);
  return { bookOpenDate, bookCloseDate, maturityDate };
}

let counter = 0;

/** Unique 12-char alphanumeric ISIN (counter first so uniqueness survives truncation) */
export function uniqueIsin(prefix = 'MY') {
  counter += 1;
  const seq = String(counter).padStart(4, '0');
  const stamp = Date.now().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const raw = `${prefix}${seq}${stamp}`.replace(/[^A-Z0-9]/g, '');
  return raw.slice(0, 12).padEnd(12, '0');
}

export function uniqueFileName(businessDate) {
  counter += 1;
  const n = String((Date.now() + counter) % 1000).padStart(3, '0');
  return `BONDS_${businessDate.replace(/-/g, '')}_${n}.csv`;
}

/** Proportional allocation per PRODUCT.md §7 */
export function proportionalAllocation(quantity, totalSubscribed, totalSize) {
  return Math.floor((quantity / totalSubscribed) * totalSize);
}

/** Daily coupon per PRODUCT.md §8 */
export function dailyCoupon(faceValue, couponRate, allocatedQuantity) {
  // exact decimal via integer cents math where possible
  const face = Number(faceValue);
  const rate = Number(couponRate);
  const qty = Number(allocatedQuantity);
  return Number((face * rate * qty).toFixed(2));
}

export function principal(faceValue, allocatedQuantity) {
  return Number(faceValue) * Number(allocatedQuantity);
}
