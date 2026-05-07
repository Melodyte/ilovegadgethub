import { requireRole } from "@/lib/auth-guards";
import { success, failure } from "@/lib/api-response";
import { sendEmail } from "@/lib/api/email";

export async function POST() {
  try {
    const user = await requireRole(["ADMIN", "EDITOR"]);
    const target = process.env.NEWS_ALERT_EMAIL?.trim() || user.email || "";
    if (!target) {
      return failure(400, { code: "BAD_REQUEST", message: "No target email configured. Set NEWS_ALERT_EMAIL." });
    }

    const result = await sendEmail(
      target,
      "SMTP Test - ilovegadgethub",
      `<p>This is a production SMTP test email from ilovegadgethub.</p><p>Timestamp: ${new Date().toISOString()}</p>`,
    );

    return success({
      sent: !result.skipped,
      target,
      provider: result.via || "none",
      id: result.id || null,
      skipped: !!result.skipped,
    });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin or Editor access required" });
  }
}
