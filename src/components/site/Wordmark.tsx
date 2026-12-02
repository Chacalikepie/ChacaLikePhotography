/**
 * The site's wordmark: ChacaLike in the text colour, Photography in the accent.
 * `plain` drops the accent (over the home page photo, where white reads better).
 */
export function Wordmark({ plain = false }: { plain?: boolean }) {
  return (
    <>
      ChacaLike<span className={plain ? undefined : "text-accent"}>Photography</span>
    </>
  );
}
