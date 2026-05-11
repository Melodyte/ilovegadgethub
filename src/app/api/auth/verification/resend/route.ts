import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth-guards";
import { sendVerificationEmail } from "@/lib/auth-verification";

export async function POST() {
  try {
    const sessionUser = await requireAuth();
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { email: true, name: true, emailVerified: true },
    });

    if (!user) {
      return failure(404, { code: "NOT_FOUND", message: "User not found." });
    }

    if (user.emailVerified) {
      return success({ alreadyVerified: true });
    }

    const mail = await sendVerificationEmail(user.email, user.name);

    return success({
      resent: true,
      verificationSent: !mail.skipped,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED") {
      return failure(401, { code: "UNAUTHORIZED", message: "Sign in required." });
    }
    return failure(500, { code: "RESEND_FAILED", message: "Could not resend verification email." });
  }
}
