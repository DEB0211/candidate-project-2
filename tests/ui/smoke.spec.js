import { test, expect } from '@playwright/test';

test.describe('Investor UI smoke', () => {
  test('loads application shell with brand/title', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/bond|issuance|BIS/i);
    // page should render some primary content
    await expect(page.locator('body')).toBeVisible();
  });

  test('exposes a user switcher for mock investors', async ({ page }) => {
    await page.goto('/');
    const switcher = page.getByText(/INV-00|Alpha Capital|user/i).first();
    await expect(switcher).toBeVisible({ timeout: 15_000 });
  });

  test('shows bond list or empty state from API-backed UI', async ({ page }) => {
    await page.goto('/');
    // Either bond cards/rows or a recognizable empty/loading state
    const content = page.locator('body');
    await expect(content).toContainText(/bond|ISIN|subscribe|portfolio|open|pending/i, {
      timeout: 15_000,
    });
  });
});
