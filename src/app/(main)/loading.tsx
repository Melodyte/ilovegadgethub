function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`loading-sheen rounded-2xl bg-white/70 ${className}`} />;
}

export default function MainLoading() {
  return (
    <div className="space-y-8">
      <section className="grid gap-4 xl:grid-cols-[1.14fr_0.86fr]">
        <SkeletonBlock className="min-h-[460px] rounded-[2rem] border border-research-border" />
        <div className="grid gap-3">
          <SkeletonBlock className="h-[170px] border border-research-border" />
          <SkeletonBlock className="h-[170px] border border-research-border" />
          <SkeletonBlock className="h-[170px] border border-research-border" />
          <SkeletonBlock className="h-[170px] border border-research-border" />
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <SkeletonBlock className="h-[88px] border border-research-border" />
        <SkeletonBlock className="h-[88px] border border-research-border" />
        <SkeletonBlock className="h-[88px] border border-research-border" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-[320px] border border-research-border" />
        ))}
      </section>
    </div>
  );
}
