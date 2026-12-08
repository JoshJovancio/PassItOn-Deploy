import Link from "next/link";
import { Compass } from "lucide-react";
import { Button, Eyebrow } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-5 py-20 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-surface text-primary">
        <Compass className="h-7 w-7" />
      </div>
      <Eyebrow className="justify-center">404 — Page not found</Eyebrow>
      <h1 className="mt-3 font-serif text-4xl text-ink">
        Looks like this item wandered off.
      </h1>
      <p className="mt-2 text-sm text-muted">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/">
          <Button variant="primary">Back to home</Button>
        </Link>
        <Link href="/browse">
          <Button variant="outline">Explore nearby</Button>
        </Link>
      </div>
    </div>
  );
}
