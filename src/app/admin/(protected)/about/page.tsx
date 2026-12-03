import { getAboutPhoto, getGear, getHiddenGear, getSocialLinks } from "@/lib/about/queries";
import { getSetting } from "@/lib/settings/queries";
import { AboutTextEditor, GearEditor, PortraitEditor, SocialLinksEditor } from "./AboutEditors";

export const dynamic = "force-dynamic";

export default async function AdminAboutPage() {
  const [heading, text, photo, gear, hidden, socials] = await Promise.all([
    getSetting("about.heading"),
    getSetting("about.text"),
    getAboutPhoto(),
    getGear(),
    getHiddenGear(),
    getSocialLinks(),
  ]);

  const section = "space-y-3 border-t border-neutral-800 pt-6";
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">About</h1>
        <p className="mt-1 text-sm text-neutral-400">
          The public <a href="/about" target="_blank" className="underline">About page</a>, and the social links in the site&apos;s footer.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Portrait</h2>
        <PortraitEditor initial={photo} />
      </section>

      <section className={section}>
        <h2 className="font-medium">Text</h2>
        <AboutTextEditor initialHeading={heading} initialText={text} />
      </section>

      <section className={section}>
        <div>
          <h2 className="font-medium">Social links</h2>
          <p className="text-sm text-neutral-500">Shown as icons in the footer of every page, and with their names on the About page.</p>
        </div>
        <SocialLinksEditor initial={socials} />
      </section>

      <section className={section}>
        <div>
          <h2 className="font-medium">What I shoot with</h2>
          <p className="text-sm text-neutral-500">
            Found in your public photos&apos; camera details, with how many photos each took. Untick any you don&apos;t want listed (a phone, say).
          </p>
        </div>
        <GearEditor gear={gear} initialHidden={hidden} />
      </section>
    </div>
  );
}
