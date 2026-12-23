/** Builds an address, leaving out empty values so links stay short. */
export function withParams(path: string, params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, String(value));
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
