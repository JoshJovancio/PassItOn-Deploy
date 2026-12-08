import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, MapPin, ShieldCheck } from "lucide-react";
import { Avatar, Button, Eyebrow } from "@/components/ui";

export const metadata: Metadata = {
  title: "About PassItOn | Team & Project Overview",
  description:
    "Meet the team behind PassItOn and learn how our neighbourhood marketplace enables local buying, renting, swapping, and gifting.",
};

interface TeamMember {
  name: string;
  nim: string;
  role: string;
  description: string;
  focusAreas: string[];
}

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: "Christania Putri Rachmadewi",
    nim: "24/532874/TK/59023",
    role: "Frontend + UI",
    description:
      "Designed the PassItOn visual language and built the Next.js and Tailwind CSS frontend, covering catalog discovery, listing forms, member dashboards, and the live Transaction Room with responsive layouts and accessible controls.",
    focusAreas: [
      "Interface design & component system",
      "Next.js App Router pages & state flows",
      "Responsive layout & WCAG accessibility",
    ],
  },
  {
    name: "Josh Jovancio",
    nim: "24/536680/TK/59554",
    role: "Backend Engineer + Database",
    description:
      "Architected the Express REST API, PostgreSQL and Prisma schema, authentication with 6-digit OTP verification, Haversine distance search, real-time WebSocket chat rooms, Cloudflare R2 media uploads, and moderation audit workflows.",
    focusAreas: [
      "PostgreSQL & Prisma relational schema",
      "REST API, WebSockets & auth security",
      "Geolocation search & Cloudflare R2 storage",
    ],
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-16 sm:px-5 sm:pt-10 lg:px-8">
      {/* Hero Intro */}
      <section className="max-w-3xl pb-10">
        <Eyebrow>About PassItOn</Eyebrow>
        <h1 className="mt-3 font-serif text-[clamp(34px,4.5vw,56px)] leading-[1.06] tracking-[-0.5px] text-ink">
          A neighbourhood exchange built to keep good things in use.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink/85">
          PassItOn connects people living in the same area to buy, rent, swap,
          or give away everyday items without shipping waste. Listings stay
          grounded in real proximity, and every accepted request moves into a
          private Transaction Room to coordinate a safe public handoff.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/browse">
            <Button variant="primary">
              Browse nearby items
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link href="/post">
            <Button variant="outline">List an item</Button>
          </Link>
        </div>
      </section>

      {/* Core Principles Split */}
      <section className="mb-14 grid gap-5 rounded-[24px] border border-line bg-surface/55 p-6 sm:p-8 md:grid-cols-2">
        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-primary">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-sans text-base font-bold text-ink">
              Approximate distance, never exact addresses
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink/85">
              Search results are filtered and sorted using Haversine distance
              within your chosen 1 to 25 km radius. Public listings only display
              an approximate neighbourhood name and distance, keeping personal
              coordinates private.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-primary">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-sans text-base font-bold text-ink">
              Structured handoffs and community moderation
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink/85">
              Accounts verify via 6-digit email OTP before listing or requesting
              items. Accepted offers open a private WebSocket Transaction Room
              with meeting locks, dual handoff confirmation, immutable audit
              trails, and role-based moderation tools.
            </p>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section aria-labelledby="team-heading">
        <div className="mb-6">
          <Eyebrow>The team</Eyebrow>
          <h2
            id="team-heading"
            className="mt-2 font-serif text-[clamp(28px,3.2vw,40px)] leading-tight text-ink"
          >
            People behind PassItOn
          </h2>
          <p className="mt-1 text-sm text-muted">
            Designed and engineered as a full-stack web application by our team.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {TEAM_MEMBERS.map((member) => (
            <article
              key={member.nim}
              className="flex flex-col rounded-[20px] border border-line bg-paper p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name={member.name} size="xl" />
                <div className="min-w-0 flex-1">
                  <span className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-bold text-primary">
                    {member.role}
                  </span>
                  <h3 className="mt-2 font-serif text-2xl leading-snug text-ink">
                    {member.name}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-muted">
                    NIM: {member.nim}
                  </p>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-ink/85">
                {member.description}
              </p>

              <ul className="mt-5 space-y-1.5 border-t border-line pt-4 text-xs text-muted">
                {member.focusAreas.map((area) => (
                  <li key={area} className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-yellow"
                    />
                    <span className="text-ink">{area}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
