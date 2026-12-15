/**
 * Links birds that aren't linked to eBird yet (e.g. picked from iNaturalist before birds came
 * from eBird) to their eBird species, matched by scientific name. They get eBird's names,
 * classification and checklist order. URLs (slugs), write-ups and photos are kept.
 *
 *   pnpm tsx scripts/link-birds-to-ebird.ts                                            # local database
 *   node --env-file=.env.live node_modules/tsx/dist/cli.mjs scripts/link-birds-to-ebird.ts   # live database
 *
 * Birds it can't match are listed, so you can fix them under Admin → Wildlife.
 */
import { PrismaClient } from "@prisma/client";
import { birdByScientificName, ebirdFields } from "../src/lib/species/ebird";

if (!process.env.DATABASE_URL) {
  try { process.loadEnvFile(".env"); } catch { /* env may come from the shell */ }
}

async function main() {
  const db = new PrismaClient();
  try {
    const unlinked = await db.species.findMany({
      where: { group: "BIRDS", ebirdCode: null },
      select: { id: true, commonName: true, scientificName: true },
    });
    let linked = 0;
    for (const s of unlinked) {
      const b = s.scientificName ? birdByScientificName(s.scientificName) : null;
      if (!b) {
        console.log(`  No eBird match: ${s.commonName} (${s.scientificName ?? "no scientific name"})`);
        continue;
      }
      if (await db.species.findUnique({ where: { ebirdCode: b.code }, select: { id: true } })) {
        console.log(`  ${s.commonName}: another species is already ${b.commonName}; merge them by hand`);
        continue;
      }
      await db.species.update({ where: { id: s.id }, data: ebirdFields(b) });
      console.log(`  ${s.commonName} → ${b.commonName} (${b.code})`);
      linked++;
    }
    console.log(`Linked ${linked} of ${unlinked.length} unlinked bird(s) to eBird.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
