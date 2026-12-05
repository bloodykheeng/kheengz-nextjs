/** The storefront's loading shapes: the page's own layout in grey, never a spinner on a blank page. */

const bar = "animate-pulse rounded-(--shop-radius-control) bg-black/8";

export function GridSkeleton({ title = true }: { title?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6" role="status" aria-label="Loading">
      {title && <div className={`${bar} mb-6 h-8 w-56`} />}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i}>
            <div className="aspect-square animate-pulse rounded-(--shop-radius) bg-black/8" />
            <div className={`${bar} mt-2 h-4 w-4/5`} />
            <div className={`${bar} mt-1.5 h-4 w-1/3`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-2" role="status" aria-label="Loading">
      <div className="aspect-square animate-pulse rounded-(--shop-radius) bg-black/8" />
      <div className="space-y-3">
        <div className={`${bar} h-4 w-40`} />
        <div className={`${bar} h-8 w-3/4`} />
        <div className={`${bar} h-7 w-32`} />
        <div className={`${bar} mt-6 h-11 w-64`} />
        <div className={`${bar} mt-6 h-12 w-full sm:w-56`} />
      </div>
    </div>
  );
}

export function ShopSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" role="status" aria-label="Loading">
      <div className="border-b border-black/10 px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-black/8" />
          <div className="h-5 w-40 animate-pulse rounded bg-black/8" />
        </div>
      </div>
      <div className="h-64 animate-pulse bg-black/6 sm:h-80" />
      <GridSkeleton />
    </div>
  );
}
