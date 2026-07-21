import { describe, it, expect, beforeAll } from 'vitest';
import {
  get,
  post,
  getBusinessDate,
  advanceDate,
  resetSystem,
} from '../helpers/api.js';

describe('System control API', () => {
  beforeAll(async () => {
    await resetSystem();
  });

  it('GET /api/system/date returns business_date in YYYY-MM-DD', async () => {
    const { status, data } = await get('/api/system/date');
    expect(status).toBe(200);
    expect(data).toHaveProperty('business_date');
    expect(data.business_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('POST /api/system/advance-date advances by one day and returns message', async () => {
    const before = await getBusinessDate();
    const { status, data } = await advanceDate(1);
    expect(status).toBe(200);
    expect(data.business_date).not.toBe(before);
    expect(data.message).toMatch(/Date advanced/i);
  });

  it('POST /api/system/reset restores calendar today', async () => {
    const { status, data } = await resetSystem();
    expect(status).toBe(200);
    expect(data.business_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(data.message).toMatch(/reset/i);
  });
});
