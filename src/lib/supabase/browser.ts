import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** For sign-in and for uploading files straight to storage. */
export const getBrowserSupabase = () =>
  createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
