import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DeviceCard } from "@/components/device/DeviceCard";

export default async function FavoritesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/auth/signin?callbackUrl=%2Ffavorites");
  const favorites = await prisma.favorite.findMany({ where: { userId: session.user.id }, include: { device: { include: { brand: true } } } });
  return <div className="space-y-4"><h1 className="text-3xl font-bold">Favorites</h1><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{favorites.map((f) => <DeviceCard key={f.id} device={f.device} />)}</div></div>;
}

