// Pure date-grouping helpers (no DB), so they're easy to unit test.

export type MonthGroup<T> = { key: string; year: number; month: number; label: string; photos: T[] };
export type YearGroup<T> = { year: number; months: MonthGroup<T>[]; count: number };

const monthName = (m: number) =>
  new Date(Date.UTC(2000, m - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" });

/**
 * Group photos (newest first) into year → month. takenAt is wall-clock-as-UTC,
 * as a Date (server) or ISO string (client-safe data).
 */
export function groupByYearMonth<T extends { takenAt: Date | string }>(photos: T[]): YearGroup<T>[] {
  const time = (p: T) => new Date(p.takenAt).getTime();
  const sorted = [...photos].sort((a, b) => time(b) - time(a));
  const years: YearGroup<T>[] = [];

  for (const photo of sorted) {
    const d = new Date(photo.takenAt);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;

    let y = years.at(-1);
    if (!y || y.year !== year) years.push((y = { year, months: [], count: 0 }));

    let m = y.months.at(-1);
    if (!m || m.month !== month) {
      y.months.push(
        (m = { key: `${year}-${String(month).padStart(2, "0")}`, year, month, label: `${monthName(month)} ${year}`, photos: [] }),
      );
    }
    m.photos.push(photo);
    y.count++;
  }
  return years;
}

/**
 * Group photos (most recently added first) by the day they were uploaded, in this
 * computer's time zone, inside year groups, for the library's "Recently added" sort.
 * createdAt is a real instant (unlike takenAt), so local time is right here.
 */
export function groupByAddedDay<T extends { createdAt: Date | string }>(photos: T[]): YearGroup<T>[] {
  const time = (p: T) => new Date(p.createdAt).getTime();
  const sorted = [...photos].sort((a, b) => time(b) - time(a));
  const years: YearGroup<T>[] = [];

  for (const photo of sorted) {
    const d = new Date(photo.createdAt);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const key = `${year}-${String(month).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    let y = years.at(-1);
    if (!y || y.year !== year) years.push((y = { year, months: [], count: 0 }));

    let g = y.months.at(-1);
    if (!g || g.key !== key) {
      const label = `Added ${d.toLocaleDateString("en", { weekday: "short", day: "numeric", month: "long", year: "numeric" })}`;
      y.months.push((g = { key, year, month, label, photos: [] }));
    }
    g.photos.push(photo);
    y.count++;
  }
  return years;
}
