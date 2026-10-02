"use client";

// Adapted from 21st.dev "Login with Magic Link and SSO" (ephraimduncan/login-06): kept the centered card,
// logo, heading and magic-link field; removed password, SSO and sign-up, which this tool does not offer.
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; email: string } | { kind: "error"; message: string };

export default function FgaLogin({ next, expired }: { next: string; expired: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>(expired ? { kind: "error", message: "That sign-in link has expired. Send a new one." } : { kind: "idle" });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setStatus({ kind: "sending" });
    try {
      const r = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
      });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) setStatus({ kind: "error", message: j.error || "Something went wrong. Please try again." });
      else setStatus({ kind: "sent", email: email.trim().toLowerCase() });
    } catch {
      setStatus({ kind: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm rounded-4xl border-border px-6 py-10 pt-14 shadow-2xs">
        <CardContent>
          <div className="flex flex-col items-center space-y-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://flyinggoatagency.com/wp-content/uploads/2025/11/image.webp" alt="Flying Goat Agency" className="h-12 w-auto" />

            <div className="space-y-2 text-center">
              <h1 className="text-balance font-semibold text-3xl text-foreground">Report Manager</h1>
              <p className="text-pretty text-muted-foreground text-sm">
                Sign in with your @flyinggoatagency.com email.
              </p>
            </div>

            {status.kind === "sent" ? (
              <div role="status" className="w-full space-y-2 rounded-xl border border-input bg-background p-4 text-center">
                <p className="font-medium text-foreground text-sm">Check your inbox</p>
                <p className="text-muted-foreground text-sm">
                  We sent a sign-in link to <span className="text-foreground">{status.email}</span>. It works for 15 minutes.
                </p>
                <Button className="text-sm" variant="link" onClick={() => setStatus({ kind: "idle" })}>
                  Use a different email
                </Button>
              </div>
            ) : (
              <form className="w-full space-y-4" onSubmit={submit} noValidate>
                <label htmlFor="login-email" className="sr-only">Work email</label>
                <Input
                  id="login-email"
                  className="w-full rounded-xl"
                  placeholder="you@flyinggoatagency.com"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={status.kind === "error"}
                  aria-describedby={status.kind === "error" ? "login-error" : undefined}
                />
                <Button className="w-full rounded-xl" size="lg" type="submit" disabled={status.kind === "sending" || !email.trim()}>
                  {status.kind === "sending" ? "Sending link..." : "Send me the magic link"}
                </Button>
                <p id="login-error" role="alert" aria-live="polite" className="min-h-5 text-center text-sm text-primary">
                  {status.kind === "error" ? status.message : ""}
                </p>
              </form>
            )}

            <p className="w-11/12 text-pretty text-center text-muted-foreground text-xs">
              Only Flying Goat Agency team members can access client reports.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
