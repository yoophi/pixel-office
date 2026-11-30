import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const executablePath = process.env.CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined);
const browser = await chromium.launch({ executablePath, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/office/GeneratedOfficeScene.ts*', async route => {
    await gate;
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + '\nconst originalCreate = GeneratedOfficeScene.prototype.create; GeneratedOfficeScene.prototype.create = function() { window.__testOffice = this; return originalCreate.call(this); };' });
  });
  await page.goto(process.env.OFFICE_TEST_URL || 'http://127.0.0.1:5199/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '에이전트 오피스' }).waitFor();
  await page.evaluate(() => window.postMessage({ channel: 'pixel-office', event: { type: 'agent:upsert', agent: { id: 'early-event-test', name: '초기 수신 검사', status: 'typing', updatedAt: Date.now() } } }, location.origin));
  await page.getByText('초기 수신 검사', { exact: true }).waitFor();
  release();
  await page.waitForFunction(() => window.__testOffice?.characters.has('early-event-test'), undefined, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.__testOffice.characters.size), 1);
  assert.equal(await page.evaluate(() => window.__testOffice.preview), false);
  await page.waitForFunction(() => { const sprite = window.__testOffice.characters.get('early-event-test').sprite; return sprite.visible && sprite.alpha > 0 && sprite.x > 250; }, undefined, { timeout: 15000 });
  if (process.env.OFFICE_TEST_SCREENSHOT) await page.screenshot({ path: process.env.OFFICE_TEST_SCREENSHOT });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__testOffice.characters.get('early-event-test').sprite.visible), true);
  await page.evaluate(() => window.postMessage({ channel: 'pixel-office', event: { type: 'agent:remove', agentId: 'early-event-test' } }, location.origin));
  await page.waitForFunction(() => window.__testOffice.characters.size === 0);
  assert.deepEqual(errors, []);
  console.log('PASS: 초기 이벤트가 실제 활성 씬에 생성되고 리사이즈·제거 후에도 일관성을 유지합니다.');
} finally { await browser.close(); }
