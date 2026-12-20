/**
 * A routing hint, set alongside an album's real access cookie when its password is entered.
 * The middleware can't look albums up, so it uses this (keyed by slug) to send the visitor to
 * the album's uncached page, which then checks the real, unforgeable cookie (lock.ts).
 * Forging the hint gains nothing: you just get the password prompt without the cache.
 * Edge-safe: used by the middleware.
 */
export const albumHintCookie = (slug: string) => `album-open-${encodeURIComponent(slug)}`;
