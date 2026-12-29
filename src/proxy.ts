import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { AFTER_SETUP } from "@/lib/safe-next";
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
  if (data?.claims) {
    // Someone new who came for a website sets up their gym first. createGym then brings them back to it.
    if (pathname === "/website") response.cookies.set(AFTER_SETUP, pathname + search, { maxAge: 3600, httpOnly: true, sameSite: "lax" });
    return response;
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  const redirect = NextResponse.redirect(login);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/members/:path*",
    "/renewals/:path*",
    "/plans/:path*",
    "/insights/:path*",
    "/settings/:path*",
    "/website/:path*",
    "/onboarding/:path*",
  ],
};
