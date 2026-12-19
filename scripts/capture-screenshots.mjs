// Capture real screenshots of the built app (demo data only) into public/screenshots/.
// Run: npm run build && npm run capture:screenshots
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const server = spawn('node', ['scripts/serve-dist.mjs'], { stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 1200));
await mkdir('public/screenshots', { recursive: true });

const browser = await chromium.launch();
try {
  // Desktop: presentation view
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate('document.fonts.ready');
  await page.locator("[data-act='demo']").first().click();
  await page.screenshot({ path: 'public/screenshots/roster.jpg', type: 'jpeg', quality: 82 });
  await page.locator("[data-act='goto'][data-view='configure']").click();
  await page.locator("[data-act='generate']").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'public/screenshots/preview.jpg', type: 'jpeg', quality: 82 });
  await page.locator("[data-act='start-present']").click();
  await page.locator("[data-act='p-start']").click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'public/screenshots/presentation.jpg', type: 'jpeg', quality: 85 });
  await page.close();

  // Chinese interface
  const zh = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await zh.goto('http://127.0.0.1:4173/');
  await zh.selectOption('#langSel', 'zh-Hans');
  await zh.locator("[data-act='demo']").first().click();
  await zh.waitForTimeout(400);
  await zh.screenshot({ path: 'public/screenshots/chinese.jpg', type: 'jpeg', quality: 82 });
  await zh.close();

  // Phone
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await phone.goto('http://127.0.0.1:4173/');
  await phone.locator("[data-act='demo']").first().click();
  await phone.waitForTimeout(400);
  await phone.screenshot({ path: 'public/screenshots/phone.jpg', type: 'jpeg', quality: 82 });
  await phone.close();
  console.log('screenshots captured');
} finally {
  await browser.close();
  server.kill();
}
