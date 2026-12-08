import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line bg-paper">
      <div className="mx-auto max-w-[1200px] px-5 pt-9 pb-5 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-5 pb-7 md:flex-row md:items-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-ink"
          >
            <span className="grid h-8 w-8 -rotate-3 place-items-center rounded-[12px_12px_12px_4px] bg-primary text-sm text-white">
              P
            </span>
            PassIt<span className="text-primary">On</span>
          </Link>

          <p className="font-serif text-xl text-ink">
            Good things deserve another life.
          </p>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-5 text-xs font-semibold text-ink"
          >
            <Link href="/browse" className="transition hover:text-primary">
              Explore
            </Link>
            <Link href="/about" className="transition hover:text-primary">
              About
            </Link>
            <Link href="/post" className="transition hover:text-primary">
              Pass something on
            </Link>
            <Link
              href="/dashboard/profile"
              className="transition hover:text-primary"
            >
              Your profile
            </Link>
            <Link
              href="/dashboard/transactions"
              className="transition hover:text-primary"
            >
              Transactions
            </Link>
          </nav>
        </div>

        <div className="flex flex-col justify-between gap-2 border-t border-line pt-4 text-[11px] text-muted sm:flex-row">
          <span>PassItOn · Neighbourhood Exchange</span>
          <span>
            Approximate area &amp; distance only · Always arrange handoffs in
            safe public places.
          </span>
        </div>
      </div>
    </footer>
  );
}
