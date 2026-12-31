import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractSchedulePage } from "../src/lib/f1-html.mjs";
import { divisions } from "../src/lib/f1-divisions.mjs";
import { buildSnapshot, prepareSnapshot, saveSnapshot } from "../src/lib/f1-schedule.mjs";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function main() {
  const inputs = process.argv.slice(2);
  if (!inputs.length) throw new Error("Usage: npm run import:f1sd -- file.html [file2.html ...]");
  const prepared = [];
  const seen = new Set();
  for (const input of inputs) {
    const inputPath = path.resolve(input);
    const [html, inputStat] = await Promise.all([readFile(inputPath, "utf8"), stat(inputPath)]);
    const page = extractSchedulePage(html);
    const division = divisions.find((item) => item.eventId === page.eventId && item.groupId === page.groupId);
    if (!division || !page.eventLinkVerified) throw new Error(`${input}: unknown or unverified event/group.`);
    if (seen.has(division.groupId)) throw new Error(`${input}: duplicate input for ${division.name}.`);
    seen.add(division.groupId);
    const fetchedSnapshot = {
      ...buildSnapshot(page, {
        division,
        sourceCapturedAt: inputStat.mtime.toISOString(),
        importedAt: new Date().toISOString(),
        sourceMethod: "saved-html",
      }),
      sourceFile: path.basename(inputPath),
      sourceTimeBasis: "file-modified",
    };
    const snapshotPath = path.join(repositoryRoot, "src/data", division.file);
    let previous;
    try { previous = JSON.parse(await readFile(snapshotPath, "utf8")); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    prepareSnapshot(fetchedSnapshot, previous);
    prepared.push({ fetchedSnapshot, snapshotPath, input, division });
  }

  for (const item of prepared) {
    const { snapshot, rescheduledMatches } = await saveSnapshot(item.fetchedSnapshot, item.snapshotPath);
    const scored = snapshot.matches.filter((match) => match.homeScore !== null).length;
    console.log(`Imported ${item.division.name}: ${snapshot.matches.length} matches, ${scored} scored, ${rescheduledMatches.length} rescheduled, schedule ${snapshot.scheduleComplete ? "complete" : "incomplete"} (${item.input}).`);
  }
}

main().catch((error) => {
  console.error(`Import failed: ${error.message}`);
  process.exitCode = 1;
});
