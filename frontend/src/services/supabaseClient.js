/**
 * Supabase Client Configuration
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://mrphekabmvdwhxpkinuk.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ycGhla2FibXZkd2h4cGtpbnVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxNDI0NTMsImV4cCI6MjA4NDcxODQ1M30.2qCJ-Q5SfNxDfdf9UQERYDCmUt6o8SOOqKtDT6URUa4';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
    }
});

export default supabase;
