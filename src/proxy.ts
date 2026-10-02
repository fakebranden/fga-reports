// Every page and every API route requires a signed-in @flyinggoatagency.com session, except the sign-in
// screen and the three auth endpoints. Report links from Telegram bounce through /login and come back.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions, signSessionToken, verifySessionToken } from "@/lib/auth";

const PUBLIC_API = new Set(["/api/auth/request", "/api/auth/verify", "/api/auth/logout"]);
const REFRESH_AFTER_SECONDS = 60 * 60; // sliding session: re-sign at most once an hour while in use

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    return session ? NextResponse.redirect(new URL("/", req.url)) : NextResponse.next();
  }
  if (PUBLIC_API.has(pathname)) return NextResponse.next();

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const res = NextResponse.next();
  if (Date.now() / 1000 - session.iat > REFRESH_AFTER_SECONDS) {
    res.cookies.set(SESSION_COOKIE, await signSessionToken(session.email), sessionCookieOptions);
  }
  return res;
}

export const config = {
  // Everything except Next internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)"],
};
