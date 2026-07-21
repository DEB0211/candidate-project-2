import { describe, it, expect, beforeAll } from 'vitest';
import {
  resetSystem,
  getBusinessDate,
  advanceUntil,
  subscribeV1,
  subscribeV2,
  getBondV1,
  portfolioV1,
} from '../helpers/api.js';
import { createBondViaSftp } from '../helpers/sftp.js';
import { addDays } from '../helpers/dates.js';

describe('Subscriptions', () => {
  let businessDate;
  let bond;
  let schedule;

  beforeAll(async () => {
    await resetSystem();
    businessDate = await getBusinessDate();
    ({ bond, schedule } = await createBondViaSftp(businessDate, {
      fields: { totalSize: 100000, bondName: 'Sub Book' },
      schedule: { openOffset: 1, bookDays: 3, couponDays: 7 },
    }));
    await advanceUntil(schedule.bookOpenDate);
    const refreshed = await getBondV1(bond.id);
    bond = refreshed.data;
  });

  it('bond becomes OPEN on book open date after advance-date', async () => {
    expect(bond.status).toBe('OPEN');
  });

  it('accepts a valid subscription via v1 with X-User-Id', async () => {
    const { status, data } = await subscribeV1(bond.id, 10_000, 'INV-001');
    expect(status).toBe(200);
    expect(data.investor_id || data.investorId).toBeTruthy();
    expect(data.quantity).toBe(10_000);
    expect(data.status).toBe('PENDING');
  });

  it('accepts a valid subscription via v2', async () => {
    const { status, data } = await subscribeV2(bond.id, 5_000, 'INV-002');
    expect(status).toBe(200);
    expect(data.quantity).toBe(5_000);
  });

  it('rejects subscription without X-User-Id', async () => {
    const { status } = await subscribeV1(bond.id, 100, undefined);
    expect(status).toBeGreaterThanOrEqual(400);
  });

  it('rejects non-positive quantity', async () => {
    const zero = await subscribeV1(bond.id, 0, 'INV-003');
    const neg = await subscribeV1(bond.id, -1, 'INV-003');
    expect(zero.status).toBeGreaterThanOrEqual(400);
    expect(neg.status).toBeGreaterThanOrEqual(400);
  });

  it('allows only one subscription per investor per bond (PRODUCT §6)', async () => {
    // INV-001 already subscribed above
    const second = await subscribeV1(bond.id, 50, 'INV-001');
    expect(second.status).toBeGreaterThanOrEqual(400);

    const { data: portfolio } = await portfolioV1('INV-001');
    const forBond = (Array.isArray(portfolio) ? portfolio : []).filter(
      (p) => p.bond_id === bond.id,
    );
    expect(forBond.length).toBe(1);
  });

  it('rejects subscription before book opens', async () => {
    await resetSystem();
    businessDate = await getBusinessDate();
    const created = await createBondViaSftp(businessDate, {
      fields: { bondName: 'Still Pending' },
      schedule: { openOffset: 2, bookDays: 2, couponDays: 5 },
    });
    const { status, data } = await subscribeV1(created.bond.id, 100, 'INV-004');
    expect(status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(data)).toMatch(/not open/i);
  });

  it('rejects subscription after book close', async () => {
    await resetSystem();
    businessDate = await getBusinessDate();
    const created = await createBondViaSftp(businessDate, {
      fields: { bondName: 'Will Close', totalSize: 50000 },
      schedule: { openOffset: 1, bookDays: 1, couponDays: 5 },
    });
    await advanceUntil(created.schedule.bookOpenDate);
    await subscribeV1(created.bond.id, 1000, 'INV-005');
    // advance past close
    await advanceUntil(addDays(created.schedule.bookCloseDate, 1));
    const late = await subscribeV1(created.bond.id, 1000, 'INV-004');
    expect(late.status).toBeGreaterThanOrEqual(400);
  });
});
