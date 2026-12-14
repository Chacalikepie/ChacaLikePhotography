// Editable site text, by key. Add a key here to make a new one editable.
export const SETTING_KEYS = [
  "home.intro", // Home page intro under the photo (Markdown)
  "wildlife.intro",
  "journal.intro", // Journal page intro (Markdown)
  "about.heading", // About page title, e.g. "Hi, I'm Chris"
  "about.text", // About page bio (Markdown)
  "about.photoId", // About page portrait: a photo id from the library
  "about.gearHidden", // JSON string[] of gear keys left off the About page
  "site.socials", // JSON SocialLink[]: icons in the footer and on the About page
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
