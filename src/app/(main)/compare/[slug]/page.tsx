import { ComparisonTable } from "@/components/comparison/ComparisonTable";
import { CompareActions } from "@/components/comparison/CompareActions";
import { prisma } from "@/lib/prisma";

type CompareDevice = {
  id: string;
  name: string;
  slug: string;
  price: number | null;
  avgRating: number | null;
  releaseDate: string | null;
  category: string;
  mainImage: string | null;
  brand: { name: string; slug: string };
  keyFacts?: {
    displaySizeIn: number | null;
    displayResolutionW: number | null;
    displayResolutionH: number | null;
    refreshRateHz: number | null;
    chipset: string | null;
    batteryMah: number | null;
    nfc: boolean | null;
    esim: boolean | null;
    usbType: string | null;
    jack35mm: boolean | null;
    ramOptionsGb: number[] | null;
    storageOptionsGb: number[] | null;
  } | null;
  fullSpecs: Record<string, Record<string, string>> | null;
  displaySpecs?: Record<string, string> | null;
  performanceSpecs?: Record<string, string> | null;
  cameraSpecs?: Record<string, string> | null;
  batterySpecs?: Record<string, string> | null;
  connectivitySpecs?: Record<string, string> | null;
  designSpecs?: Record<string, string> | null;
  softwareSpecs?: Record<string, string> | null;
  specialFeatures?: string[] | null;
};

export default async function CompareDetailPage({ params }: { params: { slug: string } }) {
  const comparison = await prisma.comparison.findUnique({ where: { slug: params.slug } });
  if (!comparison) return <p>Comparison not found.</p>;

  const deviceOrder = new Map(comparison.deviceIds.map((id, index) => [id, index]));

  const devices = await prisma.device.findMany({
    where: { id: { in: comparison.deviceIds } },
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      avgRating: true,
      releaseDate: true,
      category: true,
      mainImage: true,
      brand: { select: { name: true, slug: true } },
      keyFacts: {
        select: {
          displaySizeIn: true,
          displayResolutionW: true,
          displayResolutionH: true,
          refreshRateHz: true,
          chipset: true,
          batteryMah: true,
          nfc: true,
          esim: true,
          usbType: true,
          jack35mm: true,
          ramOptionsGb: true,
          storageOptionsGb: true,
        },
      },
      fullSpecs: true,
      displaySpecs: true,
      performanceSpecs: true,
      cameraSpecs: true,
      batterySpecs: true,
      connectivitySpecs: true,
      designSpecs: true,
      softwareSpecs: true,
      specialFeatures: true,
    },
  });

  devices.sort((a, b) => (deviceOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (deviceOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER));

  const normalizedDevices: CompareDevice[] = devices.map((device) => ({
    ...device,
    releaseDate: device.releaseDate ? device.releaseDate.toISOString() : null,
    keyFacts: device.keyFacts
      ? {
          displaySizeIn: device.keyFacts.displaySizeIn,
          displayResolutionW: device.keyFacts.displayResolutionW,
          displayResolutionH: device.keyFacts.displayResolutionH,
          refreshRateHz: device.keyFacts.refreshRateHz,
          chipset: device.keyFacts.chipset,
          batteryMah: device.keyFacts.batteryMah,
          nfc: device.keyFacts.nfc,
          esim: device.keyFacts.esim,
          usbType: device.keyFacts.usbType,
          jack35mm: device.keyFacts.jack35mm,
          ramOptionsGb: (device.keyFacts.ramOptionsGb as number[] | null) ?? null,
          storageOptionsGb: (device.keyFacts.storageOptionsGb as number[] | null) ?? null,
        }
      : null,
    fullSpecs: (device.fullSpecs as Record<string, Record<string, string>> | null) ?? null,
    displaySpecs: (device.displaySpecs as Record<string, string> | null) ?? null,
    performanceSpecs: (device.performanceSpecs as Record<string, string> | null) ?? null,
    cameraSpecs: (device.cameraSpecs as Record<string, string> | null) ?? null,
    batterySpecs: (device.batterySpecs as Record<string, string> | null) ?? null,
    connectivitySpecs: (device.connectivitySpecs as Record<string, string> | null) ?? null,
    designSpecs: (device.designSpecs as Record<string, string> | null) ?? null,
    softwareSpecs: (device.softwareSpecs as Record<string, string> | null) ?? null,
    specialFeatures: device.specialFeatures ?? null,
  }));

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Shareable comparison</p>
        <h1 className="text-3xl font-bold">{params.slug}</h1>
        <p className="text-sm text-slate-500">A live Samsung-style spec compare built for quick scanning and sharing.</p>
      </div>
      <CompareActions slug={params.slug} devices={normalizedDevices} />
      <ComparisonTable devices={normalizedDevices} />
    </div>
  );
}
