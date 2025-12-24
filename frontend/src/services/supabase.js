// SUPABASE INTEGRATION DISABLED - NOW USING FIREBASE
// import { createClient } from '@supabase/supabase-js';

// const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
// const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder';

// export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Mock Supabase client for backward compatibility
export const supabase = {
  auth: {
    signInWithPassword: () => Promise.resolve({ data: null, error: new Error('Supabase disabled') }),
    signUp: () => Promise.resolve({ data: null, error: new Error('Supabase disabled') }),
    signOut: () => Promise.resolve({ error: new Error('Supabase disabled') }),
    getUser: () => Promise.resolve({ data: null, error: new Error('Supabase disabled') }),
  },
  from: () => ({
    select: () => Promise.resolve({ data: [], error: null }),
    insert: () => Promise.resolve({ data: null, error: new Error('Supabase disabled') }),
    update: () => Promise.resolve({ data: null, error: new Error('Supabase disabled') }),
  })
};
