import { DeviceCard } from "@/components/device/DeviceCard";
import { EmptyState } from "@/components/common/EmptyState";
import { prisma } from "@/lib/prisma";
import { deviceCardSelect } from "@/lib/db/devices";

export async function DeviceGrid() {
  try {
    const devices = await prisma.device.findMany({
      select: deviceCardSelect,
      where: { status: "PUBLISHED" },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 12,
    });

    if (devices.length === 0) {
      return <EmptyState title="No featured devices are available yet." />;
    }

    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {devices.map((device) => (
          <DeviceCard key={device.id} device={device} />
        ))}
      </div>
    );
  } catch {
    return <EmptyState title="Featured devices are temporarily unavailable." />;
  }
}

