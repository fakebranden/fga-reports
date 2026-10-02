import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, safeNext, sessionCookieOptions, signSessionToken, verifyMagicToken } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const magic = await verifyMagicToken(token);
  if (!magic) {
    const url = new URL("/login", req.url);
    url.searchParams.set("error", "expired");
    url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }
  const res = NextResponse.redirect(new URL(next, req.url));
  res.cookies.set(SESSION_COOKIE, await signSessionToken(magic.email), sessionCookieOptions);
  return res;
}
