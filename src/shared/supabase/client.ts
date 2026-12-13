import { createClient } from '@supabase/supabase-js';

// Only the publishable key may appear in the frontend. Never put service_role or any secret here.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && publishableKey);

export const supabase = supabaseConfigured
  ? createClient(url!, publishableKey!, { auth: { persistSession: true } })
  : null;
