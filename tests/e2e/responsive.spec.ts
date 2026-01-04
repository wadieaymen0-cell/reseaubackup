import { test, expect, devices } from '@playwright/test';

const viewports = [
  { name: 'Mobile Small', width: 375, height: 667 }, // iPhone SE
  { name: 'Mobile Medium', width: 390, height: 844 }, // iPhone 12
  { name: 'Mobile Large', width: 428, height: 926 }, // iPhone 14 Pro Max
  { name: 'Tablet', width: 768, height: 1024 }, // iPad
  { name: 'Tablet Large', width: 1024, height: 1366 }, // iPad Pro
  { name: 'Desktop', width: 1920, height: 1080 }, // Full HD
  { name: 'Desktop Large', width: 2560, height: 1440 }, // 2K
];

test.describe('Responsive Design', () => {
  for (const viewport of viewports) {
    test(`renders correctly on ${viewport.name} (${viewport.width}x${viewport.height})`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      
      // Test homepage
      await page.goto('/');
      await expect(page).toHaveScreenshot(`homepage-${viewport.name.toLowerCase().replace(/\s+/g, '-')}.png`);
      
      // Check for horizontal overflow
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = viewport.width;
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10); // Allow small margin
    });
  }

  test('no horizontal overflow on feed page', async ({ page }) => {
    // Sign in first
    await page.goto('/sign-in');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    await page.waitForURL('/feed');
    
    // Test on mobile
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/feed');
    
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(385); // Allow small margin
  });

  test('navigation menu works on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    
    // Open mobile menu
    await page.click('button[aria-label*="Menu"]');
    
    // Verify menu is visible
    await expect(page.locator('nav')).toBeVisible();
    
    // Close menu
    await page.click('button[aria-label*="Close"]');
    
    // Verify menu is hidden
    await expect(page.locator('nav')).not.toBeVisible();
  });

  test('modals fit on screen on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Sign in
    await page.goto('/sign-in');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    await page.waitForURL('/feed');
    
    // Open a modal (adjust based on your app)
    await page.click('button:has-text("Create Post")');
    
    // Check modal is visible and fits
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();
    
    const modalBox = await modal.boundingBox();
    expect(modalBox?.width).toBeLessThanOrEqual(375);
    expect(modalBox?.height).toBeLessThanOrEqual(667);
  });

  test('touch targets are at least 44px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    
    // Get all buttons
    const buttons = await page.locator('button').all();
    
    for (const button of buttons) {
      const box = await button.boundingBox();
      if (box) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }
  });
});

