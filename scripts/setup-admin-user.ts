import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

function readArg(name: string, fallback: string) {
  const flag = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (!flag) return fallback;
  return flag.split("=")[1] || fallback;
}

async function main() {
  const name = readArg("name", "Melodyte");
  const email = readArg("email", "abayomimelo5@gmail.com").toLowerCase();
  const password = readArg("password", process.env.ADMIN_SETUP_PASSWORD || "");
  if (!password) {
    throw new Error("Missing password. Use --password=... or ADMIN_SETUP_PASSWORD env var.");
  }
  const saltRounds = 12;
  const passwordHash = await bcrypt.hash(password, saltRounds);

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      name,
      email,
      password: passwordHash,
      role: Role.ADMIN,
    },
    update: {
      name,
      password: passwordHash,
      role: Role.ADMIN,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      updatedAt: true,
    },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        user,
        login: {
          username: name,
          email,
          note: "You can sign in with either username or email.",
        },
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
