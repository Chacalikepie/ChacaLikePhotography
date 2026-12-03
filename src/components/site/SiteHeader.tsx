"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./Wordmark";

const nav = [
  { href: "/", label: "Home" },
  { href: "/favorites", label: "Favorites" },
  { href: "/albums", label: "Albums" },
  { href: "/travel", label: "Travel" },
  { href: "/wildlife", label: "Wildlife" },
  { href: "/timeline", label: "Timeline" },
  { href: "/about", label: "About" },
];

/**
 * Site header. On the home page it floats, transparent, over the full-screen photo and
 * turns solid once you scroll past most of it; everywhere else it's a solid sticky bar.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.75);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isHome]);

  const overlay = isHome && !pastHero;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      data-site-header
      className={`top-0 z-40 w-full transition-[background-color,transform] duration-300 ${isHome ? "fixed inset-x-0" : "sticky"} ${
        overlay ? "bg-gradient-to-b from-black/60 to-transparent" : "bg-neutral-950/90 backdrop-blur"
      }`}
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      {/* Phones: name and theme toggle on one row, tabs below. Wider: all on one row. */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-10 gap-y-2 px-4 py-3 sm:gap-y-3 sm:px-6 sm:py-6">
        {/* The wordmark, with "Photography" in the accent once off the hero photo. */}
        <Link href="/" className="font-serif text-xl font-normal tracking-tight text-white sm:text-3xl" aria-label="ChacaLikePhotography, home">
          <Wordmark plain={overlay} />
        </Link>
        <nav className="order-last flex w-full flex-wrap gap-x-5 gap-y-1 text-[15px] font-semibold sm:order-none sm:w-auto sm:gap-x-6 sm:text-base" aria-label="Site">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`group relative py-1 transition-colors ${isActive(n.href) ? "text-white" : overlay ? "text-white/75 hover:text-white" : "text-neutral-400 hover:text-white"}`}
            >
              {n.label}
              {/* Accent underline: shown under the current page, grows in on hover. */}
              <span
                aria-hidden
                className={`absolute inset-x-0 -bottom-0.5 h-0.5 origin-left rounded-full transition-transform duration-300 ${
                  overlay ? "bg-white" : "bg-accent"
                } ${isActive(n.href) ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`}
              />
            </Link>
          ))}
        </nav>
        <ThemeToggle className={`ml-auto ${overlay ? "text-white/85 hover:text-white" : "text-neutral-400 hover:text-white"}`} />
      </div>
    </header>
  );
}
