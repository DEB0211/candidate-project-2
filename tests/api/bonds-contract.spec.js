import { describe, it, expect, beforeAll } from 'vitest';
import {
  resetSystem,
  getBusinessDate,
  listBondsV1,
  getBondV1,
  listBondsV2,
  getBondV2,
} from '../helpers/api.js';
import { createBondViaSftp } from '../helpers/sftp.js';

describe('Bonds API — v1 & v2 contract', () => {
  let bond;
  let businessDate;

  beforeAll(async () => {
    await resetSystem();
    businessDate = await getBusinessDate();
    ({ bond } = await createBondViaSftp(businessDate, {
      fields: {
        issuerName: 'Contract Corp',
        bondName: 'Contract Notes',
        faceValue: '1000.00',
        couponRate: '0.0005',
        totalSize: 250000,
      },
    }));
  });

  it('v1 list returns snake_case flat bond objects', async () => {
    const bonds = await listBondsV1();
    expect(Array.isArray(bonds)).toBe(true);
    const found = bonds.find((b) => b.id === bond.id);
    expect(found).toBeTruthy();
    expect(found).toHaveProperty('issuer_name');
    expect(found).toHaveProperty('bond_name');
    expect(found).toHaveProperty('face_value');
    expect(found).toHaveProperty('coupon_rate');
    expect(found).toHaveProperty('book_open_date');
    expect(found).toHaveProperty('book_close_date');
    expect(found).toHaveProperty('total_size');
    expect(found).toHaveProperty('available_size');
    expect(found).toHaveProperty('status');
  });

  it('v1 detail returns the same bond by id', async () => {
    const { status, data } = await getBondV1(bond.id);
    expect(status).toBe(200);
    expect(data.isin).toBe(bond.isin);
    expect(data.status).toBe('PENDING');
  });

  it('v2 list wraps data in { data, total } with camelCase fields', async () => {
    const { status, data } = await listBondsV2();
    expect(status).toBe(200);
    expect(data).toHaveProperty('data');
    expect(data).toHaveProperty('total');
    const found = data.data.find((b) => b.id === bond.id);
    expect(found).toBeTruthy();
    expect(found).toHaveProperty('issuerName');
    expect(found).toHaveProperty('bondName');
    expect(found).toHaveProperty('terms');
    expect(found).toHaveProperty('book');
    expect(found.book).toHaveProperty('totalSize');
    expect(found.book).toHaveProperty('openDate');
  });

  it('v2 uses camelCase for monetary term fields (PRODUCT §11)', async () => {
    const { data } = await getBondV2(bond.id);
    // PRODUCT: v2 uses camelCase — faceValue expected, not face_value
    expect(data.terms).toHaveProperty('faceValue');
    expect(data.terms).not.toHaveProperty('face_value');
  });

  it('v2 amounts should be strings per PRODUCT §11', async () => {
    const { data } = await getBondV2(bond.id);
    const face = data.terms.faceValue ?? data.terms.face_value;
    expect(typeof face).toBe('string');
  });
});
