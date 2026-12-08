import Link from "next/link";

export function AnnouncementBar() {
  return (
    <div className="flex h-[34px] items-center justify-center gap-2 bg-primary px-4 text-xs tracking-wide text-white">
      <span>Pass something good to a neighbour nearby.</span>
      <Link
        href="/browse"
        className="font-bold text-accent-yellow hover:underline"
      >
        Find your next favourite →
      </Link>
    </div>
  );
}
