import { prisma } from "@/lib/prisma";
import { DeviceForm } from "@/components/admin/DeviceForm";

export default async function NewDevicePage() {
  const brands = await prisma.brand.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Create Device</h1>
      <DeviceForm mode="create" brands={brands} />
    </div>
  );
}

