"use client";

import { useMemo, useState } from "react";
import { Category, Device } from "@prisma/client";
import { useRouter } from "next/navigation";

type BrandOption = {
  id: string;
  name: string;
  slug: string;
};

type DeviceFormProps = {
  mode: "create" | "edit";
  brands: BrandOption[];
  device?: Device;
};

type FormState = {
  name: string;
  slug: string;
  brandId: string;
  category: Category;
  price: string;
  mainImage: string;
  imagesCsv: string;
  announcedDate: string;
  releaseDate: string;
  metaDescription: string;
  specialFeaturesCsv: string;
  fullSpecsJson: string;
};

function isoDateString(input: Date | string | null | undefined): string {
  if (!input) return "";
  const dt = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toISOString().slice(0, 10);
}

function inferInitial(device: Device | undefined, firstBrandId: string): FormState {
  return {
    name: device?.name || "",
    slug: device?.slug || "",
    brandId: device?.brandId || firstBrandId,
    category: device?.category || Category.MOBILE_DEVICES,
    price: typeof device?.price === "number" ? String(device.price) : "",
    mainImage: device?.mainImage || "",
    imagesCsv: device?.images?.join(", ") || "",
    announcedDate: isoDateString(device?.announcedDate),
    releaseDate: isoDateString(device?.releaseDate),
    metaDescription: device?.metaDescription || "",
    specialFeaturesCsv: device?.specialFeatures?.join(", ") || "",
    fullSpecsJson: device?.fullSpecs
      ? JSON.stringify(device.fullSpecs, null, 2)
      : JSON.stringify(
          {
            Network: {},
            Launch: {},
            Body: {},
            Display: {},
            Platform: {},
            Memory: {},
            "Main Camera": {},
            "Selfie camera": {},
            Sound: {},
            Comms: {},
            Features: {},
            Battery: {},
            Misc: {},
          },
          null,
          2,
        ),
  };
}

export function DeviceForm({ mode, brands, device }: DeviceFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initial = useMemo(() => inferInitial(device, brands[0]?.id || ""), [device, brands]);
  const [form, setForm] = useState<FormState>(initial);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    let parsedSpecs: Record<string, Record<string, unknown>> | undefined;
    try {
      parsedSpecs = form.fullSpecsJson.trim().length > 0 ? (JSON.parse(form.fullSpecsJson) as Record<string, Record<string, unknown>>) : undefined;
    } catch {
      setSubmitting(false);
      setError("Full specs must be valid JSON.");
      return;
    }

    const payload = {
      name: form.name,
      slug: form.slug,
      brandId: form.brandId,
      category: form.category,
      price: form.price.length > 0 ? Number(form.price) : null,
      mainImage: form.mainImage || null,
      images: form.imagesCsv
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
      announcedDate: form.announcedDate ? new Date(form.announcedDate).toISOString() : undefined,
      releaseDate: form.releaseDate ? new Date(form.releaseDate).toISOString() : undefined,
      metaDescription: form.metaDescription || null,
      specialFeatures: form.specialFeaturesCsv
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
      fullSpecs: parsedSpecs,
    };

    const endpoint = mode === "create" ? "/api/devices" : `/api/devices/${device?.id}`;
    const method = mode === "create" ? "POST" : "PUT";

    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = (await response.json()) as { error?: { message?: string } };
    if (!response.ok) {
      setSubmitting(false);
      setError(json.error?.message || "Failed to save device.");
      return;
    }

    router.push("/admin/devices");
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="grid gap-3 md:grid-cols-2">
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Device name" value={form.name} onChange={(e) => update("name", e.target.value)} />
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Slug (e.g. samsung-galaxy-s24-ultra)" value={form.slug} onChange={(e) => update("slug", e.target.value)} />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <select className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" value={form.brandId} onChange={(e) => update("brandId", e.target.value)}>
          {brands.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </select>
        <select className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" value={form.category} onChange={(e) => update("category", e.target.value as Category)}>
          {Object.values(Category).map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Price (USD)" type="number" value={form.price} onChange={(e) => update("price", e.target.value)} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Main image URL" value={form.mainImage} onChange={(e) => update("mainImage", e.target.value)} />
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Images CSV (url1, url2, ...)" value={form.imagesCsv} onChange={(e) => update("imagesCsv", e.target.value)} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Announced date" type="date" value={form.announcedDate} onChange={(e) => update("announcedDate", e.target.value)} />
        <input className="rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Release date" type="date" value={form.releaseDate} onChange={(e) => update("releaseDate", e.target.value)} />
      </div>

      <input className="w-full rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Special features CSV" value={form.specialFeaturesCsv} onChange={(e) => update("specialFeaturesCsv", e.target.value)} />

      <textarea className="h-24 w-full rounded-md border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700" placeholder="Meta description" value={form.metaDescription} onChange={(e) => update("metaDescription", e.target.value)} />

      <div className="space-y-2">
        <label className="text-sm font-medium">GSMArena-style full specs JSON</label>
        <textarea className="h-96 w-full rounded-md border border-slate-300 bg-transparent p-2 font-mono text-xs dark:border-slate-700" value={form.fullSpecsJson} onChange={(e) => update("fullSpecsJson", e.target.value)} />
      </div>

      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      <button type="submit" disabled={submitting} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
        {submitting ? "Saving..." : mode === "create" ? "Create Device" : "Update Device"}
      </button>
    </form>
  );
}
