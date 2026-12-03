import { SOCIAL_PLATFORMS, socialHref, type SocialLink, type SocialPlatform } from "@/lib/about/socials";

/**
 * Simple line icons for the social links, matching the site's other icons (24 × 24, 1.6
 * stroke, currentColor), rather than each site's own logo artwork.
 */
const ICONS: Record<SocialPlatform, React.ReactNode> = {
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  ebird: (
    // Bird, from Lucide (lucide.dev, ISC licence).
    <>
      <path d="M16 7h.01" />
      <path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20" />
      <path d="m20 7 2 .5-2 .5" />
      <path d="M10 18v3" />
      <path d="M14 17.75V21" />
      <path d="M7 18a6 6 0 0 0 3.84-10.61" />
    </>
  ),
  inaturalist: (
    // Leaf, from Lucide (lucide.dev, ISC licence).
    <>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </>
  ),
  linkedin: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M8 10.5v6" />
      <circle cx="8" cy="7.6" r="1" fill="currentColor" stroke="none" />
      <path d="M11.5 16.5v-6M11.5 13.3c0-1.8 1.1-2.9 2.5-2.9s2.5.9 2.5 2.7v3.4" />
    </>
  ),
  email: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3.8 6.8 12 12.8l8.2-6" />
    </>
  ),
  website: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17" />
    </>
  ),
};

export function SocialIcon({ platform, className = "h-5 w-5" }: { platform: SocialPlatform; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {ICONS[platform]}
    </svg>
  );
}

/** A row of icon links. `labels` writes each site's name beside its icon. */
export function SocialLinks({
  links, labels = false, className = "", iconClassName,
}: {
  links: SocialLink[];
  labels?: boolean;
  className?: string;
  iconClassName?: string;
}) {
  if (!links.length) return null;
  return (
    <ul className={`flex flex-wrap items-center ${labels ? "gap-x-6 gap-y-3" : "gap-4"} ${className}`}>
      {links.map((l, i) => {
        const name = SOCIAL_PLATFORMS[l.platform].label;
        const external = l.platform !== "email";
        return (
          <li key={i}>
            <a
              href={socialHref(l)}
              {...(external ? { target: "_blank", rel: "me noopener noreferrer" } : {})}
              aria-label={labels ? undefined : name}
              title={labels ? undefined : name}
              className="inline-flex items-center gap-2 text-neutral-400 transition-colors hover:text-accent"
            >
              <SocialIcon platform={l.platform} className={iconClassName} />
              {labels && <span className="text-sm font-medium">{name}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
