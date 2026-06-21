import { expect, test } from '@playwright/test';

// Drives the real storefront UI in a browser:
// product → create order → pay page → simulate success → see the delivered card.
test('buy flow: order, pay, receive payload', async ({ page }) => {
  await page.goto('/p/sample-card');
  await expect(page.getByRole('button', { name: '创建订单' })).toBeVisible();

  await page.fill('input[name="quantity"]', '1');
  await page.getByRole('button', { name: '创建订单' }).click();

  // now on /pay/[id]
  await expect(page.getByRole('button', { name: '模拟支付成功' })).toBeVisible();
  await page.getByRole('button', { name: '模拟支付成功' }).click();

  // now on /order/[token], delivered — a payload card is shown
  await expect(page.locator('.payload').first()).toBeVisible();
});

test('admin login gate redirects anonymous users', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByText('管理员登录')).toBeVisible();
});
