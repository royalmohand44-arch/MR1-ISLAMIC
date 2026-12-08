import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockApis } from './mocks.js';

function mockSupabaseAuth(page) {
  let activeUser = {
    id: '00000000-0000-4000-8000-000000000123',
    email: 'muhannd@example.com',
    aud: 'authenticated',
    role: 'authenticated',
    user_metadata: { display_name: 'مهند' },
  };
  let savedState = null;

  return page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request();
    const url = req.url();
    const method = req.method();
    const headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*' };

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers });
    }
    if (url.includes('/auth/v1/signup')) {
      const body = req.postDataJSON() || {};
      const name = body.data?.display_name || 'مستخدم';
      activeUser = {
        ...activeUser,
        email: body.email || activeUser.email,
        user_metadata: { display_name: name },
      };
      return route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify({
          access_token: 'mock-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-refresh-token',
          user: activeUser,
        }),
      });
    }
    if (url.includes('/auth/v1/token')) {
      return route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify({
          access_token: 'mock-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-refresh-token',
          user: activeUser,
        }),
      });
    }
    if (url.includes('/auth/v1/user')) {
      if (method === 'PUT') {
        const body = req.postDataJSON() || {};
        if (body.data?.display_name) activeUser.user_metadata.display_name = body.data.display_name;
      }
      return route.fulfill({ status: 200, headers, body: JSON.stringify(activeUser) });
    }
    if (url.includes('/auth/v1/logout')) {
      return route.fulfill({ status: 204, headers, body: '' });
    }
    if (url.includes('/rest/v1/profiles')) {
      if (method === 'POST' || method === 'PATCH') {
        const body = req.postDataJSON() || {};
        if (body.display_name) activeUser.user_metadata.display_name = body.display_name;
      }
      return route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify({
          id: activeUser.id,
          display_name: activeUser.user_metadata.display_name,
          email: activeUser.email,
          theme: 'dark',
          updated_at: new Date().toISOString(),
        }),
      });
    }
    if (url.includes('/rest/v1/user_state')) {
      if (method === 'POST' || method === 'PATCH') {
        savedState = { ...(req.postDataJSON() || {}), updated_at: new Date().toISOString() };
        return route.fulfill({ status: 200, headers, body: JSON.stringify(savedState) });
      }
      return route.fulfill({ status: 200, headers, body: JSON.stringify(savedState) });
    }
    return route.fulfill({ status: 200, headers, body: '{}' });
  });
}

test('lightweight signup, validation, profile update, guest option, and sign-out work cleanly', async ({ page }) => {
  await mockApis(page);
  await mockSupabaseAuth(page);

  await page.goto('/#/');
  const accountLink = page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الأقسام' });
  await expect(accountLink).toBeVisible();
  await accountLink.click();
  await page.locator('.sections-grid').getByRole('link', { name: 'الحساب' }).click();
  await expect(page).toHaveURL(/#\/account$/);

  // Switch to signup tab and validate Arabic form feedback
  await page.getByRole('tab', { name: 'إنشاء حساب جديد' }).click();
  await page.getByLabel('البريد الإلكتروني').fill('bad-email');
  await page.getByRole('button', { name: 'إنشاء حسابي' }).click();
  await expect(page.getByRole('alert')).toContainText('بريد إلكتروني صحيح');

  await page.getByLabel('البريد الإلكتروني').fill('muhannd@example.com');
  await page.getByLabel('كلمة المرور', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'إنشاء حسابي' }).click();
  await expect(page.getByRole('alert')).toContainText('٦ أحرف');

  // Toggle password visibility
  const passInput = page.getByLabel('كلمة المرور', { exact: true });
  await page.getByRole('button', { name: 'إظهار كلمة المرور' }).click();
  await expect(passInput).toHaveAttribute('type', 'text');

  // Complete lightweight instant signup
  await page.getByLabel('الاسم (اختياري)').fill('مهند');
  await passInput.fill('Secret123');
  await page.getByRole('button', { name: 'إنشاء حسابي' }).click();

  await expect(page.getByRole('heading', { name: 'مهند' })).toBeVisible();
  await expect(page.locator('.account-sync-strip')).toContainText('متزامن مع قاعدة البيانات');

  // Update display name and verify personalized greeting on Home
  await page.getByLabel('الاسم المعروض').fill('مهند محمد');
  await page.getByRole('button', { name: 'حفظ الاسم' }).click();
  await expect(page.getByRole('heading', { name: 'مهند محمد' })).toBeVisible();

  await page.getByRole('link', { name: 'العودة للرئيسية' }).click();
  await expect(page.locator('.welcome-eyebrow')).toContainText('مهند محمد');

  // Sign out cleanly and keep guest mode usable
  await page.goto('/#/account');
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('tab', { name: 'تسجيل الدخول' })).toBeVisible();
  await page.getByRole('button', { name: 'المتابعة كضيف' }).click();
  await expect(page).toHaveURL(/#\/$/);
});

for (const theme of ['dark', 'light']) {
  test(`account page passes WCAG and fits 320px-1440px cleanly in ${theme} mode`, async ({ page }) => {
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    await mockApis(page, { offline: true });
    await mockSupabaseAuth(page);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/#/account');
      await expect(page.locator('.account-grid')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `account overflow at ${width}px (${theme})`).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })), `wcag ${theme} ${width}`).toEqual([]);
    }
  });
}
