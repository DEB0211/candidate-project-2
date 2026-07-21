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
import { addDays } from '../helpers/dates.js';

describe('Capacity & concurrency', () => {
  it('does not allow concurrent subscriptions to exceed totalSize (PRODUCT §6)', async () => {
    await resetSystem();
    const businessDate = await getBusinessDate();
    const totalSize = 1000;
    const { bond, schedule } = await createBondViaSftp(businessDate, {
      fields: { totalSize, bondName: 'Race Bond' },
      schedule: { openOffset: 1, bookDays: 2, couponDays: 5 },
    });
    await advanceUntil(schedule.bookOpenDate);

    const users = ['INV-001', 'INV-002', 'INV-003', 'INV-004', 'INV-005'];
    const results = await Promise.all(
      users.map((u) => subscribeV1(bond.id, 400, u)),
    );

    const accepted = results.filter((r) => r.status >= 200 && r.status < 300);
    const totalAcceptedQty = accepted.reduce((s, r) => s + (r.data?.quantity || 0), 0);
    expect(totalAcceptedQty).toBeLessThanOrEqual(totalSize);

    await advanceUntil(addDays(schedule.bookCloseDate, 1));
    const { data: refreshed } = await getBondV1(bond.id);
    expect(refreshed.status).toBe('ALLOCATED');

    let allocatedSum = 0;
    for (const u of users) {
      const rows = (await portfolioV1(u)).data || [];
      for (const row of rows.filter((p) => p.bond_id === bond.id)) {
        allocatedSum += row.allocated_quantity || 0;
      }
    }
    expect(allocatedSum).toBeLessThanOrEqual(totalSize);
  });
});
