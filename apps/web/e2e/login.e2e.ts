import { expect, test } from '@playwright/test';

const demoEmail = process.env.GYMM_E2E_EMAIL;
const demoPassword = process.env.GYMM_E2E_PASSWORD;

async function signIn(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(demoEmail!);
  await page.getByLabel('Password').fill(demoPassword!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test('login screen is available and labelled for keyboard and browser use', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toHaveAttribute('type', 'email');
  await expect(page.getByLabel('Password')).toHaveAttribute('type', 'password');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
});

test('configured demo account can sign in and open the dashboard', async ({ page }) => {
  test.skip(
    !demoEmail || !demoPassword,
    'Set GYMM_E2E_EMAIL and GYMM_E2E_PASSWORD after seeding a local database.'
  );

  await signIn(page);
  await expect(page.getByRole('heading', { name: /welcome/i })).toBeVisible();
});

test('seeded admin can open the API-backed management areas', async ({ page }) => {
  test.skip(
    !demoEmail || !demoPassword,
    'Set GYMM_E2E_EMAIL and GYMM_E2E_PASSWORD after seeding a local database.'
  );
  await signIn(page);

  const areas = [
    ['subscriptions', 'Subscriptions'],
    ['invoices', 'Invoices'],
    ['enquiries', 'Enquiries'],
    ['follow-ups', 'Follow-ups'],
    ['expenses', 'Expenses'],
    ['attendance', 'Member attendance'],
    ['staff-attendance', 'Staff attendance'],
    ['staff-leaves', 'Staff leave requests'],
    ['staff-activities', 'Staff activity log'],
    ['communication-templates', 'Communication templates'],
    ['communication-deliveries', 'Communication deliveries'],
    ['users', 'Staff accounts'],
    ['roles', 'Roles'],
    ['permissions', 'Permissions'],
    ['settings', 'Settings'],
  ] as const;

  for (const [slug, heading] of areas) {
    await page.goto(`/manage/${slug}`);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByText('Could not load records.')).toHaveCount(0);
    await expect(
      page
        .locator('table, form')
        .first()
        .or(page.getByText(/^No .* found\.$/))
    ).toBeVisible();
  }
});

test('member profile shows subscription and attendance history', async ({ page }) => {
  test.skip(
    !demoEmail || !demoPassword,
    'Set GYMM_E2E_EMAIL and GYMM_E2E_PASSWORD after seeding a local database.'
  );
  await signIn(page);
  await page.goto('/members');
  await page.getByRole('link', { name: 'View' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /subscriptions/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /attendance history/i })).toBeVisible();
});

test('admin can create and remove an expense through the web app and API', async ({ page }) => {
  test.skip(
    !demoEmail || !demoPassword,
    'Set GYMM_E2E_EMAIL and GYMM_E2E_PASSWORD after seeding a local database.'
  );
  await signIn(page);
  await page.goto('/manage/expenses/new');

  const expenseName = `Playwright expense ${Date.now()}`;
  await page.getByLabel('Name *').fill(expenseName);
  await page.getByLabel('Amount *').fill('12.50');
  await page.getByLabel('Date *').fill(new Date().toISOString().slice(0, 10));
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/manage\/expenses$/);

  const search = page.getByLabel('Search expenses');
  await search.fill(expenseName);
  const row = page.getByRole('row').filter({ hasText: expenseName });
  await expect(row).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await row.getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);
});

test('super admin can create a staff account with a role assignment', async ({ page }) => {
  test.skip(
    !demoEmail || !demoPassword,
    'Set GYMM_E2E_EMAIL and GYMM_E2E_PASSWORD after seeding a local database.'
  );
  await signIn(page);
  await page.goto('/manage/users/new');

  const email = `playwright-${Date.now()}@example.test`;
  await page.getByLabel('Name *').fill('Playwright staff user');
  await page.getByLabel('Email *').fill(email);
  await page.getByLabel('Password *').fill('Local-test-password-123');
  await page.getByLabel('Roles').selectOption({ label: 'staff' });
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page).toHaveURL(/\/manage\/users$/);
  await page.getByLabel('Search Staff accounts').fill(email);
  const row = page.getByRole('row').filter({ hasText: email });
  await expect(row).toBeVisible();
  await row.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('Roles').locator('option:checked')).toContainText('staff');

  await page.goto('/manage/users');
  await page.getByLabel('Search Staff accounts').fill(email);
  const createdUser = page.getByRole('row').filter({ hasText: email });
  page.once('dialog', dialog => dialog.accept());
  await createdUser.getByRole('button', { name: 'Delete' }).click();
  await expect(createdUser).toHaveCount(0);
});
