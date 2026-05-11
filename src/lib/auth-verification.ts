import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/api/email";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24;

function appUrl() {
  const candidate = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || "https://ilovegadgethub.vercel.app";
  return candidate.replace(/\/+$/, "");
}

function verificationLink(email: string, token: string) {
  const url = new URL("/auth/verify-email", appUrl());
  url.searchParams.set("email", email);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function createVerificationToken(email: string) {
  const identifier = email.trim().toLowerCase();
  const token = randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + TOKEN_TTL_MS);

  await prisma.verificationToken.deleteMany({
    where: { identifier },
  });

  await prisma.verificationToken.create({
    data: {
      identifier,
      token,
      expires,
    },
  });

  return { token, expires };
}

export async function sendVerificationEmail(email: string, name?: string | null) {
  const { token } = await createVerificationToken(email);
  const link = verificationLink(email, token);
  const label = name?.trim() || email;

  return sendEmail(
    email,
    "Verify your ilovegadgethub account",
    `
      <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6;">
        <p>Hello ${label},</p>
        <p>Verify your email to activate commenting, reviews, and saved devices on ilovegadgethub.</p>
        <p><a href="${link}" style="display:inline-block;padding:12px 18px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;">Verify email</a></p>
        <p>If the button does not open, use this link:</p>
        <p><a href="${link}">${link}</a></p>
        <p>This link expires in 24 hours.</p>
      </div>
    `,
  );
}

export async function verifyEmailToken(email: string, token: string) {
  const identifier = email.trim().toLowerCase();
  const record = await prisma.verificationToken.findFirst({
    where: {
      identifier,
      token,
    },
  });

  if (!record) {
    return { ok: false as const, reason: "invalid" as const };
  }

  if (record.expires.getTime() < Date.now()) {
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    return { ok: false as const, reason: "expired" as const };
  }

  const user = await prisma.user.findUnique({
    where: { email: identifier },
    select: { id: true, emailVerified: true },
  });

  if (!user) {
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    return { ok: false as const, reason: "missing-user" as const };
  }

  if (!user.emailVerified) {
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
    });
  }

  await prisma.verificationToken.deleteMany({ where: { identifier } });

  return { ok: true as const };
}
