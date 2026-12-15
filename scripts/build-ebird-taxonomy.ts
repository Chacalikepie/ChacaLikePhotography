/**
 * Rebuilds src/lib/species/ebird-taxonomy.json from the eBird/Clements taxonomy: every bird
 * species with its eBird code, names, banding code and place in the checklist (field-guide
 * order), as used by eBird and Merlin. Birds in the Wildlife picker come from this file.
 * Also writes the small ebird-families.json: each bird family's name and place, for the
 * Wildlife page's bird headings ("Herons, Egrets, and Bitterns").
 * Only needed when eBird publishes a new taxonomy (about once a year).
 *
 *   pnpm tsx scripts/build-ebird-taxonomy.ts
 */
import fs from "node:fs";

const URL = "https://api.ebird.org/v2/ref/taxonomy/ebird?fmt=csv";
const OUT = "src/lib/species/ebird-taxonomy.json";
const FAMILIES_OUT = "src/lib/species/ebird-families.json";

/** Minimal CSV parser (quoted fields may contain commas and doubled quotes). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function main() {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`eBird taxonomy download failed: ${res.status}`);
  const [header, ...rows] = parseCsv(await res.text());
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`The eBird taxonomy has no ${name} column any more`);
    return i;
  };
  const c = {
    sci: col("SCIENTIFIC_NAME"), common: col("COMMON_NAME"), code: col("SPECIES_CODE"), cat: col("CATEGORY"),
    pos: col("TAXON_ORDER"), banding: col("BANDING_CODES"), order: col("ORDER"), famSci: col("FAMILY_SCI_NAME"), famCommon: col("FAMILY_COM_NAME"),
  };

  // Compact rows: [code, common name, scientific name, checklist position, order, family, banding code].
  const species: [string, string, string, number, string, string, string][] = [];
  const families: Record<string, [number, string]> = {}; // family → [first position, common name]
  for (const r of rows) {
    if (r[c.cat] !== "species") continue;
    const pos = Number(r[c.pos]);
    species.push([r[c.code], r[c.common], r[c.sci], pos, r[c.order], r[c.famSci], r[c.banding].split(" ")[0] ?? ""]);
    if (r[c.famSci] && !(r[c.famSci] in families)) families[r[c.famSci]] = [pos, r[c.famCommon]]; // rows are in checklist order
  }
  const built = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(OUT, JSON.stringify({ source: URL, built, species }) + "\n");
  fs.writeFileSync(FAMILIES_OUT, JSON.stringify({ source: URL, built, families }) + "\n");
  console.log(`${species.length} species → ${OUT}; ${Object.keys(families).length} families → ${FAMILIES_OUT}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
