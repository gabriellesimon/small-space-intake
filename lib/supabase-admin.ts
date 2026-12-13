import "server-only";
import { createClient } from "@supabase/supabase-js";

// Server-only client. Uses the secret key, so it must never reach the browser.
// The "server-only" import makes the build fail if it ever does.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } }
);
