import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { signUpSchema } from "@/lib/validations";
import { sendVerificationEmail } from "@/lib/auth-verification";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signUpSchema.safeParse(body);

    if (!parsed.success) {
      return failure(400, {
        code: "BAD_REQUEST",
        message: "Invalid signup details",
        details: parsed.error.flatten(),
      });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const name = parsed.data.name.trim();

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return failure(409, {
        code: "EMAIL_IN_USE",
        message: "An account with this email already exists.",
      });
    }

    const password = await bcrypt.hash(parsed.data.password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        name,
        password,
        role: "USER",
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    const mail = await sendVerificationEmail(user.email, user.name);

    return success({
      id: user.id,
      email: user.email,
      verificationSent: !mail.skipped,
    });
  } catch {
    return failure(500, {
      code: "SIGNUP_FAILED",
      message: "Could not create account.",
    });
  }
}
