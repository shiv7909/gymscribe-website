import "server-only";
import { SUPABASE_URL } from "@/lib/env";
import { storageRef } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/server";

const ONE_HOUR = 3600;

/** Maps stored links to links the browser can load. Files that can't be read are left out. */
export async function signUrls(urls: (string | null | undefined)[]) {
  const supabase = await getSupabase();
  const byBucket = new Map<string, Map<string, string>>();
  for (const url of urls) {
    const ref = storageRef(url, SUPABASE_URL);
    if (!url || !ref) continue;
    if (!byBucket.has(ref.bucket)) byBucket.set(ref.bucket, new Map());
    byBucket.get(ref.bucket)!.set(ref.path, url);
  }

  const signed = new Map<string, string>();
  await Promise.all(
    [...byBucket].map(async ([bucket, paths]) => {
      const { data } = await supabase.storage
        .from(bucket)
        .createSignedUrls([...paths.keys()], ONE_HOUR);
      data?.forEach((item) => {
        const original = item.path && paths.get(item.path);
        if (original && item.signedUrl) signed.set(original, item.signedUrl);
      });
    }),
  );
  return signed;
}

export async function signUrl(url: string | null | undefined) {
  return url ? ((await signUrls([url])).get(url) ?? null) : null;
}
