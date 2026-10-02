// Employee-only login for the report editor, modelled on the Gisele employee hub (fga-ai-demo src/lib/auth.ts):
// an emailed magic link (15 min) is exchanged for a signed session cookie (24 h, refreshed while in use).
// Only @flyinggoatagency.com addresses can sign in, and receiving the link is what verifies the address.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "fgarep_session";
export const SESSION_TTL_SECONDS = 24 * 60 * 60;
export const MAGIC_TTL_SECONDS = 15 * 60;
export const EMPLOYEE_DOMAIN = "flyinggoatagency.com";

type MagicPayload = { kind: "magic"; email: string };
export type Session = { kind: "session"; email: string; iat: number };

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET missing or too short (need at least 32 chars)");
  return new TextEncoder().encode(s);
}

// Compare the domain PART: a bare endsWith would accept "x@evil.com@flyinggoatagency.com".
export function isEmployeeEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 && parts[0].length > 0 && parts[1] === EMPLOYEE_DOMAIN;
}

export async function signMagicToken(email: string): Promise<string> {
  return new SignJWT({ kind: "magic", email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAGIC_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifyMagicToken(token: string): Promise<MagicPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.kind !== "magic" || typeof payload.email !== "string") return null;
    if (!isEmployeeEmail(payload.email)) return null;
    return { kind: "magic", email: payload.email };
  } catch {
    return null;
  }
}

export async function signSessionToken(email: string): Promise<string> {
  return new SignJWT({ kind: "session", email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifySessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.kind !== "session" || typeof payload.email !== "string") return null;
    // Re-check the domain on every request so a token can never outlive the rule.
    if (!isEmployeeEmail(payload.email)) return null;
    return { kind: "session", email: payload.email, iat: Number(payload.iat) || 0 };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};

// Only same-site relative paths, never "//host" or a scheme, so ?next= cannot redirect off-site.
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith("/login") || next.startsWith("/api/auth")) return "/";
  return next;
}

// The base URL put into emailed links. Fixed by env, never taken from the request's Host header:
// a spoofed Host would otherwise mail an employee a working login link that points at another site.
export function appUrl(): string {
  return (process.env.APP_URL || "https://fga-reports.vercel.app").replace(/\/+$/, "");
}
