import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  return session?.user ?? null;
}

export async function requireRole(allowedRoles: string[]) {
  const user = await getCurrentUser();
  if (!user || !user.role || !allowedRoles.includes(user.role)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireVerifiedAuth() {
  const user = await requireAuth();
  if (user.role === "ADMIN" || user.role === "EDITOR") {
    return user;
  }
  if (!user.emailVerified) {
    throw new Error("EMAIL_NOT_VERIFIED");
  }
  return user;
}

