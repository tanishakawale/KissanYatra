import { createClient } from '@supabase/supabase-js';
import { AppConstants } from '../constants';

export const supabaseConfigured = Boolean(AppConstants.supabaseUrl && AppConstants.supabaseAnonKey);

export const supabase = createClient(
  AppConstants.supabaseUrl || 'http://127.0.0.1:54321',
  AppConstants.supabaseAnonKey || 'local-demo',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
);
