import { Resend } from "resend";

const key = process.env.RESEND_API_KEY;
const resend = key ? new Resend(key) : null;

export async function sendEmail(to: string, subject: string, html: string) {
  if (!resend) return { skipped: true };
  return resend.emails.send({
    from: "ilovegadgethub <noreply@ilovegadgethub.com>",
    to,
    subject,
    html,
  });
}

