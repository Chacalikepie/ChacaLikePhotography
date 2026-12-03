import { z } from "zod";

/** The social sites an icon exists for (see components/site/SocialIcons.tsx), in menu order. */
export const SOCIAL_PLATFORMS = {
  instagram: { label: "Instagram", placeholder: "https://instagram.com/yourname" },
  ebird: { label: "eBird", placeholder: "https://ebird.org/profile/…" },
  inaturalist: { label: "iNaturalist", placeholder: "https://www.inaturalist.org/people/yourname" },
  linkedin: { label: "LinkedIn", placeholder: "https://www.linkedin.com/in/yourname" },
  email: { label: "Email", placeholder: "you@example.com" },
  website: { label: "Website", placeholder: "https://…" },
} as const;
export type SocialPlatform = keyof typeof SOCIAL_PLATFORMS;
export const PLATFORM_KEYS = Object.keys(SOCIAL_PLATFORMS) as SocialPlatform[];

export type SocialLink = { platform: SocialPlatform; url: string };

const linkSchema = z
  .object({ platform: z.enum(PLATFORM_KEYS as [SocialPlatform, ...SocialPlatform[]]), url: z.string().trim().min(1).max(500) })
  .superRefine((l, ctx) => {
    const ok = l.platform === "email" ? z.email().safeParse(l.url).success : /^https?:\/\/[^\s]+\.[^\s]+$/i.test(l.url);
    if (!ok) {
      ctx.addIssue({
        code: "custom",
        message: l.platform === "email"
          ? `"${l.url}" isn't an email address`
          : `${SOCIAL_PLATFORMS[l.platform].label}: use a full link starting with https://`,
      });
    }
  });
export const socialLinksSchema = z.array(linkSchema).max(20);

/** The saved links (a JSON setting), ignoring anything that no longer parses. */
export function parseSocialLinks(json: string): SocialLink[] {
  try {
    const raw = JSON.parse(json || "[]");
    return Array.isArray(raw) ? raw.filter((l) => linkSchema.safeParse(l).success) : [];
  } catch {
    return [];
  }
}

/** Where a link points: email addresses become mailto: links. */
export const socialHref = (l: SocialLink) => (l.platform === "email" ? `mailto:${l.url}` : l.url);
