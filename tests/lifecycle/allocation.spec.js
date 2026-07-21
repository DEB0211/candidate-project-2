import { describe, it, expect, beforeAll } from 'vitest';
import {
  resetSystem,
  getBusinessDate,
  advanceUntil,
  subscribeV1,
  getBondV1,
  portfolioV1,
} from '../helpers/api.js';
import { createBondViaSftp } from '../helpers/sftp.js';
import { addDays, proportionalAllocation } from '../helpers/dates.js';

describe('Allocation', () => {
  beforeAll(async () => {
    await resetSystem();
  });

  it('fully allocates when undersubscribed', async () => {
    const businessDate = await getBusinessDate();
    const { bond, schedule } = await createBondViaSftp(businessDate, {
      fields: { totalSize: 100000, bondName: 'Under Sub' },
      schedule: { openOffset: 1, bookDays: 2, couponDays: 6 },
    });
    await advanceUntil(schedule.bookOpenDate);
    await subscribeV1(bond.id, 40_000, 'INV-001');
    await subscribeV1(bond.id, 30_000, 'INV-002');
    await advanceUntil(addDays(schedule.bookCloseDate, 1));

    const { data: refreshed } = await getBondV1(bond.id);
    expect(['CLOSED', 'ALLOCATED']).toContain(refreshed.status);
    // after close day processing should be ALLOCATED
    expect(refreshed.status).toBe('ALLOCATED');

    const p1 = (await portfolioV1('INV-001')).data.find((p) => p.bond_id === bond.id);
    const p2 = (await portfolioV1('INV-002')).data.find((p) => p.bond_id === bond.id);
    expect(p1.allocated_quantity).toBe(40_000);
    expect(p1.status).toBe('ALLOCATED');
    expect(p2.allocated_quantity).toBe(30_000);
    expect(p2.status).toBe('ALLOCATED');
  });

  it('proportionally allocates when oversubscribed (PRODUCT §7)', async () => {
    await resetSystem();
    const businessDate = await getBusinessDate();
    const totalSize = 100_000;
    const { bond, schedule } = await createBondViaSftp(businessDate, {
      fields: { totalSize, bondName: 'Over Sub', faceValue: '1000.00', couponRate: '0.0005' },
      schedule: { openOffset: 1, bookDays: 2, couponDays: 6 },
    });
    await advanceUntil(schedule.bookOpenDate);

    const orders = [
      { user: 'INV-001', qty: 40_000 },
      { user: 'INV-002', qty: 30_000 },
      { user: 'INV-003', qty: 50_000 },
    ];
    for (const o of orders) {
      const res = await subscribeV1(bond.id, o.qty, o.user);
      expect(res.status).toBe(200);
    }

    const totalSubscribed = orders.reduce((s, o) => s + o.qty, 0);
    await advanceUntil(addDays(schedule.bookCloseDate, 1));

    const { data: refreshed } = await getBondV1(bond.id);
    expect(refreshed.status).toBe('ALLOCATED');

    for (const o of orders) {
      const expected = proportionalAllocation(o.qty, totalSubscribed, totalSize);
      const row = (await portfolioV1(o.user)).data.find((p) => p.bond_id === bond.id);
      expect(row.allocated_quantity).toBe(expected);
      expect(row.status).toBe(expected === 0 ? 'REJECTED' : 'ALLOCATED');
    }
  });
});
