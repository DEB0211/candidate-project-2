import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { uniqueFileName, uniqueIsin, bondSchedule } from './dates.js';
import { waitForBondByIsin } from './api.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '../..');
export const SFTP_BONDS_DIR = join(ROOT, 'sftp/upload/bonds');

export function bondCsvRow({
  isin,
  issuerName = 'QA Issuer',
  bondName = 'QA Bond',
  currency = 'MYR',
  faceValue = '1000.00',
  couponRate = '0.0005',
  maturityDate,
  totalSize = 100000,
  bookOpenDate,
  bookCloseDate,
}) {
  return [
    isin,
    issuerName,
    bondName,
    currency,
    faceValue,
    couponRate,
    maturityDate,
    totalSize,
    bookOpenDate,
    bookCloseDate,
  ].join(',');
}

export const BOND_HEADER =
  'isin,issuerName,bondName,currency,faceValue,couponRate,maturityDate,totalSize,bookOpenDate,bookCloseDate';

export function writeBondFile(fileName, rows) {
  mkdirSync(SFTP_BONDS_DIR, { recursive: true });
  const body = [BOND_HEADER, ...rows].join('\n') + '\n';
  const path = join(SFTP_BONDS_DIR, fileName);
  writeFileSync(path, body, 'utf8');
  return path;
}

export function fileExists(fileName) {
  return existsSync(join(SFTP_BONDS_DIR, fileName));
}

/**
 * Create and wait for a bond relative to current business date.
 * Returns { bond, isin, schedule, fileName }
 */
export async function createBondViaSftp(businessDate, overrides = {}) {
  const schedule = bondSchedule(businessDate, overrides.schedule || {});
  const isin = overrides.isin || uniqueIsin();
  const fileName = overrides.fileName || uniqueFileName(businessDate);
  const row = bondCsvRow({
    isin,
    bookOpenDate: schedule.bookOpenDate,
    bookCloseDate: schedule.bookCloseDate,
    maturityDate: schedule.maturityDate,
    ...overrides.fields,
  });
  writeBondFile(fileName, [row]);
  const bond = await waitForBondByIsin(isin);
  return { bond, isin, schedule, fileName };
}
