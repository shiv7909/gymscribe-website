"use client";

import { useCallback, useEffect, type ReactNode } from "react";
import useSWR, { SWRConfig, useSWRConfig, type ScopedMutator } from "swr";
import { loaders, loadMember, type DataFor, type DataKey } from "@/lib/app-data";
import { forgetPhotos, knownLinks, signPhotos } from "@/lib/signed-photos";

/**
 * Keeps what was read for as long as the signed-in pages are open. A page opened before shows at once and is
 * read again behind it. Signing out leaves these pages, which throws everything away.
 */
export function AppData({ children }: { children: ReactNode }) {
  useEffect(() => forgetPhotos, []);
  return (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 5000, focusThrottleInterval: 30_000, errorRetryCount: 3 }}>
      <ReadAhead />
      {children}
    </SWRConfig>
  );
}

/** Reads one list again and puts it in place of the old one. */
const read = (mutate: ScopedMutator, key: DataKey) => mutate<unknown>(key, loaders[key](), { revalidate: false });

const AHEAD: DataKey[] = ["dashboard", "members", "expiring", "plans", "pending", "leftPending", "left", "training"];

/** Once the first page has what it needs, reads the other lists, so opening them doesn't wait. */
function ReadAhead() {
  const { cache, mutate } = useSWRConfig();
  const { data: gym } = useData("status");
  const ready = !!gym?.has_profile;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      for (const key of AHEAD) {
        const state = cache.get(key);
        if (state?.data === undefined && !state?.isValidating) void read(mutate, key).catch(() => {});
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [ready, cache, mutate]);
  return null;
}

export const useData = <K extends DataKey>(key: K) =>
  useSWR<DataFor<K>, Error>(key, () => loaders[key]() as Promise<DataFor<K>>);

const memberKey = (id: string) => `member:${id}`;
export const useMember = (id: string) => useSWR(memberKey(id), () => loadMember(id));

/** Starts reading a member while the finger is still on their name. */
export function useReadMember() {
  const { cache, mutate } = useSWRConfig();
  return (id: string) => {
    const state = cache.get(memberKey(id));
    if (state?.data === undefined && !state?.isValidating) void mutate(memberKey(id), loadMember(id), { revalidate: false }).catch(() => {});
  };
}

/** Links the browser can load, for photos and logos stored in private folders. */
export function usePhotos(urls: (string | null | undefined)[]) {
  const wanted = [...new Set(urls.filter((url) => !!url))] as string[];
  const { data } = useSWR(wanted.length ? `photos:${wanted.join("|")}` : null, () => signPhotos(wanted), {
    fallbackData: knownLinks(wanted), revalidateIfStale: false, focusThrottleInterval: 50 * 60_000,
  });
  return data ?? new Map<string, string>();
}

const SLOW = 4000;

/**
 * Reads everything on the phone again after a change, so every list is right. `href` is the page that opens
 * next. It waits for that, but not for long: the change itself is already saved.
 */
export function useRefresh() {
  const { cache, mutate } = useSWRConfig();
  return useCallback(async (href?: string) => {
    const next = /^\/members\/([0-9a-f-]{36})/.exec(href ?? window.location.pathname)?.[1];
    const jobs: Promise<unknown>[] = [...cache.keys()].flatMap((key) =>
      Object.hasOwn(loaders, key) ? [read(mutate, key as DataKey)] : [],
    );
    if (next) jobs.push(mutate(memberKey(next), loadMember(next), { revalidate: false }));
    await Promise.race([Promise.allSettled(jobs), new Promise((done) => setTimeout(done, SLOW))]);
  }, [cache, mutate]);
}
