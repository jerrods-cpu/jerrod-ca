import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { load } from "cheerio";
import { divisions, divisionUrl } from "../src/lib/f1-divisions.mjs";
import { EVENT_NAME } from "../src/lib/f1-schedule.mjs";
import { calculateStandings } from "../src/lib/f1-standings.mjs";
import { readGotSportPdf } from "./read-gotsport-pdf.mjs";

const output = new URL("../src/data/statecup-fall-records.json", import.meta.url);
const pdfEnds = { sd: "SD", central: "Central", east: "East", north: "North", "north-ii": "North2", south: "South", west: "West" };
const defaults = [...divisions.map(({ key }) => `122926_F1${pdfEnds[key]}.pdf`), "122926_Elite.pdf"];
const verify = process.argv.includes("--check");
const paths = process.argv.slice(2).filter((arg) => arg !== "--check");
const sources = await Promise.all((paths.length ? paths : defaults).map(readGotSportPdf));
const normalizePdfName = (name) => name.normalize("NFKC").replace(/\s/g, "").toLowerCase();
const hasScore = (match) => Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore);

function readTeamIds(snapshot, division) {
  const source = snapshot.sourceFile ?? "111426_GotSport.html";
  const $ = load(readFileSync(source, "utf8"));
  if ($("input[name=event_id]").val() !== division.eventId || $("input[name=group]").val() !== division.groupId) {
    throw new Error(`${source}: unexpected Fall League event or group.`);
  }

  const ids = new Map();
  $("table a[href*='?team=']").each((_, link) => {
    const url = new URL($(link).attr("href"), divisionUrl(division));
    const id = url.searchParams.get("team");
    if (url.origin !== "https://system.gotsport.com" ||
        url.pathname !== `/org_event/events/${division.eventId}/schedules` || !/^\d+$/.test(id ?? "")) return;
    const name = $(link).text().replace(/\s+/g, " ").trim();
    if (!ids.has(name)) ids.set(name, new Set());
    ids.get(name).add(id);
  });
  return ids;
}

function scoresFrom(row) {
  if (row.result === "-") return { homeScore: null, awayScore: null };
  const [homeScore, awayScore] = row.result.split("-").map(Number);
  return { homeScore, awayScore };
}

function reconcile(division, pdf) {
  const snapshot = JSON.parse(readFileSync(new URL(`../src/data/${division.file}`, import.meta.url), "utf8"));
  const ids = readTeamIds(snapshot, division);
  const rows = new Map(pdf.matches.map((match) => [match.number, match]));
  if (snapshot.sourceUrl !== divisionUrl(division) || rows.size !== snapshot.matches.length) {
    throw new Error(`${pdf.file}: fixture coverage or division identity disagrees with the Fall League snapshot.`);
  }

  let addedScores = 0;
  const conflicts = [];
  const snapshotAt = snapshot.sourceCapturedAt ?? snapshot.refreshedAt;
  const newerPdf = Date.parse(pdf.createdAt) >= Date.parse(snapshotAt);
  const matches = snapshot.matches.map((match) => {
    const row = rows.get(match.matchNumber);
    if (!row || normalizePdfName(row.home) !== normalizePdfName(match.homeTeam) ||
        normalizePdfName(row.away) !== normalizePdfName(match.awayTeam)) {
      throw new Error(`${pdf.file}: fixture ${match.matchNumber} has missing or different teams.`);
    }
    const latest = scoresFrom(row);
    if (!hasScore(latest)) return match;
    if (hasScore(match) && (match.homeScore !== latest.homeScore || match.awayScore !== latest.awayScore)) {
      if (Math.sign(match.homeScore - match.awayScore) !== Math.sign(latest.homeScore - latest.awayScore)) {
        throw new Error(`${pdf.file}: fixture ${match.matchNumber} has conflicting outcomes. Verify the result before importing.`);
      }
      conflicts.push({ matchNumber: match.matchNumber, snapshot: `${match.homeScore}-${match.awayScore}`, pdf: row.result, selected: newerPdf ? "pdf" : "snapshot" });
      if (!newerPdf) return match;
    }
    if (!hasScore(match)) addedScores++;
    const { status, ...fixture } = match;
    return { ...fixture, ...latest };
  });

  return {
    matches, ids, addedScores, conflicts,
    asOf: newerPdf ? pdf.createdAt : snapshotAt,
  };
}

function readPreElite(pdf) {
  // These numbered December 12 fixtures are two semifinals and a final.
  const postseason = new Set(["31560", "31561", "31562"]);
  if (pdf.matches.filter((row) => postseason.has(row.number)).length !== postseason.size) {
    throw new Error(`${pdf.file}: review the Pre-Elite regular-season and playoff fixture IDs.`);
  }
  const rows = pdf.matches.filter((row) => !postseason.has(row.number));
  const names = new Map();
  for (const row of rows) {
    for (const name of [row.home, row.away]) {
      const key = normalizePdfName(name);
      if (!names.has(key) || /- /.test(names.get(key)) && !/- /.test(name)) names.set(key, name);
    }
  }
  if (rows.length !== 98 || names.size !== 14) throw new Error(`${pdf.file}: unexpected Pre-Elite regular-season coverage.`);
  const matches = rows.map((row) => ({
    matchNumber: row.number,
    scheduledAt: new Date(`${row.date} 12:00:00 -0800`).toISOString(),
    homeTeam: names.get(normalizePdfName(row.home)),
    awayTeam: names.get(normalizePdfName(row.away)),
    ...scoresFrom(row),
  }));
  return { matches, ids: new Map(), asOf: pdf.createdAt, excludedPlayoffMatches: [...postseason] };
}

function possibleStandingChange(team, rival, unscored) {
  const relevant = unscored.filter((match) => [match.homeTeam, match.awayTeam].some((name) => name === team.team || name === rival.team));
  // One match can change the points gap by up to three, including direct meetings.
  // If the gap can reach zero, a scoreline can also affect the goal-difference tiebreaker.
  return relevant.length > 0 && Math.abs(team.points - rival.points) <= 3 * relevant.length;
}

function divisionRecords(pdf, division) {
  const { matches, ids, asOf, ...audit } = division ? reconcile(division, pdf) : readPreElite(pdf);
  const { standings } = calculateStandings({ matches, sourceCapturedAt: asOf });
  const unscored = matches.filter((match) => !hasScore(match) && match.status !== "cancelled");
  return {
    eventId: "48745", groupId: division?.groupId ?? null, division: pdf.division,
    label: division ? division.name.replace("BU10 - F1 ", "") : "Pre-Elite 7v7",
    asOf, source: pdf.file, fixtures: matches.length, scored: matches.filter(hasScore).length, ...audit,
    teams: standings.map((team) => {
      const { team: name, rank, wins, draws, losses, points, goalDifference } = team;
      const teamIds = [...(ids.get(name) ?? [])];
      if (division && !teamIds.length) throw new Error(`${pdf.file}: no HTML team ID for ${name}.`);
      const rivals = standings.filter((other) => other !== team);
      const shared = rivals.some((other) => other.rank === rank);
      const provisional = rivals.some((other) => possibleStandingChange(team, other, unscored));
      return { name, teamIds, rank, shared, provisional, wins, draws, losses, points, goalDifference };
    }),
  };
}

const expected = new Map(divisions.map((division) => [division.name, division]));
expected.set("BU10 - Pre-Elite 7v7", null);
const byDivision = new Map(sources.map((pdf) => [pdf.division, pdf]));
if (sources.length !== expected.size || byDivision.size !== expected.size ||
    sources.some((pdf) => pdf.competition !== EVENT_NAME || pdf.ageGender !== "Male U10" || !expected.has(pdf.division))) {
  throw new Error("Provide one Fall League 2026–27 Male U10 PDF for each of the seven configured divisions and Pre-Elite 7v7.");
}
const records = [...expected].map(([name, division]) => divisionRecords(byDivision.get(name), division));
const serialized = `${JSON.stringify({ competition: EVENT_NAME, records }, null, 2)}\n`;
if (verify) {
  if (serialized !== readFileSync(output, "utf8")) throw new Error("Fall records do not reproduce from the current sources.");
} else {
  const temporary = new URL(`${output.href}.tmp`);
  writeFileSync(temporary, serialized);
  renameSync(temporary, output);
}
for (const record of records) {
  console.log(`${record.division}: ${record.teams.length} teams, ${record.scored}/${record.fixtures} scored, ${record.teams.filter((team) => team.provisional).length} provisional placements.`);
}
