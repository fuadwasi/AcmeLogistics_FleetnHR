import { chromium } from '@playwright/test';
const base = 'https://erp.radiowavehub.com';
const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: base });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});

await page.goto('/sign-in');
await page.fill('#tenantCode', 'ACME');
await page.fill('#email', 'fleet@acme.example');
await page.fill('#password', 'Fleet@12345');
await page.click('[data-testid="sign-in-submit"]');
await page.waitForURL(/\/dashboard/);
await page.goto('/documents');
await page.waitForSelector('[data-testid="documents-table"]');

const row = page.locator('[data-testid="documents-table"] tbody tr', { hasText: 'w4235345234523' });
console.log('matching rows:', await row.count());
const view = row.locator('[data-testid="view-file"]');
console.log('view button:', await view.count());
await view.click();
const frame = page.locator('[data-testid="file-viewer"] iframe');
await frame.waitFor({ state: 'visible', timeout: 15000 });
const src = await frame.getAttribute('src');
console.log(
  'viewer iframe src starts blob:',
  src?.startsWith('blob:'),
  '| src:',
  src?.slice(0, 40),
);
const info = await page.evaluate(async () => {
  const frame = document.querySelector('[data-testid="file-viewer"] iframe');
  const response = await fetch(frame.src);
  const blob = await response.blob();
  return { status: response.status, type: response.headers.get('content-type'), size: blob.size };
});
console.log('blob:', info.status, info.type, info.size + ' bytes');
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
