import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DeviceForm } from "@/components/admin/DeviceForm";

export default async function EditDevicePage({ params }: { params: { id: string } }) {
  const [device, brands] = await Promise.all([
    prisma.device.findUnique({ where: { id: params.id } }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  if (!device) notFound();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Edit Device</h1>
      <DeviceForm mode="edit" brands={brands} device={device} />
    </div>
  );
}

