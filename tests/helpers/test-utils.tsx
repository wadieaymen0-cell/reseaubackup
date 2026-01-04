import React from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n-provider';

// Custom render function that includes providers
const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <I18nProvider>
      {children}
    </I18nProvider>
  );
};

const customRender = (
  ui: React.ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) => render(ui, { wrapper: AllTheProviders, ...options });

export * from '@testing-library/react';
export { customRender as render };

// Helper to wait for async operations
export const waitForAsync = () => new Promise(resolve => setTimeout(resolve, 0));

// Helper to create mock user
export const createMockUser = (overrides = {}) => ({
  id: 'test-user-id',
  email: 'test@example.com',
  username: 'testuser',
  full_name: 'Test User',
  avatar_url: null,
  ...overrides,
});

// Helper to create mock post
export const createMockPost = (overrides = {}) => ({
  id: 'test-post-id',
  user_id: 'test-user-id',
  content: 'Test post content',
  created_at: new Date().toISOString(),
  likes_count: 0,
  comments_count: 0,
  ...overrides,
});

