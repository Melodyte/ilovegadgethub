import { DeviceCard } from "@/components/device/DeviceCard";

export function DeviceList({ devices }: { devices: Array<Parameters<typeof DeviceCard>[0]["device"]> }) {
  return (
    <div className="grid gap-4">
      {devices.map((device) => (
        <DeviceCard key={device.id} device={device} />
      ))}
    </div>
  );
}

