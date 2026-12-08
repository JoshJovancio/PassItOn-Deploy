"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Compass,
  HeartHandshake,
  Laptop,
  Leaf,
  Palette,
  Plus,
  Shirt,
  Sofa,
  Sparkles,
} from "lucide-react";
import { ProductGrid } from "@/components/domain/ProductGrid";
import { Button, Eyebrow } from "@/components/ui";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useCategories } from "@/hooks/useCategories";
import { listingsApi } from "@/lib/api/listings";

const CATEGORY_TILE_BG = [
  "bg-cat-1",
  "bg-cat-2",
  "bg-cat-3",
  "bg-cat-4",
  "bg-cat-5",
  "bg-cat-6",
] as const;

function pickCategoryIcon(slugOrName: string) {
  const key = slugOrName.toLowerCase();
  if (
    key.includes("home") ||
    key.includes("furniture") ||
    key.includes("living")
  ) {
    return <Sofa className="h-5 w-5" />;
  }
  if (
    key.includes("electr") ||
    key.includes("tech") ||
    key.includes("camera")
  ) {
    return <Laptop className="h-5 w-5" />;
  }
  if (
    key.includes("fashion") ||
    key.includes("cloth") ||
    key.includes("apparel")
  ) {
    return <Shirt className="h-5 w-5" />;
  }
  if (key.includes("plant") || key.includes("garden")) {
    return <Leaf className="h-5 w-5" />;
  }
  if (
    key.includes("outdoor") ||
    key.includes("sport") ||
    key.includes("bike")
  ) {
    return <Compass className="h-5 w-5" />;
  }
  if (key.includes("hobb") || key.includes("book") || key.includes("art")) {
    return <Palette className="h-5 w-5" />;
  }
  return <Sparkles className="h-5 w-5" />;
}

export function HomeView() {
  const { categories } = useCategories();
  const { data: listingsData, isLoading } = useAsyncData(
    "listings:home-featured",
    () => listingsApi.search({ limit: 8, expandRadius: true }),
  );

  const featuredListings = listingsData?.listings ?? [];
  const topCategories = categories.slice(0, 6);

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8 pb-16 lg:px-8">
      {/* Hero Section */}
      <section className="grid items-center gap-9 pt-4 pb-12 lg:grid-cols-[1.04fr_0.96fr]">
        <div className="py-4">
          <Eyebrow>Your neighbourhood, a little closer</Eyebrow>
          <h1 className="my-4 font-serif text-[clamp(40px,5vw,66px)] leading-[1.03] tracking-[-0.7px] text-ink">
            Good things
            <br />
            deserve{" "}
            <span className="relative inline-block whitespace-nowrap text-primary after:absolute after:right-0 after:-bottom-1 after:left-0 after:-z-10 after:h-2 after:rounded-full after:bg-accent-yellow after:content-['']">
              another life.
            </span>
          </h1>
          <p className="my-5 max-w-[430px] text-base text-ink/80">
            Find pre-loved treasures, pass on things you no longer need, and
            make your corner of the world feel a little more connected.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <Link href="/browse">
              <Button variant="primary">
                Explore nearby things
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/post">
              <Button variant="outline">
                Pass something on
                <Plus className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="mt-6 flex items-center gap-3 text-xs text-muted">
            <div className="flex">
              <span className="-mr-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-paper bg-surface text-[11px] font-bold text-ink">
                M
              </span>
              <span className="-mr-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-paper bg-status-completed-bg text-[11px] font-bold text-ink">
                R
              </span>
              <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-paper bg-accent-yellow text-[11px] font-bold text-ink">
                N
              </span>
            </div>
            <span>Little things, shared between neighbours.</span>
          </div>
        </div>

        {/* Hero Visual Card */}
        <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-[38px] bg-surface p-6 sm:min-h-[380px]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-[330px] w-[330px] rounded-full border border-line"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-[250px] w-[250px] rounded-full border border-line"
          />
          <span
            aria-hidden="true"
            className="absolute top-6 right-8 rotate-12 text-3xl text-accent-yellow"
          >
            ✳
          </span>

          <div className="absolute top-7 left-5 z-10 -rotate-3 rounded-2xl border border-line bg-paper px-4 py-3 text-xs font-bold shadow-card">
            <b className="block text-base text-primary">Good finds</b>
            Live around you ♡
          </div>

          <div className="relative z-[1] flex h-[280px] w-[76%] flex-col items-center justify-center rounded-[48%_48%_24px_24px] border border-line bg-paper/90 p-6 text-center shadow-card sm:h-[310px]">
            <div className="mb-3 grid h-16 w-16 place-items-center rounded-3xl bg-surface text-primary">
              <HeartHandshake className="h-8 w-8" />
            </div>
            <p className="font-serif text-2xl leading-snug text-ink">
              Buy, rent, swap,
              <br />
              or gift locally
            </p>
            <span className="mt-2 text-xs text-muted">
              Verified neighbours · Private handoff rooms
            </span>
          </div>

          <div className="absolute right-4 bottom-6 z-10 rotate-3 rounded-2xl border border-line bg-paper px-4 py-3 text-xs font-bold shadow-card">
            ♻ <b className="block text-base text-primary">Pass it on</b>
            Keep good things going
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      <section className="mb-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>A good place to start</Eyebrow>
            <h2 className="mt-2 font-serif text-[clamp(28px,3vw,38px)] leading-tight text-ink">
              What are you looking for?
            </h2>
          </div>
          <Link
            href="/browse"
            className="text-[13px] font-bold text-primary hover:underline"
          >
            All categories ↗
          </Link>
        </div>

        {topCategories.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {topCategories.map((cat, idx) => (
              <Link
                key={cat.id}
                href={`/browse?category=${encodeURIComponent(cat.id)}`}
                className="group rounded-2xl border border-line bg-paper px-3 py-4 text-center transition hover:-translate-y-0.5 hover:border-primary hover:bg-surface"
              >
                <span
                  className={`mx-auto mb-2.5 grid h-11 w-11 place-items-center rounded-[15px] text-ink transition group-hover:bg-paper ${CATEGORY_TILE_BG[idx % CATEGORY_TILE_BG.length]}`}
                >
                  {pickCategoryIcon(cat.slug || cat.name)}
                </span>
                <strong className="block truncate text-xs text-ink">
                  {cat.name}
                </strong>
              </Link>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              "Home & Living",
              "Electronics",
              "Fashion",
              "Plants",
              "Outdoor",
              "Hobbies",
            ].map((fallbackName, idx) => (
              <Link
                key={fallbackName}
                href={`/browse?q=${encodeURIComponent(fallbackName)}`}
                className="group rounded-2xl border border-line bg-paper px-3 py-4 text-center transition hover:-translate-y-0.5 hover:border-primary hover:bg-surface"
              >
                <span
                  className={`mx-auto mb-2.5 grid h-11 w-11 place-items-center rounded-[15px] text-ink transition group-hover:bg-paper ${CATEGORY_TILE_BG[idx % CATEGORY_TILE_BG.length]}`}
                >
                  {pickCategoryIcon(fallbackName)}
                </span>
                <strong className="block truncate text-xs text-ink">
                  {fallbackName}
                </strong>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Nearby / Featured Listings */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Picked from nearby</Eyebrow>
            <h2 className="mt-2 font-serif text-[clamp(28px,3vw,38px)] leading-tight text-ink">
              Little treasures, close by
            </h2>
            <p className="mt-1 text-xs text-muted">
              Lovely finds shared by people around your neighbourhood.
            </p>
          </div>
          <Link
            href="/browse"
            className="text-[13px] font-bold text-primary hover:underline"
          >
            See everything ↗
          </Link>
        </div>

        <ProductGrid
          listings={featuredListings}
          isLoading={isLoading}
          skeletonCount={4}
          emptyTitle="No active listings nearby yet"
          emptyDescription="Be the first neighbour to pass something lovely along!"
        />
      </section>

      {/* Community Band */}
      <section className="my-14 grid items-center gap-6 rounded-[24px] bg-primary px-7 py-8 text-white md:grid-cols-[1fr_auto] md:px-10">
        <div>
          <h2 className="max-w-[570px] font-serif text-[clamp(26px,3vw,36px)] leading-tight">
            Have something collecting dust? It could be someone else&apos;s
            favourite.
          </h2>
          <p className="mt-2 text-[13px] text-white/80">
            Give your good things another chapter. Listing an item takes just a
            few minutes.
          </p>
        </div>
        <Link href="/post">
          <Button
            variant="secondary"
            className="bg-paper text-ink hover:bg-surface"
          >
            List an item
            <Plus className="h-4 w-4" />
          </Button>
        </Link>
      </section>

      {/* How It Works */}
      <section className="mb-14">
        <div className="mb-6">
          <Eyebrow>Easy as one, two, three</Eyebrow>
          <h2 className="mt-2 font-serif text-[clamp(28px,3vw,38px)] leading-tight text-ink">
            Passing things on feels good.
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-[19px] border border-line bg-paper p-6">
            <div className="mb-4 grid h-9 w-9 place-items-center rounded-xl bg-surface text-sm font-bold text-primary">
              01
            </div>
            <h3 className="mb-2 text-[17px] font-semibold text-ink">
              Find your little treasure
            </h3>
            <p className="text-[13px] text-muted">
              Browse things nearby, from everyday essentials to unexpected
              favourites—filtered by condition, type, and radius.
            </p>
          </article>

          <article className="rounded-[19px] border border-line bg-paper p-6">
            <div className="mb-4 grid h-9 w-9 place-items-center rounded-xl bg-surface text-sm font-bold text-primary">
              02
            </div>
            <h3 className="mb-2 text-[17px] font-semibold text-ink">
              Say hello to a neighbour
            </h3>
            <p className="text-[13px] text-muted">
              Send a request and chat privately in your own Transaction Room
              once accepted to work out the details.
            </p>
          </article>

          <article className="rounded-[19px] border border-line bg-paper p-6">
            <div className="mb-4 grid h-9 w-9 place-items-center rounded-xl bg-surface text-sm font-bold text-primary">
              03
            </div>
            <h3 className="mb-2 text-[17px] font-semibold text-ink">
              Meet, pass it on, repeat
            </h3>
            <p className="text-[13px] text-muted">
              Lock a local public meeting point, confirm the handoff together,
              and give a useful thing a whole new story.
            </p>
          </article>
        </div>
      </section>

      {/* Privacy Notice */}
      <div className="rounded-[13px] border border-line bg-surface px-4 py-3.5 text-xs text-ink">
        <strong className="text-primary">Neighbourhood first.</strong> PassItOn
        shows approximate distance and area—never anyone&apos;s exact home
        address or raw coordinates. Always arrange handoffs thoughtfully in
        public places.
      </div>
    </div>
  );
}
