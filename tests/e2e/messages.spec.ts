import { test, expect } from '@playwright/test';

test.describe('Messaging', () => {
  test.beforeEach(async ({ page }) => {
    // Sign in before each test
    await page.goto('/sign-in');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    await page.waitForURL('/feed');
  });

  test('sends text message', async ({ page }) => {
    await page.goto('/messages');
    
    // Select a conversation or start new one
    await page.click('text=New Message');
    
    // Select recipient (adjust based on your UI)
    await page.fill('input[placeholder*="Search"]', 'recipient@example.com');
    await page.click('text=recipient@example.com');
    
    // Type message
    await page.fill('textarea[name="message"]', 'Hello, this is a test message');
    
    // Send message
    await page.click('button[aria-label*="Send"]');
    
    // Verify message appears
    await expect(page.locator('text=Hello, this is a test message')).toBeVisible();
  });

  test('sends image in message', async ({ page }) => {
    await page.goto('/messages');
    
    // Select conversation
    await page.locator('text=Conversation').first().click();
    
    // Upload image
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles('path/to/test-image.jpg');
    
    // Wait for image to upload
    await page.waitForSelector('img[alt="Uploaded image"]', { timeout: 10000 });
    
    // Send message
    await page.click('button[aria-label*="Send"]');
    
    // Verify image message appears
    await expect(page.locator('img[alt="Uploaded image"]')).toBeVisible();
  });

  test('records and sends audio message', async ({ page, context }) => {
    // Grant microphone permission
    await context.grantPermissions(['microphone']);
    
    await page.goto('/messages');
    
    // Select conversation
    await page.locator('text=Conversation').first().click();
    
    // Click record audio button
    await page.click('button[aria-label*="Record"]');
    
    // Wait for recording to start
    await page.waitForSelector('button[aria-label*="Stop"]', { timeout: 5000 });
    
    // Stop recording after a moment
    await page.waitForTimeout(2000);
    await page.click('button[aria-label*="Stop"]');
    
    // Send audio message
    await page.click('button[aria-label*="Send"]');
    
    // Verify audio message appears
    await expect(page.locator('audio')).toBeVisible();
  });

  test('messages appear in real-time', async ({ browser }) => {
    // Create two browser contexts to simulate two users
    const user1Context = await browser.newContext();
    const user2Context = await browser.newContext();
    
    const user1Page = await user1Context.newPage();
    const user2Page = await user2Context.newPage();
    
    // Sign in as user 1
    await user1Page.goto('/sign-in');
    await user1Page.fill('input[name="email"]', 'user1@example.com');
    await user1Page.fill('input[name="password"]', 'Password123!');
    await user1Page.click('button[type="submit"]');
    await user1Page.waitForURL('/feed');
    
    // Sign in as user 2
    await user2Page.goto('/sign-in');
    await user2Page.fill('input[name="email"]', 'user2@example.com');
    await user2Page.fill('input[name="password"]', 'Password123!');
    await user2Page.click('button[type="submit"]');
    await user2Page.waitForURL('/feed');
    
    // Navigate to messages
    await user1Page.goto('/messages');
    await user2Page.goto('/messages');
    
    // User 1 sends message
    await user1Page.fill('textarea[name="message"]', 'Real-time test message');
    await user1Page.click('button[aria-label*="Send"]');
    
    // User 2 should see message in real-time
    await expect(user2Page.locator('text=Real-time test message')).toBeVisible({ timeout: 10000 });
    
    await user1Context.close();
    await user2Context.close();
  });
});

