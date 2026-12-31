import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { readGotSportPdf } from "./read-gotsport-pdf.mjs";

const inputs = {
  "Boys U10 Super Cup": { slug: "elite-1", file: "EliteStateCup_schedule_pdf.pdf" },
  "Boys U10 Super Cup II": { slug: "elite-2", file: "Elite2StateCup_schedule_pdf.pdf" },
};
const output = new URL("../src/data/statecup-schedules.json", import.meta.url);
const verify = process.argv.includes("--check");
const paths = process.argv.slice(2).filter((arg) => arg !== "--check");
const sources = await Promise.all((paths.length ? paths : Object.values(inputs).map((input) => input.file)).map(readGotSportPdf));

const seen = new Set();
const schedules = sources.map(({ matches, ...pdf }) => {
  const metadata = inputs[pdf.division];
  if (!metadata || seen.has(pdf.division) || pdf.competition !== "SOCAL State Cup 2027 - Youngers - U7 - U14" || pdf.ageGender !== "Male U10") {
    throw new Error(`${pdf.file}: unexpected or duplicate tournament division.`);
  }
  seen.add(pdf.division);

  const fixtures = matches.map((match) => {
    const localDate = Date.parse(`${match.date} 12:00:00 UTC`);
    if (!match.date.endsWith("2027") || !Number.isFinite(localDate)) {
      throw new Error(`${pdf.file} match ${match.number}: invalid tournament date.`);
    }
    return { ...match, dateKey: new Date(localDate).toISOString().slice(0, 10) };
  });
  return { slug: metadata.slug, ...pdf, fixtures };
}).sort((a, b) => a.slug.localeCompare(b.slug));
if (seen.size !== Object.keys(inputs).length) throw new Error("Provide both Super Cup PDFs.");

const serialized = `${JSON.stringify(schedules, null, 2)}\n`;
if (verify) {
  if (serialized !== readFileSync(output, "utf8")) throw new Error("State Cup schedules do not reproduce from the supplied PDFs.");
} else {
  const temporary = new URL(`${output.href}.tmp`);
  writeFileSync(temporary, serialized);
  renameSync(temporary, output);
}
for (const schedule of schedules) console.log(`${schedule.division}: ${schedule.fixtures.length} fixtures from ${schedule.file}.`);
