export function EmptyState({ title }: { title: string }) {
  return (
    <div className="surface-panel border-dashed p-8 text-center">
      <p className="font-display text-2xl font-semibold tracking-tight text-research-text">{title}</p>
    </div>
  );
}

