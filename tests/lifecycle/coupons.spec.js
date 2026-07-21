import { describe, it, expect, beforeAll } from 'vitest';
import {
  resetSystem,
  getBusinessDate,
  advanceUntil,
  advanceDate,
  subscribeV1,
  getBondV1,
  portfolioV1,
  couponsV1,
} from '../helpers/api.js';
import { createBondViaSftp } from '../helpers/sftp.js';
import {
  addDays,
  isWeekend,
  dailyCoupon,
} from '../helpers/dates.js';

describe('Coupon payments', () => {
  let bond;
  let schedule;
  let allocatedQty;

  beforeAll(async () => {
    await resetSystem();
    const businessDate = await getBusinessDate();
    ({ bond, schedule } = await createBondViaSftp(businessDate, {
      fields: {
        totalSize: 100000,
        faceValue: '1000.00',
        couponRate: '0.0005',
        bondName: 'Coupon Bond',
      },
      // longer book so we can land allocation before a known weekday stretch
      schedule: { openOffset: 1, bookDays: 2, couponDays: 10 },
    }));
    await advanceUntil(schedule.bookOpenDate);
    await subscribeV1(bond.id, 10_000, 'INV-001');
    await advanceUntil(addDays(schedule.bookCloseDate, 1));
    const { data } = await getBondV1(bond.id);
    expect(data.status).toBe('ALLOCATED');
    const port = (await portfolioV1('INV-001')).data.find((p) => p.bond_id === bond.id);
    allocatedQty = port.allocated_quantity;
  });

  it('pays daily coupon = faceValue × couponRate × allocatedQuantity', async () => {
    // Advance until a weekday so we assert amount on a business day
    let bd = await getBusinessDate();
    for (let i = 0; i < 5 && isWeekend(bd); i += 1) {
      await advanceDate(1);
      bd = await getBusinessDate();
    }
    if (isWeekend(bd)) {
      // Still weekend after advances — covered by weekend test; skip amount here
      return;
    }

    const { data: coupons } = await couponsV1('INV-001');
    const forBond = coupons.filter((c) => c.bond_id === bond.id && c.payment_date === bd);
    expect(forBond.length).toBeGreaterThanOrEqual(1);
    const expected = dailyCoupon(1000, 0.0005, allocatedQty);
    expect(forBond[0].amount).toBe(expected);
  });

  it('does not pay coupons on weekends (PRODUCT §8)', async () => {
    // Walk forward until we observe a Saturday or Sunday business_date value after advance
    let weekendPayments = [];
    for (let i = 0; i < 14; i += 1) {
      const { data } = await advanceDate(1);
      const bd = data.business_date;
      if (isWeekend(bd)) {
        const { data: coupons } = await couponsV1('INV-001');
        weekendPayments = coupons.filter(
          (c) => c.bond_id === bond.id && c.payment_date === bd,
        );
        expect(weekendPayments).toEqual([]);
        return;
      }
      const refreshed = await getBondV1(bond.id);
      if (refreshed.data.status === 'MATURED') break;
    }
    // If we never hit a weekend before maturity, force check historical coupons
    const { data: all } = await couponsV1('INV-001');
    const weekendOnes = all.filter(
      (c) => c.bond_id === bond.id && isWeekend(c.payment_date),
    );
    expect(weekendOnes).toEqual([]);
  });
});
