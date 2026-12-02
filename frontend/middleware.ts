import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Pages that need a signed-in user. */
const PROTECTED = ["/dashboard", "/courses", "/roadmap", "/tutor", "/admin", "/onboarding", "/assessment", "/mentor", "/certificates", "/results", "/account"];
/** Pages a signed-in user has no reason to see. */
const SIGNED_OUT_ONLY = ["/", "/login", "/signup"];

const matches = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || (p !== "/" && path.startsWith(`${p}/`)));

/**
 * Checks the Supabase session on the server before a page renders, so signed-out
 * visitors are sent to log in without a flash of the app, and the session cookie is
 * refreshed when its access token has expired.
 *
 * This is a navigation convenience, not the security boundary: the API verifies the
 * token and the user's roles on every request.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies: { name: string; value: string; options: CookieOptions }[]) => {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getUser() asks Supabase to validate the token (getSession() would trust the cookie).
  const { data, error } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  // If Supabase can't be reached, let the page load; the app shows its own retry screen.
  const unreachable = !!error && !error.status;
  if (unreachable) return response;

  const redirect = (to: string) => {
    const target = NextResponse.redirect(new URL(to, request.url));
    // Keep any refreshed or cleared session cookies on the redirect too.
    response.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
    return target;
  };

  if (!data.user && matches(path, PROTECTED)) {
    const next = path + request.nextUrl.search;
    return redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  if (data.user && matches(path, SIGNED_OUT_ONLY)) return redirect("/dashboard");
  return response;
}

export const config = {
  // Skip Next.js internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|js|json|webmanifest)$).*)"],
};
