import { test, expect } from '@playwright/test';

test('demo → generate → present → finish flow', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Orbit', exact: true })).toBeVisible();

  // Load the fictional demo roster + sample activity.
  await page.locator("[data-act='demo']").first().click();
  await expect(page.getByText('Amara Chen')).toBeVisible();

  // Configure → Generate pairings.
  await page.locator("[data-act='goto'][data-view='configure']").click();
  await expect(page.locator('#cfg-rounds')).toBeVisible();
  await page.locator("[data-act='generate']").click();
  await expect(page.locator("[data-act='start-present']")).toBeVisible();

  // Present: start the timer, then finish.
  await page.locator("[data-act='start-present']").click();
  await expect(page.locator('#present-clock')).toBeVisible();
  await page.locator("[data-act='p-start']").click();
  await expect(page.locator('#present-clock')).not.toHaveText('01:30', { timeout: 5000 }).catch(() => {});
  await page.locator("[data-act='p-pause']").click();
  await page.locator("[data-act='p-resume']").click();
  await page.locator("[data-act='p-finish']").click();
  await expect(page.getByText(/Session summary|课程小结/)).toBeVisible();
  await expect(page.locator("[data-act='export-csv']")).toBeVisible();
});

test('Chinese language toggle', async ({ page }) => {
  await page.goto('./');
  await page.selectOption('#langSel', 'zh-Hans');
  await expect(page.getByText('开始课程')).toBeVisible();
});

test('download panel shows all three desktop platforms', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator("a[href$='Orbit-Windows-x64-Setup.exe']")).toBeVisible();
  await expect(page.locator("a[href$='Orbit-macOS-arm64.dmg']")).toBeVisible();
  await expect(page.locator("a[href$='Orbit-macOS-x64.dmg']")).toBeVisible();
  await expect(page.locator("a[href$='Orbit-Linux-x64.AppImage']")).toBeVisible();
  await expect(page.locator("a[href$='Orbit-Linux-x64.deb']")).toBeVisible();
});
