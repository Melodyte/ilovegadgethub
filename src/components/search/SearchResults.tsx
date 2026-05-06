import { DeviceCard } from "@/components/device/DeviceCard";

export function SearchResults({ devices }: { devices: Array<Parameters<typeof DeviceCard>[0]["device"]> }) {
  return <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">{devices.map((d) => <DeviceCard key={d.id} device={d} />)}</div>;
}

