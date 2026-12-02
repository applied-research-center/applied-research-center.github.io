
import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://tuwtxghojyodqbruwttz.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_7bDBFZB4VhJ5Wv2RW4wNhQ_Jr-U5bxE";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);
