import { NextResponse } from "next/server";
import { appUrl, isEmployeeEmail, safeNext, signMagicToken } from "@/lib/auth";
import { sendLoginEmail } from "@/lib/ghl-email";

export const runtime = "nodejs";

// Best-effort throttle per instance: 5 link requests per address and 20 per IP per 15 minutes. Serverless
// instances do not share memory, so this slows abuse rather than guaranteeing a global cap; the domain rule
// is what actually limits who can receive a link.
const WINDOW_MS = 15 * 60 * 1000;
const hits = new Map<string, number[]>();
function limited(key: string, max: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; next?: string };
  const email = (body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!isEmployeeEmail(email)) {
    return NextResponse.json({ error: "Only @flyinggoatagency.com email addresses can sign in." }, { status: 403 });
  }
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(`e:${email}`, 5) || limited(`i:${ip}`, 20)) {
    return NextResponse.json({ error: "Too many requests. Please wait a few minutes and try again." }, { status: 429 });
  }
  try {
    const token = await signMagicToken(email);
    const next = safeNext(body.next);
    const link = `${appUrl()}/api/auth/verify?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
    await sendLoginEmail(email, link);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("login link send failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "We could not send the email. Please try again." }, { status: 502 });
  }
}
