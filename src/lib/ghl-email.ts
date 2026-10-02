// Sends the login email through GHL in FGA's own location, the same path WF-15 uses for report emails:
// find the contact by email (create it if missing), then post an Email conversation message.
const GHL = "https://services.leadconnectorhq.com";

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not configured`);
  return v;
}

async function ghl(path: string, init: RequestInit & { version: string }): Promise<Response> {
  return fetch(GHL + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${env("GHL_API_TOKEN")}`,
      Version: init.version,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
}

async function contactIdFor(email: string): Promise<string> {
  const loc = env("GHL_LOCATION_ID");
  const found = await ghl(`/contacts/search/duplicate?locationId=${encodeURIComponent(loc)}&email=${encodeURIComponent(email)}`, { version: "2021-07-28" });
  if (found.ok) {
    const j = (await found.json()) as { contact?: { id?: string } };
    if (j.contact?.id) return j.contact.id;
  }
  const created = await ghl("/contacts/", {
    method: "POST",
    version: "2021-07-28",
    body: JSON.stringify({ email, locationId: loc, source: "FGA Report Manager", tags: ["report-manager-login"] }),
  });
  const j = (await created.json().catch(() => ({}))) as { contact?: { id?: string }; id?: string; meta?: { contactId?: string } };
  const id = j.contact?.id || j.id || j.meta?.contactId;
  if (!id) throw new Error(`GHL contact create failed (${created.status})`);
  return id;
}

export async function sendLoginEmail(email: string, link: string): Promise<void> {
  const contactId = await contactIdFor(email);
  const html =
    `<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#1a1a1a;">` +
    `<div style="font-size:20px;font-weight:700;margin-bottom:12px;">Sign in to FGA Report Manager</div>` +
    `<p style="font-size:15px;line-height:1.6;margin:0 0 20px;">Click the button below to sign in. The link works for 15 minutes.</p>` +
    `<p style="margin:0 0 24px;"><a href="${link}" style="display:inline-block;background:#FF0100;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">Sign in to Report Manager</a></p>` +
    `<p style="font-size:12px;line-height:1.6;color:#666;margin:0;">If you did not ask to sign in, you can ignore this email.</p></div>`;
  const r = await ghl("/conversations/messages", {
    method: "POST",
    version: "2021-04-15",
    body: JSON.stringify({
      type: "Email",
      contactId,
      subject: "Your FGA Report Manager sign-in link",
      html,
      emailFrom: process.env.LOGIN_EMAIL_FROM || "branden@flyinggoatagency.com",
    }),
  });
  if (!r.ok) throw new Error(`GHL email send failed (${r.status})`);
}
