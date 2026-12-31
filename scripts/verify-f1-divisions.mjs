import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { divisions, divisionUrl } from "../src/lib/f1-divisions.mjs";
import { extractSchedulePage } from "../src/lib/f1-html.mjs";
import { buildSnapshot, prepareSnapshot } from "../src/lib/f1-schedule.mjs";
import { reconcileMatchStatuses } from "../src/lib/f1-match-status.mjs";
import { calculateStandings } from "../src/lib/f1-standings.mjs";

for (const division of divisions) {
  const snapshot = JSON.parse(await readFile(new URL(`../src/data/${division.file}`, import.meta.url), "utf8"));
  assert.equal(snapshot.sourceUrl, divisionUrl(division));
  assert.equal(snapshot.division, division.name);
  assert.equal(new Set(snapshot.matches.map((m) => m.matchNumber)).size, snapshot.matches.length);
  const calc = calculateStandings(snapshot);
  assert.equal(calc.standings.length, division.teams);
  const scored = snapshot.matches.filter((m) => m.homeScore !== null);
  assert.equal(calc.standings.reduce((sum, team) => sum + team.played, 0), scored.length * 2);
  for (const team of calc.standings) {
    const games = scored.filter((m) => m.homeTeam === team.team || m.awayTeam === team.team);
    let wins = 0, draws = 0, losses = 0, gf = 0, ga = 0;
    for (const game of games) {
      const home = game.homeTeam === team.team;
      const a = home ? game.homeScore : game.awayScore;
      const b = home ? game.awayScore : game.homeScore;
      gf += a; ga += b;
      if (a > b) wins++; else if (a === b) draws++; else losses++;
    }
    assert.deepEqual([team.played, team.wins, team.draws, team.losses, team.goalsFor, team.goalsAgainst, team.points, team.goalDifference],
      [games.length, wins, draws, losses, gf, ga, wins * 3 + draws, gf - ga]);
    const opponents = snapshot.matches.filter((m) => m.homeScore === null && !m.status && Date.parse(m.scheduledAt) > Date.parse(snapshot.sourceCapturedAt) && (m.homeTeam === team.team || m.awayTeam === team.team)).map((m) => calc.standings.find((t) => t.team === (m.homeTeam === team.team ? m.awayTeam : m.homeTeam)));
    const expected = snapshot.scheduleComplete !== false && opponents.length && opponents.every((t) => t.played) ? opponents.reduce((sum, t) => sum + t.points / t.played, 0) / opponents.length : null;
    assert.equal(team.remainingSos, expected);
    const rank = expected === null ? null : 1 + calc.standings.filter((t) => t.remainingSos !== null && t.remainingSos > expected).length;
    assert.equal(team.sosRank, rank);
    assert.equal(team.rank, 1 + calc.standings.filter((t) => t.points > team.points || (t.points === team.points && t.goalDifference > team.goalDifference)).length);
  }
  const sourceFile = snapshot.sourceFile ?? "111426_GotSport.html";
  let html;
  try { html = await readFile(new URL(`../${sourceFile}`, import.meta.url), "utf8"); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  if (html) {
    const page = extractSchedulePage(html);
    assert.equal(page.eventId, division.eventId);
    assert.equal(page.groupId, division.groupId);
    assert.ok(page.eventLinkVerified);
    const fromSource = buildSnapshot(page, { division, sourceCapturedAt: snapshot.sourceCapturedAt });
    assert.ok(fromSource.scheduleComplete, `${sourceFile} must have full coverage`);
    assert.deepEqual(reconcileMatchStatuses(snapshot, fromSource).matches, snapshot.matches);
  }
  console.log(`${division.name}: ${division.teams} teams, ${scored.length} scored, ${calc.pendingResults.length} pending, ${calc.cancelledMatches.length} cancelled, ${calc.postponedMatches.length} postponed${html ? "; source checked" : "; source file unavailable"}.`);
}

const [one, two] = divisions;
assert.throws(() => reconcileMatchStatuses({sourceUrl: divisionUrl(one), matches: []}, {sourceUrl: divisionUrl(two), matches: []}), /different event\/group/);
const sample = { sourceUrl: divisionUrl(one), sourceCapturedAt: "2026-11-01T00:00:00Z", matches: [
  { matchNumber: "1", homeTeam: "A", awayTeam: "B", homeScore: 1, awayScore: 0, scheduledAt: "2026-10-01T00:00:00Z" },
  { matchNumber: "2", homeTeam: "A", awayTeam: "B", homeScore: null, awayScore: null, scheduledAt: "2026-12-01T00:00:00Z" },
] };
assert.ok(calculateStandings(sample).standings.some((t) => t.remainingSos !== null));
assert.ok(calculateStandings({ ...sample, scheduleComplete: false }).standings.every((t) => t.remainingSos === null && t.sosRank === null));
assert.throws(() => prepareSnapshot({ ...sample, scheduleComplete: false }, sample), /not a complete schedule/);
const oldBlocked = { ...sample, matches: [{ ...sample.matches[1], status: "postponed", scheduledAt: "2026-10-01T00:00:00Z" }] };
const newBlocked = { ...sample, matches: [{ ...sample.matches[1], status: "postponed" }] };
assert.equal(reconcileMatchStatuses(oldBlocked, newBlocked).matches[0].status, "postponed");
console.log("Verified division isolation, incomplete-schedule SOS, and future postponement reconciliation.");
