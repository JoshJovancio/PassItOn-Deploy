import Link from "next/link";

export function AnnouncementBar() {
  return (
    <div className="flex min-h-[36px] flex-wrap items-center justify-center gap-x-2 gap-y-0.5 bg-primary px-4 py-1.5 text-center text-xs text-white">
      <span>Pass something good to a neighbour nearby.</span>
      <Link
        href="/browse"
        className="font-bold text-white underline decoration-accent-yellow decoration-2 underline-offset-4 hover:opacity-90"
      >
        Browse nearby items
      </Link>
    </div>
  );
}
