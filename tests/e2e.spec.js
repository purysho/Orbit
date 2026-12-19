import { test, expect } from '@playwright/test';

test('demo → generate → present → finish flow', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Orbit' })).toBeVisible();
  await page.getByRole('button', { name: /Load the demo|加载示范/ }).first().click();
  await page.getByRole('button', { name: /Configure|设置/ }).last().click();
  await page.getByRole('button', { name: /Generate|生成/ }).click();
  await expect(page.getByRole('button', { name: /Start presenting|开始展示/ })).toBeVisible();
  await page.getByRole('button', { name: /Start presenting|开始展示/ }).click();
  await page.getByRole('button', { name: /Start|开始/, exact: false }).first().click();
  await expect(page.locator('#present-clock')).toBeVisible();
  await page.getByRole('button', { name: /Finish|完成/ }).click();
  await expect(page.getByText(/Session summary|课程小结/)).toBeVisible();
});

test('Chinese language toggle', async ({ page }) => {
  await page.goto('./');
  await page.selectOption('#langSel', 'zh-Hans');
  await expect(page.getByText('开始课程')).toBeVisible();
});
