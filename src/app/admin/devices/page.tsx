import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function AdminDevicesPage() {
  const devices = await prisma.device.findMany({
    include: { brand: true },
    orderBy: { updatedAt: "desc" },
    take: 30,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Devices</h1>
        <Link href="/admin/devices/new" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-white">
          Add Device
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Brand</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Updated</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => (
              <tr key={device.id} className="border-t border-slate-100 dark:border-slate-900">
                <td className="px-3 py-2">{device.name}</td>
                <td className="px-3 py-2">{device.brand.name}</td>
                <td className="px-3 py-2">{device.category}</td>
                <td className="px-3 py-2">{device.updatedAt.toISOString().slice(0, 10)}</td>
                <td className="px-3 py-2">
                  <Link href={`/admin/devices/${device.id}/edit`} className="text-primary underline">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

