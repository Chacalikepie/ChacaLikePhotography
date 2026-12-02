// Editable site text, by key. Add a key here to make a new one editable.
export const SETTING_KEYS = ["wildlife.intro"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
