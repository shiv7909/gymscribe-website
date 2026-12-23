/**
 * The database stores photo links in Supabase's "public" form, the same as the
 * mobile app writes, even though the buckets are private. These helpers read
 * the bucket and path back out so a short-lived signed link can be made.
 */
const PREFIX = "/storage/v1/object/public/";

export function storageRef(url: string | null | undefined, base: string) {
  if (!url?.startsWith(base + PREFIX)) return null;
  const rest = decodeURIComponent(url.slice(base.length + PREFIX.length).split("?")[0]);
  const slash = rest.indexOf("/");
  if (slash < 1 || slash === rest.length - 1) return null;
  return { bucket: rest.slice(0, slash), path: rest.slice(slash + 1) };
}

/** True when the link points at a file inside this gym's own folder. */
export function isOwnFile(url: string, base: string, bucket: string, gymId: string) {
  const ref = storageRef(url, base);
  return ref?.bucket === bucket && ref.path.startsWith(`${gymId}/`) && !ref.path.includes("..");
}
