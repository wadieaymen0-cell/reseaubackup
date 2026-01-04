import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to home page before each test
    await page.goto('/');
  });

  test('complete signup flow', async ({ page }) => {
    // Navigate to sign up page
    await page.goto('/sign-up');
    
    // Wait for form to be ready
    await page.waitForSelector('#fullName', { timeout: 5000 });
    
    // Fill in sign up form (using id selectors)
    await page.fill('#fullName', 'Test User');
    await page.fill('#email', `test${Date.now()}@example.com`); // Unique email
    await page.fill('#password', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    
    // Submit form - wait for button to be enabled
    await page.waitForSelector('button[type="submit"]:not([disabled])', { timeout: 5000 });
    await page.click('button[type="submit"]');
    
    // Wait for redirect (either to feed or profile setup)
    await page.waitForURL(/\/(feed|profile\/setup)/, { timeout: 15000 });
    
    // Verify we're redirected
    expect(page.url()).toMatch(/\/(feed|profile\/setup)/);
  });

  test('shows error on invalid email', async ({ page }) => {
    await page.goto('/sign-up');
    
    // Wait for form
    await page.waitForSelector('#email', { timeout: 5000 });
    
    await page.fill('#fullName', 'Test User');
    await page.fill('#email', 'invalid-email');
    await page.fill('#password', 'TestPassword123!');
    await page.fill('#confirmPassword', 'TestPassword123!');
    
    await page.click('button[type="submit"]');
    
    // Check for error message (could be in Alert or form validation)
    await expect(page.locator('[role="alert"], .text-red-500, .text-destructive').first()).toBeVisible({ timeout: 5000 });
  });

  test('shows error on weak password', async ({ page }) => {
    await page.goto('/sign-up');
    
    // Wait for form
    await page.waitForSelector('#password', { timeout: 5000 });
    
    await page.fill('#fullName', 'Test User');
    await page.fill('#email', `test${Date.now()}@example.com`);
    await page.fill('#password', 'weak');
    await page.fill('#confirmPassword', 'weak');
    
    await page.click('button[type="submit"]');
    
    // Check for error message (password minimum length or strength)
    await expect(page.locator('[role="alert"], .text-red-500, .text-destructive').first()).toBeVisible({ timeout: 5000 });
  });

  test('complete signin flow', async ({ page }) => {
    await page.goto('/sign-in');
    
    // Wait for form to be ready
    await page.waitForSelector('#email', { timeout: 5000 });
    
    // Fill in sign in form (using id selectors)
    // Note: This test requires a valid test account to exist
    await page.fill('#email', 'test@example.com');
    await page.fill('#password', 'TestPassword123!');
    
    // Submit form - wait for button to be enabled
    await page.waitForSelector('button[type="submit"]:not([disabled])', { timeout: 5000 });
    await page.click('button[type="submit"]');
    
    // Wait for redirect (either to feed or profile setup)
    await page.waitForURL(/\/(feed|profile\/setup)/, { timeout: 15000 });
    
    // Verify we're redirected
    expect(page.url()).toMatch(/\/(feed|profile\/setup)/);
  });

  test('shows error on wrong password', async ({ page }) => {
    await page.goto('/sign-in');
    
    // Wait for form
    await page.waitForSelector('#email', { timeout: 5000 });
    
    await page.fill('#email', 'test@example.com');
    await page.fill('#password', 'WrongPassword123!');
    
    await page.click('button[type="submit"]');
    
    // Check for error message (could be in Alert)
    await expect(page.locator('[role="alert"], .text-red-500, .text-destructive').first()).toBeVisible({ timeout: 10000 });
  });

  test('protected route redirects to sign-in', async ({ page }) => {
    // Try to access protected route without authentication
    await page.goto('/feed');
    
    // Should redirect to sign-in
    await page.waitForURL('/sign-in', { timeout: 5000 });
    expect(page.url()).toContain('/sign-in');
  });

  test('sign out works correctly', async ({ page }) => {
    // First sign in
    await page.goto('/sign-in');
    await page.waitForSelector('#email', { timeout: 5000 });
    await page.fill('#email', 'test@example.com');
    await page.fill('#password', 'TestPassword123!');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(feed|profile\/setup)/, { timeout: 15000 });
    
    // Navigate to feed if we're on profile setup
    if (page.url().includes('/profile/setup')) {
      await page.goto('/feed');
      await page.waitForLoadState('networkidle');
    }
    
    // Click sign out (could be in user menu or navigation)
    // Try multiple possible selectors
    const signOutButton = page.locator('button:has-text("Sign Out"), button:has-text("Logout"), [aria-label*="Sign Out"], [aria-label*="Logout"]').first();
    if (await signOutButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await signOutButton.click();
    } else {
      // Try opening user menu first
      const userMenu = page.locator('button[aria-label*="User"], button[aria-label*="Menu"], [data-testid="user-menu"]').first();
      if (await userMenu.isVisible({ timeout: 5000 }).catch(() => false)) {
        await userMenu.click();
        await page.waitForTimeout(500);
        await signOutButton.click();
      }
    }
    
    // Should redirect to home or sign-in
    await page.waitForURL(/\/(sign-in|$)/, { timeout: 10000 });
  });
});

