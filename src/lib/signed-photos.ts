import { SUPABASE_URL } from "@/lib/env";
import { storageRef } from "@/lib/storage";
import { getBrowserSupabase } from "@/lib/supabase/browser";

const ONE_HOUR = 3600;
/** Used again for this long, so a picture isn't downloaded twice under two links. */
const KEEP = 50 * 60_000;
const known = new Map<string, { link: string; until: number }>();

/** The links made earlier, or undefined when any of them is missing or about to stop working. */
export function knownLinks(urls: string[]) {
  const links = new Map<string, string>();
  for (const url of urls) {
    const found = known.get(url);
    if (!found || found.until < Date.now()) return undefined;
    links.set(url, found.link);
  }
  return links;
}

/** Maps stored links to links the browser can load. Files that can't be read are left out. */
export async function signPhotos(urls: string[]) {
  const byBucket = new Map<string, Map<string, string>>();
  for (const url of urls) {
    const ref = storageRef(url, SUPABASE_URL);
    if (!ref || knownLinks([url])) continue;
    if (!byBucket.has(ref.bucket)) byBucket.set(ref.bucket, new Map());
    byBucket.get(ref.bucket)!.set(ref.path, url);
  }
  await Promise.all(
    [...byBucket].map(async ([bucket, paths]) => {
      const { data } = await getBrowserSupabase().storage.from(bucket).createSignedUrls([...paths.keys()], ONE_HOUR);
      data?.forEach((item) => {
        const url = item.path && paths.get(item.path);
        if (url && item.signedUrl) known.set(url, { link: item.signedUrl, until: Date.now() + KEEP });
      });
    }),
  );
  return new Map(urls.flatMap((url) => (known.has(url) ? [[url, known.get(url)!.link] as const] : [])));
}

export const forgetPhotos = () => known.clear();
