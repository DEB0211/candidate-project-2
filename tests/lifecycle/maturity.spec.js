import { describe, it, expect, beforeAll } from 'vitest';
import {
  resetSystem,
  getBusinessDate,
  advanceUntil,
  subscribeV1,
  getBondV1,
  portfolioV1,
  maturitiesV1,
} from '../helpers/api.js';
import { createBondViaSftp } from '../helpers/sftp.js';
import { addDays, principal, isWeekend, nextBusinessDay } from '../helpers/dates.js';

describe('Maturity', () => {
  it('returns principal faceValue × allocatedQuantity and marks bond MATURED', async () => {
    await resetSystem();
    const businessDate = await getBusinessDate();
    const { bond, schedule } = await createBondViaSftp(businessDate, {
      fields: {
        totalSize: 50000,
        faceValue: '1000.00',
        couponRate: '0.0005',
        bondName: 'Maturity Bond',
      },
      schedule: { openOffset: 1, bookDays: 1, couponDays: 5 },
    });

    await advanceUntil(schedule.bookOpenDate);
    await subscribeV1(bond.id, 20_000, 'INV-001');
    await advanceUntil(addDays(schedule.bookCloseDate, 1));

    const port = (await portfolioV1('INV-001')).data.find((p) => p.bond_id === bond.id);
    const allocated = port.allocated_quantity;

    let maturityDue = schedule.maturityDate;
    if (isWeekend(maturityDue)) {
      maturityDue = nextBusinessDay(maturityDue);
    }
    await advanceUntil(maturityDue);

    const { data: refreshed } = await getBondV1(bond.id);
    expect(refreshed.status).toBe('MATURED');

    const { data: mats } = await maturitiesV1('INV-001');
    const mat = mats.find((m) => m.bond_id === bond.id);
    expect(mat).toBeTruthy();
    expect(mat.status).toBe('PAID');
    expect(mat.principal_amount).toBe(principal(1000, allocated));
  });
});
