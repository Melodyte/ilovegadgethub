function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`loading-sheen rounded-[1.6rem] bg-white/70 ${className}`} />;
}

export function HomePageSkeleton() {
  return (
    <div className="space-y-8">
      <section className="grid gap-4 lg:grid-cols-[1.14fr_0.86fr]">
        <SkeletonBlock className="min-h-[460px] border border-research-border rounded-[2rem]" />
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-[170px] border border-research-border" />
          ))}
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-[320px] border border-research-border" />
        ))}
      </section>
    </div>
  );
}

export function NewsListSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <SkeletonBlock className="h-4 w-20 rounded-full" />
        <SkeletonBlock className="h-12 w-72" />
        <SkeletonBlock className="h-5 w-full max-w-2xl" />
      </div>
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }).map((_, index) => (
          <div key={index} className="surface-panel overflow-hidden">
            <SkeletonBlock className="h-52 rounded-none border-b border-research-border" />
            <div className="space-y-3 p-5">
              <SkeletonBlock className="h-4 w-24 rounded-full" />
              <SkeletonBlock className="h-7 w-5/6" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-3/4" />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <SkeletonBlock className="h-4 w-24 rounded-full" />
        <SkeletonBlock className="h-14 w-full max-w-4xl" />
        <SkeletonBlock className="h-5 w-full max-w-3xl" />
      </div>
      <SkeletonBlock className="h-[320px] w-full border border-research-border sm:h-[440px]" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-5 w-full" />
          ))}
        </div>
        <div className="space-y-4">
          <SkeletonBlock className="h-32 border border-research-border" />
          <SkeletonBlock className="h-32 border border-research-border" />
        </div>
      </div>
    </div>
  );
}

export function DevicesListSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SkeletonBlock className="h-4 w-28 rounded-full" />
        <SkeletonBlock className="h-12 w-72" />
        <SkeletonBlock className="h-5 w-full max-w-2xl" />
      </div>
      <SkeletonBlock className="h-14 max-w-2xl border border-research-border" />
      <div className="surface-panel p-5">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-10 w-28 rounded-xl border border-research-border" />
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }).map((_, index) => (
          <div key={index} className="surface-panel overflow-hidden">
            <SkeletonBlock className="h-52 rounded-none border-b border-research-border" />
            <div className="space-y-3 p-5">
              <SkeletonBlock className="h-6 w-4/5" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DeviceDetailSkeleton() {
  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(300px,0.95fr)]">
        <SkeletonBlock className="h-[440px] border border-research-border sm:h-[540px]" />
        <div className="space-y-4">
          <SkeletonBlock className="h-4 w-24 rounded-full" />
          <SkeletonBlock className="h-14 w-full max-w-xl" />
          <SkeletonBlock className="h-5 w-full max-w-lg" />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonBlock key={index} className="h-20 border border-research-border" />
            ))}
          </div>
        </div>
      </section>
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-28 border border-research-border" />
          ))}
        </div>
        <div className="space-y-4">
          <SkeletonBlock className="h-36 border border-research-border" />
          <SkeletonBlock className="h-36 border border-research-border" />
        </div>
      </section>
    </div>
  );
}

export function ComparePageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="surface-panel p-6 sm:p-8">
        <div className="space-y-3">
          <SkeletonBlock className="h-4 w-24 rounded-full" />
          <SkeletonBlock className="h-12 w-72" />
          <SkeletonBlock className="h-5 w-full max-w-2xl" />
        </div>
      </div>
      <SkeletonBlock className="h-[520px] border border-research-border" />
    </div>
  );
}

export function BrandPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SkeletonBlock className="h-4 w-20 rounded-full" />
        <SkeletonBlock className="h-12 w-64" />
        <SkeletonBlock className="h-5 w-full max-w-2xl" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 12 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-32 border border-research-border" />
        ))}
      </div>
    </div>
  );
}
