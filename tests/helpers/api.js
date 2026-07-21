const BASE = process.env.API_BASE_URL || 'http://localhost:8080';

export async function api(method, path, { body, user, headers = {} } = {}) {
  const reqHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (user) {
    reqHeaders['X-User-Id'] = user;
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  return { status: res.status, data, headers: res.headers };
}

export const get = (path, opts) => api('GET', path, opts);
export const post = (path, body, opts = {}) => api('POST', path, { ...opts, body });

export async function getBusinessDate() {
  const { data } = await get('/api/system/date');
  return data.business_date;
}

export async function advanceDate(times = 1) {
  let last;
  for (let i = 0; i < times; i += 1) {
    last = await post('/api/system/advance-date');
  }
  return last;
}

export async function resetSystem() {
  return post('/api/system/reset');
}

export async function listBondsV1() {
  const { data } = await get('/api/v1/bonds');
  return data;
}

export async function getBondV1(id) {
  return get(`/api/v1/bonds/${id}`);
}

export async function getBondV2(id) {
  return get(`/api/v2/bonds/${id}`);
}

export async function listBondsV2() {
  return get('/api/v2/bonds');
}

export async function subscribeV1(bondId, quantity, user) {
  return post(`/api/v1/bonds/${bondId}/subscribe`, { quantity }, { user });
}

export async function subscribeV2(bondId, quantity, user) {
  return post(`/api/v2/bonds/${bondId}/subscribe`, { quantity }, { user });
}

export async function portfolioV1(user) {
  return get('/api/v1/portfolio', { user });
}

export async function couponsV1(user) {
  return get('/api/v1/portfolio/coupons', { user });
}

export async function maturitiesV1(user) {
  return get('/api/v1/portfolio/maturities', { user });
}

export async function portfolioV2(user) {
  return get('/api/v2/portfolio', { user });
}

export async function waitForBondByIsin(isin, { timeoutMs = 30_000, intervalMs = 500 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const bonds = await listBondsV1();
    const found = bonds.find((b) => b.isin === isin);
    if (found) return found;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Bond with ISIN ${isin} not ingested within ${timeoutMs}ms`);
}

export async function advanceUntil(targetDateIso) {
  const target = new Date(`${targetDateIso}T00:00:00`);
  for (let i = 0; i < 120; i += 1) {
    const current = await getBusinessDate();
    if (current >= targetDateIso) return current;
    // also stop if we've passed by calendar compare
    if (new Date(`${current}T00:00:00`) >= target) return current;
    await advanceDate(1);
  }
  throw new Error(`Could not advance business date to ${targetDateIso}`);
}

export { BASE };
