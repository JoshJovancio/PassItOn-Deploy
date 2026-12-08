"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Menu, Plus, Search, ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

export function Header() {
  const router = useRouter();
  const { user, unreadCount } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const isStaff = user?.role === "OPERATOR" || user?.role === "ADMIN";

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileOpen(false);
    if (trimmed) {
      router.push(`/browse?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/browse");
    }
  }

  function getInitials(name?: string) {
    if (!name) return "?";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper">
      <div className="mx-auto flex min-h-[68px] max-w-[1280px] items-center gap-3 px-4 py-2 sm:h-[82px] sm:gap-4 sm:px-5 lg:gap-8 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          aria-label="PassItOn home"
          className="flex min-w-[150px] items-center gap-2.5 text-[23px] font-bold leading-none tracking-[-1.2px] text-ink"
        >
          <span className="grid h-[39px] w-[39px] -rotate-3 place-items-center rounded-[14px_14px_14px_5px] bg-primary text-[19px] tracking-[-1px] text-white">
            P
          </span>
          <span>
            PassIt<span className="text-primary">On</span>
            <small className="mt-1 block text-[7px] font-bold tracking-[1.4px] text-muted">
              NEIGHBOURHOOD EXCHANGE
            </small>
          </span>
        </Link>

        {/* Global Search */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden h-11 max-w-[520px] flex-1 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-4 pr-1.5 md:flex"
        >
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search cameras, books, bikes, furniture..."
            aria-label="Search listings"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:opacity-95"
          >
            Search
          </button>
        </form>

        {/* Main Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-6 whitespace-nowrap text-[13px] font-semibold lg:flex"
        >
          <Link href="/browse" className="transition hover:text-primary">
            Explore
          </Link>
          <Link href="/about" className="transition hover:text-primary">
            About
          </Link>
          <Link
            href="/post"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-white transition hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            List an item
          </Link>
          {isStaff && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-primary transition hover:opacity-80"
            >
              <ShieldCheck className="h-4 w-4" />
              {user?.role === "ADMIN" ? "Admin Desk" : "Moderation"}
            </Link>
          )}
        </nav>

        {/* Right Actions */}
        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <>
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative grid h-11 w-11 place-items-center rounded-full text-ink transition hover:bg-surface/60"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border border-paper bg-danger" />
                )}
              </Link>
              <Link
                href="/dashboard"
                aria-label={`${user.fullName} dashboard and profile`}
                title={`${user.fullName}: Dashboard & Profile`}
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-xs font-bold text-ink transition hover:border-primary"
              >
                {getInitials(user.fullName)}
              </Link>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/login"
                className="rounded-full px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-surface/60"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink transition hover:border-primary"
              >
                Join free
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold text-ink lg:hidden"
          >
            {mobileOpen ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Menu className="h-4 w-4" aria-hidden="true" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-line bg-paper px-5 py-4 lg:hidden">
          <form
            onSubmit={handleSearchSubmit}
            className="mb-4 flex h-11 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-4 pr-1.5 md:hidden"
          >
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items nearby..."
              className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-white"
            >
              Search
            </button>
          </form>

          <nav className="flex flex-col gap-3 text-sm font-semibold">
            <Link
              href="/browse"
              onClick={() => setMobileOpen(false)}
              className="py-1"
            >
              Explore
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileOpen(false)}
              className="py-1"
            >
              About
            </Link>
            <Link
              href="/post"
              onClick={() => setMobileOpen(false)}
              className="py-1 text-primary"
            >
              + List an item
            </Link>
            {user && (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="py-1"
                >
                  Dashboard &amp; Profile
                </Link>
                <Link
                  href="/notifications"
                  onClick={() => setMobileOpen(false)}
                  className="py-1"
                >
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                </Link>
              </>
            )}
            {isStaff && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-primary"
              >
                {user?.role === "ADMIN" ? "Admin Desk" : "Moderation Desk"}
              </Link>
            )}
            {!user && (
              <div className="mt-2 border-t border-line pt-3">
                <div className="flex gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-full border border-line py-2 text-center text-xs font-semibold"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-full bg-primary py-2 text-center text-xs font-bold text-white"
                  >
                    Join free
                  </Link>
                </div>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
