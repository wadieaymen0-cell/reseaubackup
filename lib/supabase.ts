import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization - only create client when env vars are available
let supabaseInstance: SupabaseClient | null = null;

function createSupabaseClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  return createClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
        storageKey: 'reseautageclub-auth',
        flowType: 'pkce',
      },
      global: {
        headers: {
          'X-Client-Info': 'reseautageclub-web',
          'apikey': supabaseAnonKey,
        },
      },
      db: {
        schema: 'public',
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    }
  );
}

// Create a proxy that lazily initializes the client on first use
// This ensures env vars are read at runtime, not build time
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(target, prop) {
    // Try to get/create the real client
    if (!supabaseInstance) {
      supabaseInstance = createSupabaseClient();
    }
    
    if (supabaseInstance) {
      const value = (supabaseInstance as any)[prop];
      if (typeof value === 'function') {
        return value.bind(supabaseInstance);
      }
      return value;
    }
    
    // If still no client (missing env vars), return mock functions
    if (prop === 'auth') {
      return {
        getSession: async () => ({ data: { session: null }, error: new Error('Not configured') }),
        getUser: async () => ({ data: { user: null }, error: new Error('Not configured') }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        signOut: async () => ({ error: null }),
        signInWithPassword: async () => ({ data: { user: null, session: null }, error: new Error('Not configured') }),
        signUp: async () => ({ data: { user: null, session: null }, error: new Error('Not configured') }),
      };
    }
    
    if (prop === 'from') {
      return () => ({
        select: () => ({ data: null, error: new Error('Not configured'), then: (cb: any) => cb({ data: null, error: new Error('Not configured') }) }),
        insert: () => ({ data: null, error: new Error('Not configured') }),
        update: () => ({ data: null, error: new Error('Not configured') }),
        delete: () => ({ data: null, error: new Error('Not configured') }),
      });
    }
    
    if (prop === 'channel') {
      return () => ({
        on: function() { return this; },
        subscribe: () => {},
        unsubscribe: () => {},
      });
    }
    
    if (prop === 'storage') {
      return {
        from: () => ({
          getPublicUrl: () => ({ data: { publicUrl: '' } }),
          createSignedUrl: async () => ({ data: null, error: new Error('Not configured') }),
        }),
      };
    }
    
    return undefined;
  }
});
