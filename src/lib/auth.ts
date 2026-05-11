import { PrismaAdapter } from "@auth/prisma-adapter";
import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GitHubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "ilovegadgethub-development-secret",
  session: { strategy: "jwt" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email or Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) return null;
        const login = credentials.email.trim();
        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { email: login.toLowerCase() },
              { name: { equals: login, mode: "insensitive" } },
            ],
          },
        });
        if (!user?.password) return null;
        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          emailVerified: Boolean(user.emailVerified),
        };
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID || "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET || "",
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email || !account) return true;
      if (account.provider === "google" || account.provider === "github") {
        await prisma.user.update({
          where: { email: user.email.toLowerCase() },
          data: { emailVerified: new Date() },
        }).catch(() => null);
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) token.role = (user as { role?: Role }).role || Role.USER;
      if (user) token.emailVerified = Boolean((user as { emailVerified?: boolean | Date | null }).emailVerified);
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub || "";
        session.user.role = (token.role as Role) || Role.USER;
        session.user.emailVerified = Boolean(token.emailVerified);
      }

      if (token.sub && session.user) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.sub },
          select: {
            name: true,
            email: true,
            image: true,
            role: true,
            emailVerified: true,
          },
        });

        if (dbUser) {
          session.user.name = dbUser.name;
          session.user.email = dbUser.email;
          session.user.image = dbUser.image;
          session.user.role = dbUser.role;
          session.user.emailVerified = Boolean(dbUser.emailVerified);
          token.role = dbUser.role;
          token.emailVerified = Boolean(dbUser.emailVerified);
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
  },
};

