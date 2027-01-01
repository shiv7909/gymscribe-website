import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { AFTER_SETUP, safeNext } from "@/lib/safe-next";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** Keeps the session fresh and sends signed-out visitors to the sign-in page. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items, headers) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  const go = (to: string) => {
    const redirect = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if (pathname === "/login" || pathname === "/start") return data?.claims ? go(safeNext(request.nextUrl.searchParams.get("next"))) : response;
  // Someone new who came for a website sets up their gym first. createGym then brings them back to it.
  // The menu also loads this page ahead of a tap, which doesn't mean anyone came for it.
  const cameForIt = request.headers.get("sec-fetch-dest") !== "empty" || request.nextUrl.searchParams.has("template");
  if (pathname === "/website" && cameForIt) {
    response.cookies.set(AFTER_SETUP, pathname + search, { maxAge: 3600, httpOnly: true, sameSite: "lax" });
  }
  if (data?.claims) return response;

  return go(`/login?next=${encodeURIComponent(pathname + search)}`);
}

export const config = {
  matcher: [
    "/login",
    "/start",
    "/dashboard/:path*",
    "/members/:path*",
    "/renewals/:path*",
    "/training/:path*",
    "/enquiries/:path*",
    "/plans/:path*",
    "/insights/:path*",
    "/settings/:path*",
    "/website/:path*",
    "/onboarding/:path*",
  ],
};
