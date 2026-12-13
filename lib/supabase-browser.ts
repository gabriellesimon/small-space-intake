import { createClient } from "@supabase/supabase-js";

// Browser client: publishable key only. It can't read the database;
// it's used just to upload photos with one-time signed tokens.
export const supabaseBrowser = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);
