import "server-only";
import { CONTACT_EMAIL } from "@/components/site-footer";

/**
 * Outgoing email through Resend (resend.com). Without RESEND_API_KEY nothing is sent and callers
 * carry on: contact requests are still saved in the contact_requests table in Supabase.
 */
/** The key as stored in Vercel, without stray spaces, line breaks or quotes from copying it. */
const resendKey = () => (process.env.RESEND_API_KEY ?? "").trim().replace(/^["']|["']$/g, "").trim();

export const mailEnabled = () => !!resendKey();

const FROM = () => process.env.MAIL_FROM || `Jack Molchanov, Briefed <${CONTACT_EMAIL}>`;

export async function sendMail(msg: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  if (!mailEnabled()) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM(), to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, reply_to: msg.replyTo ?? CONTACT_EMAIL }),
  });
  if (!res.ok) console.error("mail: send failed", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type ContactRequest = { firstName: string; lastName: string; email: string; company: string; teamSize: string };

/** The booking page for "Schedule a meeting". Falls back to an email to us until BOOKING_URL is set. */
export const bookingUrl = () =>
  process.env.BOOKING_URL || `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Schedule a meeting")}`;

/** The thank-you email (design: canvas → Thank-you email). Table layout and inline styles for mail apps. */
export function thankYouEmail(r: ContactRequest) {
  const book = bookingUrl();
  const first = esc(r.firstName);
  const row = (k: string, v: string) =>
    `<tr><td style="padding:3px 12px 3px 0;color:#55625C;font-size:15px;white-space:nowrap">${k}</td><td style="padding:3px 0;color:#0E1F19;font-size:15px;font-weight:500">${esc(v)}</td></tr>`;
  const step = (n: number, t: string) =>
    `<tr><td style="padding:5px 12px 5px 0;vertical-align:top"><div style="width:24px;height:24px;border-radius:12px;background:#C8F169;color:#0E3B2E;font-size:13px;font-weight:700;line-height:24px;text-align:center">${n}</div></td><td style="padding:5px 0;color:#33433C;font-size:15px;line-height:1.5">${t}</td></tr>`;
  const html = `<!doctype html><html><body style="margin:0;background:#E9E7E0;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9E7E0;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#F5F4EF;border-radius:16px;overflow:hidden">
<tr><td style="background:#0E3B2E;padding:24px 32px;color:#F5F4EF;font-size:22px;font-weight:700;letter-spacing:-.02em">briefed</td></tr>
<tr><td style="padding:32px 32px 8px">
<h1 style="margin:0 0 16px;font-size:28px;line-height:1.15;color:#0E1F19">Thanks for your interest, ${first}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#33433C">We’ve received your request to bring Briefed to ${esc(r.company)}. Thank you for reaching out.</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.6;color:#33433C">The quickest next step is a 30-minute call. Pick a time that suits you, and we’ll show you how to create your first course in 10 minutes.</p>
<a href="${esc(book)}" style="display:inline-block;background:#0E3B2E;color:#F5F4EF;text-decoration:none;font-weight:600;font-size:16px;padding:14px 26px;border-radius:999px">Schedule a meeting</a>
<p style="margin:12px 0 0;font-size:14px;color:#55625C">Prefer email? Just reply to this message.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:14px;margin:24px 0">
<tr><td style="padding:18px 20px"><div style="font-size:15px;font-weight:600;color:#0E1F19;margin-bottom:8px">What you sent us</div>
<table role="presentation" cellpadding="0" cellspacing="0">${row("Name", `${r.firstName} ${r.lastName}`)}${row("Work email", r.email)}${row("Company", r.company)}${row("People", r.teamSize)}</table>
</td></tr></table>
<div style="font-size:16px;font-weight:600;color:#0E1F19;margin-bottom:6px">What happens next</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
${step(1, "A 30-minute call about your team and the gaps you want to close.")}
${step(2, `We set up Briefed for ${esc(r.company)} and create your first course together.`)}
${step(3, "Your team finishes it in 30 minutes, and you see who has caught up.")}
</table>
<p style="margin:0 0 14px;font-size:16px;color:#33433C">Talk soon,</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:8px"><tr>
<td style="padding-right:14px"><img src="https://briefedwork.com/email/jack.jpg" width="52" height="52" alt="Jack Molchanov" style="display:block;width:52px;height:52px;border-radius:26px;border:0"></td>
<td><div style="font-size:16px;font-weight:700;color:#0E1F19">Jack Molchanov</div><div style="font-size:14px;color:#55625C">Founder and CEO, Briefed</div><a href="mailto:${CONTACT_EMAIL}" style="font-size:14px;color:#0E3B2E">${CONTACT_EMAIL}</a></td>
</tr></table>
</td></tr>
<tr><td style="padding:0 32px 28px"><div style="border-top:1px solid #DEDCD3;padding-top:16px;font-size:13px;line-height:1.6;color:#55625C">You’re getting this email because you asked about Briefed on briefedwork.com. If that wasn’t you, you can ignore it.<br>Briefed · Part of Brikolage · <a href="mailto:${CONTACT_EMAIL}" style="color:#55625C">${CONTACT_EMAIL}</a> · <a href="https://briefedwork.com/privacy" style="color:#55625C">Privacy Policy</a></div></td></tr>
</table></td></tr></table></body></html>`;
  const text = `Thanks for your interest, ${r.firstName}

We’ve received your request to bring Briefed to ${r.company}. Thank you for reaching out.

The quickest next step is a 30-minute call. Pick a time that suits you, and we’ll show you how to create your first course in 10 minutes.

Schedule a meeting: ${book}
Prefer email? Just reply to this message.

What you sent us
Name: ${r.firstName} ${r.lastName}
Work email: ${r.email}
Company: ${r.company}
People: ${r.teamSize}

What happens next
1. A 30-minute call about your team and the gaps you want to close.
2. We set up Briefed for ${r.company} and create your first course together.
3. Your team finishes it in 30 minutes, and you see who has caught up.

Talk soon,
Jack Molchanov
Founder and CEO, Briefed
${CONTACT_EMAIL}`;
  return { subject: `Thanks, ${r.firstName}. We’ve got your request`, html, text };
}

/** A short note to us about a new request. */
export function newRequestEmail(r: ContactRequest) {
  const lines = [`${r.firstName} ${r.lastName}`, r.email, r.company, `${r.teamSize} people`];
  return {
    subject: `New request: ${r.company} (${r.teamSize})`,
    text: `New contact request on briefedwork.com\n\n${lines.join("\n")}\n\nAll requests: Supabase → Table editor → contact_requests`,
    html: `<p>New contact request on briefedwork.com</p><p>${lines.map(esc).join("<br>")}</p><p>All requests: Supabase → Table editor → contact_requests</p>`,
  };
}
