"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./Wordmark";

const nav = [
  { href: "/", label: "Home" },
  { href: "/favorites", label: "Favorites" },
  { href: "/albums", label: "Albums" },
  { href: "/travel", label: "Travel" },
  { href: "/wildlife", label: "Wildlife" },
  { href: "/timeline", label: "Timeline" },
  { href: "/journal", label: "Journal" },
  { href: "/about", label: "About" },
];

/**
 * Site header. On the home page it floats, transparent, over the full-screen photo and
 * turns solid once you scroll past most of it; everywhere else it's a solid sticky bar.
 * On phones the tabs move into a side menu opened from a burger button.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [pastHero, setPastHero] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close the menu when the page changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  // While open: Escape closes it, the page behind doesn't scroll, and focus moves into the
  // menu (and back to the burger when it closes). Widening past the phone breakpoint closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    const wide = window.matchMedia("(min-width: 640px)");
    const onWide = () => { if (wide.matches) setMenuOpen(false); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    closeRef.current?.focus();
    const burger = burgerRef.current;
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      burger?.focus();
    };
  }, [menuOpen]);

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
    <>
      <header
        data-site-header
        className={`top-0 z-40 w-full transition-[background-color,transform] duration-300 ${isHome ? "fixed inset-x-0" : "sticky"} ${
          overlay ? "bg-gradient-to-b from-black/60 to-transparent" : "bg-neutral-950/90 backdrop-blur"
        }`}
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        {/* Phones: name, theme toggle and burger; the tabs live in the side menu. Wider: all on one row. */}
        <div className="mx-auto flex max-w-7xl items-center gap-x-10 px-4 py-3 sm:px-6 sm:py-6">
          {/* The wordmark, with "Photography" in the accent once off the hero photo. */}
          <Link href="/" className="font-serif text-xl font-normal tracking-tight text-white sm:text-3xl" aria-label="ChacaLikePhotography, home">
            <Wordmark plain={overlay} />
          </Link>
          <nav className="hidden flex-wrap gap-x-6 gap-y-1 text-base font-semibold sm:flex" aria-label="Site">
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
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle className={overlay ? "text-white/85 hover:text-white" : "text-neutral-400 hover:text-white"} />
            <button
              ref={burgerRef}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              className={`-mr-2 flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-neutral-800/60 sm:hidden ${
                overlay ? "text-white/85 hover:text-white" : "text-neutral-300 hover:text-white"
              }`}
            >
              <BurgerIcon />
            </button>
          </div>
        </div>
      </header>

      {/* Phone side menu. Outside the header: its backdrop blur would otherwise trap this fixed layer inside it. */}
      <div className={`fixed inset-0 z-50 sm:hidden ${menuOpen ? "" : "pointer-events-none"}`} inert={!menuOpen}>
        <div
          aria-hidden
          onClick={() => setMenuOpen(false)}
          className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${menuOpen ? "opacity-100" : "opacity-0"}`}
        />
        <div
          id="site-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-neutral-800 bg-neutral-950 shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none ${
            menuOpen ? "translate-x-0" : "translate-x-full"
          }`}
          style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <div className="flex items-center justify-between px-5 py-3">
            <span className="font-serif text-xl tracking-tight text-white"><Wordmark /></span>
            <button
              ref={closeRef}
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-800/60 hover:text-white"
            >
              <CloseIcon />
            </button>
          </div>
          <nav className="flex flex-col px-3 pb-6 pt-2" aria-label="Site menu">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive(n.href) ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-lg font-semibold transition-colors ${
                  isActive(n.href) ? "text-white" : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                }`}
              >
                {/* Accent bar beside the current page. */}
                <span aria-hidden className={`h-5 w-0.5 rounded-full ${isActive(n.href) ? "bg-accent" : "bg-transparent"}`} />
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </>
  );
}

function BurgerIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
