import { test, expect } from '@playwright/test';

test.describe('Posts', () => {
  test.beforeEach(async ({ page }) => {
    // Sign in before each test
    await page.goto('/sign-in');
    await page.waitForSelector('#email', { timeout: 5000 });
    await page.fill('#email', 'test@example.com');
    await page.fill('#password', 'TestPassword123!');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(feed|profile\/setup)/, { timeout: 15000 });
    
    // Navigate to feed if needed
    if (page.url().includes('/profile/setup')) {
      await page.goto('/feed');
      await page.waitForLoadState('networkidle');
    }
  });

  test('creates text post successfully', async ({ page }) => {
    // Navigate to feed
    await page.goto('/feed');
    
    // Click create post button or open composer
    await page.click('button:has-text("Create Post")');
    
    // Fill in post content
    await page.fill('textarea[name="content"]', 'This is a test post');
    
    // Submit post
    await page.click('button:has-text("Post")');
    
    // Wait for post to appear in feed
    await expect(page.locator('text=This is a test post')).toBeVisible({ timeout: 10000 });
  });

  test('creates post with image', async ({ page }) => {
    await page.goto('/feed');
    
    await page.click('button:has-text("Create Post")');
    
    // Fill in content
    await page.fill('textarea[name="content"]', 'Post with image');
    
    // Upload image (adjust selector based on your implementation)
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles('path/to/test-image.jpg');
    
    // Wait for image to upload
    await page.waitForSelector('img[alt="Uploaded image"]', { timeout: 10000 });
    
    // Submit post
    await page.click('button:has-text("Post")');
    
    // Verify post appears with image
    await expect(page.locator('text=Post with image')).toBeVisible();
    await expect(page.locator('img[alt="Uploaded image"]')).toBeVisible();
  });

  test('likes a post', async ({ page }) => {
    await page.goto('/feed');
    
    // Find a post and click like button
    const likeButton = page.locator('button[aria-label*="Like"]').nth(0);
    await likeButton.click();
    
    // Verify like count increases or button state changes
    await expect(likeButton).toHaveAttribute('aria-pressed', 'true');
  });

  test('comments on a post', async ({ page }) => {
    await page.goto('/feed');
    
    // Click comment button on first post
    await page.locator('button[aria-label*="Comment"]').first().click();
    
    // Fill in comment
    await page.fill('textarea[name="comment"]', 'This is a test comment');
    
    // Submit comment
    await page.click('button:has-text("Comment")');
    
    // Verify comment appears
    await expect(page.locator('text=This is a test comment')).toBeVisible();
  });

  test('validates post length', async ({ page }) => {
    await page.goto('/feed');
    
    await page.click('button:has-text("Create Post")');
    
    // Try to create post with very long content
    const longContent = 'a'.repeat(10001); // Assuming 10000 char limit
    await page.fill('textarea[name="content"]', longContent);
    
    // Try to submit
    await page.click('button:has-text("Post")');
    
    // Should show validation error
    await expect(page.locator('text=/character.*limit/i')).toBeVisible();
  });

  test('edits own post', async ({ page }) => {
    await page.goto('/feed');
    
    // Find own post and click edit
    await page.locator('button[aria-label*="Edit"]').first().click();
    
    // Update content
    await page.fill('textarea[name="content"]', 'Updated post content');
    
    // Save changes
    await page.click('button:has-text("Save")');
    
    // Verify update
    await expect(page.locator('text=Updated post content')).toBeVisible();
  });

  test('deletes own post', async ({ page }) => {
    await page.goto('/feed');
    
    // Find own post and click delete
    await page.locator('button[aria-label*="Delete"]').first().click();
    
    // Confirm deletion
    await page.click('button:has-text("Delete")');
    
    // Verify post is removed
    await expect(page.locator('text=Post content')).not.toBeVisible();
  });
});

