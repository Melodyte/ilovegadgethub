import { Resend } from "resend";

type MailResult = {
  skipped?: boolean;
  via?: "smtp" | "resend";
  id?: string;
};

async function sendViaSmtp(to: string, subject: string, html: string): Promise<MailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number.parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || "ilovegadgethub <noreply@ilovegadgethub.com>";

  if (!host || !user || !pass) return { skipped: true };

  const nodemailer = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: Number.isFinite(port) && port === 465,
    auth: { user, pass },
  });

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    html,
  });

  return { via: "smtp", id: info.messageId || undefined };
}

async function sendViaResend(to: string, subject: string, html: string): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { skipped: true };
  const resend = new Resend(key);
  const response = await resend.emails.send({
    from: process.env.RESEND_FROM?.trim() || "ilovegadgethub <noreply@ilovegadgethub.com>",
    to,
    subject,
    html,
  });
  return { via: "resend", id: (response as { data?: { id?: string } })?.data?.id };
}

export async function sendEmail(to: string, subject: string, html: string): Promise<MailResult> {
  const smtpResult = await sendViaSmtp(to, subject, html);
  if (!smtpResult.skipped) return smtpResult;
  return sendViaResend(to, subject, html);
}
