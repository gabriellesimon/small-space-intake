import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase-admin";

const FROM = "Gabrielle at slowly organizing <hello@mail.slowlyorganizing.com>";
const INBOX_URL = "https://intake.slowlyorganizing.com/admin";

// Anything a visitor typed gets escaped before it goes into HTML.
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export async function sendInquiryEmails(id: string) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data: i, error } = await supabaseAdmin
    .from("inquiries")
    .select("name, email, space_type, budget_range, city, ai_summary")
    .eq("id", id)
    .single();
  if (error || !i) throw new Error(`Inquiry ${id} not found`);

  const name = oneLine(String(i.name));
  const firstName = escapeHtml(name.split(" ")[0]);
  const details = [i.space_type, i.budget_range, i.city].filter(Boolean).join(" · ");
  const headline = (i.ai_summary as { headline?: string } | null)?.headline;

  const results = await Promise.allSettled([
    // 1. Confirmation to the client
    resend.emails.send({
      from: FROM,
      to: i.email,
      replyTo: process.env.REPLY_TO_EMAIL,
      subject: "Got it, thank you",
      text: `Hi ${name.split(" ")[0]},

Thanks for telling me about your space. I have your answers and photos, and I'll go through everything properly.

I'll get back to you within two days with next steps. If anything else comes to mind, just reply to this email.

Gabrielle
slowly organizing`,
      html: `
<div style="background:#FAF8F5;padding:32px 20px;font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1A1A1A">
  <div style="max-width:480px;margin:0 auto">
    <p style="font-family:Georgia,serif;font-size:18px;margin:0 0 24px">slowly organizing</p>
    <p style="font-size:16px;line-height:1.6;margin:0 0 16px">Hi ${firstName},</p>
    <p style="font-size:16px;line-height:1.6;margin:0 0 16px">Thanks for telling me about your space. I have your answers and photos, and I'll go through everything properly.</p>
    <p style="font-size:16px;line-height:1.6;margin:0 0 24px">I'll get back to you within two days with next steps. If anything else comes to mind, just reply to this email.</p>
    <p style="font-size:16px;line-height:1.6;margin:0">Gabrielle</p>
  </div>
</div>`,
    }),

    // 2. Notification to you
    resend.emails.send({
      from: FROM,
      to: process.env.NOTIFY_EMAIL!,
      replyTo: i.email,
      subject: oneLine(`New inquiry: ${details || "space"} from ${name}`),
      text: `${headline ?? "Brief not ready yet."}\n\n${details}\n${i.email}\n\nOpen your inbox: ${INBOX_URL}`,
      html: `
<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1A1A1A;max-width:480px">
  <p style="font-family:Georgia,serif;font-size:22px;line-height:1.3;margin:0 0 8px">${escapeHtml(name)}</p>
  <p style="font-size:14px;color:#5E5A55;margin:0 0 16px">${escapeHtml(details)} · ${escapeHtml(i.email)}</p>
  <p style="font-size:16px;line-height:1.5;margin:0 0 24px">${escapeHtml(headline ?? "Brief not ready yet.")}</p>
  <a href="${INBOX_URL}" style="display:inline-block;background:#1A1A1A;color:#FAF8F5;padding:10px 18px;border-radius:6px;text-decoration:none;font-size:14px">Open inbox</a>
</div>`,
    }),
  ]);

  // Resend returns errors instead of throwing, so check both results.
  for (const r of results) {
    if (r.status === "rejected") console.error("Email failed:", r.reason);
    else if (r.value.error) console.error("Email failed:", r.value.error);
  }
}
