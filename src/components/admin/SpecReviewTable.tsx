"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SpecReviewListItem } from "@/lib/spec-review";

type Props = {
  items: SpecReviewListItem[];
};

function pretty(value: unknown): string {
  if (value === null || value === undefined) return "-";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function SpecReviewTable({ items }: Props) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const runAction = async (
    action: "accept" | "reject" | "needs_research" | "resolve",
    item: SpecReviewListItem,
  ) => {
    const key = `${item.queueId}:${action}`;
    setBusyKey(key);
    try {
      const response = await fetch("/api/admin/spec-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          queueId: item.queueId,
          candidateNormalizedValueId: item.candidateNormalizedValueId || undefined,
        }),
      });
      if (!response.ok) {
        throw new Error(`${action} failed`);
      }
      router.refresh();
    } catch (error) {
      // eslint-disable-next-line no-alert
      alert(error instanceof Error ? error.message : "Action failed");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-900">
          <tr>
            <th className="px-2 py-2">Status</th>
            <th className="px-2 py-2">Priority</th>
            <th className="px-2 py-2">Device</th>
            <th className="px-2 py-2">Brand</th>
            <th className="px-2 py-2">Model</th>
            <th className="px-2 py-2">Field</th>
            <th className="px-2 py-2">Current</th>
            <th className="px-2 py-2">Candidate</th>
            <th className="px-2 py-2">Mismatch</th>
            <th className="px-2 py-2">Confidence</th>
            <th className="px-2 py-2">Source Type</th>
            <th className="px-2 py-2">Source URL</th>
            <th className="px-2 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const acceptDisabled = !item.candidateNormalizedValueId || busyKey !== null;
            const rejectDisabled = !item.candidateNormalizedValueId || busyKey !== null;
            const actionBusy = (action: string) => busyKey === `${item.queueId}:${action}`;
            return (
              <tr key={item.queueId} className="border-t border-slate-100 align-top dark:border-slate-900">
                <td className="px-2 py-2">{item.queueStatus}</td>
                <td className="px-2 py-2">{item.priority}</td>
                <td className="px-2 py-2">{item.deviceId}</td>
                <td className="px-2 py-2">{item.brand}</td>
                <td className="px-2 py-2">{item.modelName}</td>
                <td className="px-2 py-2">{item.fieldKey}</td>
                <td className="px-2 py-2">{pretty(item.currentValue)}</td>
                <td className="px-2 py-2">{pretty(item.candidateValue)}</td>
                <td className="px-2 py-2">{item.mismatchType}</td>
                <td className="px-2 py-2">{item.confidence ?? "-"}</td>
                <td className="px-2 py-2">{item.sourceType ?? "-"}</td>
                <td className="px-2 py-2">
                  {item.sourceUrl ? (
                    <a className="text-primary underline" href={item.sourceUrl} target="_blank" rel="noreferrer">
                      link
                    </a>
                  ) : "-"}
                </td>
                <td className="px-2 py-2">
                  <div className="flex flex-wrap gap-1">
                    <button
                      disabled={acceptDisabled}
                      onClick={() => runAction("accept", item)}
                      className="rounded bg-emerald-600 px-2 py-1 text-[11px] text-white disabled:opacity-50"
                    >
                      {actionBusy("accept") ? "..." : "Accept"}
                    </button>
                    <button
                      disabled={rejectDisabled}
                      onClick={() => runAction("reject", item)}
                      className="rounded bg-rose-600 px-2 py-1 text-[11px] text-white disabled:opacity-50"
                    >
                      {actionBusy("reject") ? "..." : "Reject"}
                    </button>
                    <button
                      disabled={busyKey !== null}
                      onClick={() => runAction("needs_research", item)}
                      className="rounded bg-amber-600 px-2 py-1 text-[11px] text-white disabled:opacity-50"
                    >
                      {actionBusy("needs_research") ? "..." : "Needs research"}
                    </button>
                    <button
                      disabled={busyKey !== null}
                      onClick={() => runAction("resolve", item)}
                      className="rounded bg-slate-600 px-2 py-1 text-[11px] text-white disabled:opacity-50"
                    >
                      {actionBusy("resolve") ? "..." : "Resolve"}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
