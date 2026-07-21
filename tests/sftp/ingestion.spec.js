import { describe, it, expect, beforeAll } from 'vitest';
import { resetSystem, getBusinessDate, listBondsV1, waitForBondByIsin } from '../helpers/api.js';
import {
  writeBondFile,
  BOND_HEADER,
  bondCsvRow,
  createBondViaSftp,
} from '../helpers/sftp.js';
import { uniqueIsin, uniqueFileName, bondSchedule, addDays } from '../helpers/dates.js';

describe('SFTP bond ingestion', () => {
  let businessDate;

  beforeAll(async () => {
    await resetSystem();
    businessDate = await getBusinessDate();
  });

  it('ingests a valid CSV and creates a PENDING bond', async () => {
    const { bond, schedule } = await createBondViaSftp(businessDate, {
      fields: { bondName: 'Ingest Happy Path' },
    });
    expect(bond.status).toBe('PENDING');
    expect(bond.book_open_date).toBe(schedule.bookOpenDate);
    expect(bond.book_close_date).toBe(schedule.bookCloseDate);
    expect(bond.maturity_date).toBe(schedule.maturityDate);
  });

  it('rejects duplicate file names (does not reprocess)', async () => {
    const isin1 = uniqueIsin('D1');
    const isin2 = uniqueIsin('D2');
    expect(isin1).not.toBe(isin2);
    const schedule = bondSchedule(businessDate);
    const fileName = uniqueFileName(businessDate);

    writeBondFile(fileName, [
      bondCsvRow({
        isin: isin1,
        bondName: 'First Upload',
        bookOpenDate: schedule.bookOpenDate,
        bookCloseDate: schedule.bookCloseDate,
        maturityDate: schedule.maturityDate,
      }),
    ]);
    await waitForBondByIsin(isin1);

    const beforeCount = (await listBondsV1()).length;

    // Rewrite same file name with a different ISIN — PRODUCT §5: duplicate names rejected
    writeBondFile(fileName, [
      bondCsvRow({
        isin: isin2,
        bondName: 'Second Upload Same Name',
        bookOpenDate: schedule.bookOpenDate,
        bookCloseDate: schedule.bookCloseDate,
        maturityDate: schedule.maturityDate,
      }),
    ]);

    await new Promise((r) => setTimeout(r, 5000));
    const after = await listBondsV1();
    expect(after.find((b) => b.isin === isin2)).toBeUndefined();
    expect(after.length).toBe(beforeCount);
  });

  it('does not create bonds from malformed CSV rows', async () => {
    const badIsin = 'MYBAD' + String(Date.now()).slice(-7); // 12 chars
    const fileName = uniqueFileName(businessDate);
    const pathContent = [
      'isin,issuerName,bondName,currency,faceValue,couponRate',
      `${badIsin},MALFORMED,Missing Fields,MYR,1000.00,0.0005`,
    ].join('\n');
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { SFTP_BONDS_DIR } = await import('../helpers/sftp.js');
    mkdirSync(SFTP_BONDS_DIR, { recursive: true });
    writeFileSync(join(SFTP_BONDS_DIR, fileName), pathContent);

    await new Promise((r) => setTimeout(r, 5000));
    const afterIsins = (await listBondsV1()).map((b) => b.isin);
    expect(afterIsins).not.toContain(badIsin);
  });

  it('rejects duplicate ISIN across bonds', async () => {
    const isin = uniqueIsin('MYUID');
    const schedule = bondSchedule(businessDate);
    writeBondFile(uniqueFileName(businessDate), [
      bondCsvRow({
        isin,
        bondName: 'Original ISIN',
        bookOpenDate: schedule.bookOpenDate,
        bookCloseDate: schedule.bookCloseDate,
        maturityDate: schedule.maturityDate,
      }),
    ]);
    await waitForBondByIsin(isin);

    const beforeCount = (await listBondsV1()).filter((b) => b.isin === isin).length;
    writeBondFile(uniqueFileName(businessDate), [
      bondCsvRow({
        isin,
        bondName: 'Duplicate ISIN',
        bookOpenDate: addDays(schedule.bookOpenDate, 1),
        bookCloseDate: addDays(schedule.bookCloseDate, 1),
        maturityDate: addDays(schedule.maturityDate, 1),
      }),
    ]);
    await new Promise((r) => setTimeout(r, 4000));
    const afterCount = (await listBondsV1()).filter((b) => b.isin === isin).length;
    expect(afterCount).toBe(beforeCount);
  });
});
