import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as cheerio from "cheerio";
import { divisions } from "../src/lib/f1-divisions.mjs";
import { calculateStandings } from "../src/lib/f1-standings.mjs";

const html = await readFile(new URL("../dist/f1sd/index.html", import.meta.url), "utf8");
const sitemap = await readFile(new URL("../dist/sitemap-0.xml", import.meta.url), "utf8");
const $ = cheerio.load(html);
assert.equal($('meta[name="robots"]').attr("content"), "noindex, nofollow");
assert.doesNotMatch(sitemap, /\/f1sd(?:\/|<)/);
const sections = $("section.division").toArray();
assert.equal(sections.length, divisions.length);
for (const [index, division] of divisions.entries()) {
  const section = $(sections[index]);
  assert.equal(section.find("h2").first().text(), division.name);
  const snapshot = JSON.parse(await readFile(new URL(`../src/data/${division.file}`, import.meta.url), "utf8"));
  const expected = calculateStandings(snapshot).standings;
  const rows = section.find("tbody tr").toArray();
  assert.equal(rows.length, expected.length);
  rows.forEach((row, i) => {
    const entry = expected[i];
    const values = $(row).children().toArray().map((cell) => $(cell).text().trim());
    assert.deepEqual(values, [entry.rank, entry.team, entry.played, entry.wins, entry.draws, entry.losses, entry.goalsFor, entry.goalsAgainst, `${entry.goalDifference > 0 ? "+" : ""}${entry.goalDifference}`, entry.points, entry.remainingSos === null ? "—" : entry.remainingSos.toFixed(2), entry.sosRank ?? "—"].map(String));
  });
}
console.log("Verified all seven rendered tables, division order, noindex/nofollow, and sitemap exclusion.");
