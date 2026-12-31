import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractSchedulePage } from "../src/lib/f1-html.mjs";
import { reconcileMatchStatuses } from "../src/lib/f1-match-status.mjs";
import { buildSnapshot } from "../src/lib/f1-schedule.mjs";
import { calculateStandings } from "../src/lib/f1-standings.mjs";

const htmlFixture = `
  <!doctype html>
  <html><body>
    <h1>SOCAL Fall League 2026 - 2027</h1>
    <h2>Male U10 - BU10 - F1 SD</h2>
    <table>
      <tr><th>Match #</th><th>Time</th><th>Home Team</th><th>Results</th><th>Away Team</th><th>Location</th><th>Host</th><th>Division</th></tr>
      <tr><td>1</td><td>Oct 05, 2026 9:00AM PDT</td><td>A &amp; B</td><td>2 - 1</td><td>C</td><td>Field</td><td>Host</td><td>BU10 - F1 SD</td></tr>
      <tr><td>2</td><td>Oct 11, 2026 9:25AM PDT Postponed</td><td>D</td><td>-</td><td>E</td><td>Field</td><td>Host</td><td>BU10 - F1 SD</td></tr>
      <tr><td>3</td><td>Oct 24, 2026 Postponed</td><td>F</td><td>-</td><td>G</td><td></td><td></td><td>BU10 - F1 SD</td></tr>
    </table>
  </body></html>
`;
const importedFixture = buildSnapshot(
  extractSchedulePage(htmlFixture),
  "2026-10-05T17:00:00.000Z",
);
assert.deepEqual(importedFixture.matches, [
  {
    matchNumber: "1",
    scheduledAt: "2026-10-05T09:00:00-07:00",
    homeTeam: "A & B",
    awayTeam: "C",
    homeScore: 2,
    awayScore: 1,
  },
  {
    matchNumber: "2",
    scheduledAt: "2026-10-11T09:25:00-07:00",
    homeTeam: "D",
    awayTeam: "E",
    homeScore: null,
    awayScore: null,
    status: "postponed",
  },
  {
    matchNumber: "3",
    scheduledAt: "2026-10-24",
    scheduledTimeMissing: true,
    homeTeam: "F",
    awayTeam: "G",
    homeScore: null,
    awayScore: null,
    status: "postponed",
  },
]);
assert.equal(importedFixture.sourceCapturedAt, "2026-10-05T17:00:00.000Z");
assert.equal(importedFixture.sourceMethod, "live-browser");
assert.throws(
  () => buildSnapshot(extractSchedulePage("<html><body>not a schedule</body></html>")),
  /expected event and division/,
  "invalid saved HTML must fail validation",
);
const truncatedHeading = htmlFixture.replace(
  "<h1>SOCAL Fall League 2026 - 2027</h1>",
  '<a class="navbar-brand-event" href="https://system.gotsport.com/org_event/events/48745">SOCAL - SOCAL Fall League 2...</a>',
);
assert.equal(buildSnapshot(extractSchedulePage(truncatedHeading)).matches.length, 3);
assert.throws(
  () => buildSnapshot(extractSchedulePage(truncatedHeading.replace('/events/48745', '/events/48746'))),
  /expected event and division/,
);

const fixture = {
  refreshedAt: "2026-01-01T00:00:00Z",
  matches: [
    { homeTeam: "A", awayTeam: "B", homeScore: 1, awayScore: 0, scheduledAt: "2025-12-01T00:00:00Z" },
    { homeTeam: "C", awayTeam: "D", homeScore: 1, awayScore: 1, scheduledAt: "2025-12-01T00:00:00Z" },
    { homeTeam: "A", awayTeam: "C", homeScore: null, awayScore: null, scheduledAt: "2026-02-01T00:00:00Z" },
    { homeTeam: "C", awayTeam: "A", homeScore: null, awayScore: null, scheduledAt: "2026-02-02T00:00:00Z" },
    { homeTeam: "A", awayTeam: "B", homeScore: null, awayScore: null, scheduledAt: "2026-02-03T00:00:00Z" },
    { homeTeam: "A", awayTeam: "D", homeScore: null, awayScore: null, scheduledAt: "2026-02-04T00:00:00Z", status: "cancelled" },
    { homeTeam: "B", awayTeam: "D", homeScore: null, awayScore: null, scheduledAt: "2026-02-05T00:00:00Z", status: "postponed" },
  ],
};
const fixtureCalculation = calculateStandings(fixture);
const fixtureStandings = fixtureCalculation.standings;
assert.deepEqual(
  fixtureStandings.map(({ team, rank }) => [team, rank]),
  [["A", 1], ["C", 2], ["D", 2], ["B", 4]],
  "equal points and goal difference must produce a shared competition rank",
);
assert.equal(
  fixtureStandings.find((team) => team.team === "A").remainingSos,
  2 / 3,
  "Remaining SOS must count the same opponent once per future match",
);
assert.deepEqual(
  Object.fromEntries(
    fixtureStandings.map((team) => [team.team, team.sosRank]),
  ),
  { A: 3, C: 1, D: null, B: 1 },
  "SOS rank must use descending full-precision values, shared competition ranks, and exclude unavailable SOS",
);
assert.equal(
  fixtureCalculation.cancelledMatches.length,
  1,
  "cancelled matches must be reported separately",
);
assert.equal(
  fixtureCalculation.postponedMatches.length,
  1,
  "postponed matches must be reported separately",
);
assert.equal(
  fixtureCalculation.pendingResults.length,
  0,
  "cancelled matches must not be classified as pending",
);

const cancelledMatch = {
  matchNumber: "1",
  homeTeam: "A",
  awayTeam: "B",
  homeScore: null,
  awayScore: null,
  scheduledAt: "2026-10-03T09:00:00-07:00",
  status: "cancelled",
};
const priorStatusSnapshot = {
  refreshedAt: "2026-10-05T12:00:00Z",
  matches: [cancelledMatch],
};
const fetchedStatusSnapshot = {
  refreshedAt: "2026-10-06T12:00:00Z",
  matches: [{ ...cancelledMatch, status: undefined }],
};
assert.equal(
  reconcileMatchStatuses(priorStatusSnapshot, fetchedStatusSnapshot).matches[0]
    .status,
  "cancelled",
  "an unchanged schedule must not overwrite a cancellation",
);
assert.equal(
  reconcileMatchStatuses(
    {
      ...priorStatusSnapshot,
      matches: [{ ...cancelledMatch, status: "postponed" }],
    },
    fetchedStatusSnapshot,
  ).matches[0].status,
  "postponed",
  "an unchanged schedule must not overwrite a postponement",
);
const reconciledDateOnlyPostponement = reconcileMatchStatuses(
  {
    refreshedAt: "2026-10-24T20:00:00Z",
    matches: [
      (() => {
        const { scheduledTimeMissing, ...priorMatch } = importedFixture.matches[2];
        return {
          ...priorMatch,
          scheduledAt: "2026-10-24T12:15:00-07:00",
        };
      })(),
    ],
  },
  {
    refreshedAt: "2026-10-25T20:00:00Z",
    matches: [importedFixture.matches[2]],
  },
).matches[0];
assert.equal(
  reconciledDateOnlyPostponement.scheduledAt,
  "2026-10-24T12:15:00-07:00",
  "a date-only postponement must retain the prior kickoff time",
);
assert.equal(reconciledDateOnlyPostponement.status, "postponed");
assert.ok(!("scheduledTimeMissing" in reconciledDateOnlyPostponement));
const otherFixture = buildSnapshot(extractSchedulePage(htmlFixture.replace(
  "Oct 24, 2026 Postponed", "Nov 22, 2026 Other",
))).matches.find((match) => match.matchNumber === "3");
const otherPrior = {
  ...importedFixture.matches[2],
  scheduledAt: "2026-10-24T12:15:00-07:00",
};
delete otherPrior.scheduledTimeMissing;
const reconciledOther = reconcileMatchStatuses(
  { matches: [otherPrior] },
  { sourceCapturedAt: "2026-11-14T22:26:06Z", matches: [otherFixture] },
).matches[0];
assert.equal(reconciledOther.scheduledAt, otherPrior.scheduledAt);
assert.equal(reconciledOther.status, "postponed");
assert.equal(reconciledOther.sourceDateUnconfirmed, "2026-11-22");
assert.throws(
  () => reconcileMatchStatuses(undefined, { matches: [otherFixture] }),
  /unconfirmed date and no prior blocked fixture/,
);
assert.throws(
  () =>
    reconcileMatchStatuses(undefined, {
      refreshedAt: "2026-10-25T20:00:00Z",
      matches: [importedFixture.matches[2]],
    }),
  /omitted its kickoff time without a matching prior fixture date/,
  "a date-only blocked fixture must not invent a kickoff time",
);
assert.equal(
  reconcileMatchStatuses(priorStatusSnapshot, {
    ...fetchedStatusSnapshot,
    matches: [{ ...cancelledMatch, homeScore: 2, awayScore: 1, status: undefined }],
  }).matches[0].status,
  undefined,
  "a posted score must supersede a cancellation",
);
assert.equal(
  reconcileMatchStatuses(priorStatusSnapshot, {
    ...fetchedStatusSnapshot,
    matches: [{
      ...cancelledMatch,
      scheduledAt: "2026-10-10T09:00:00-07:00",
      status: undefined,
    }],
  }).matches[0].status,
  undefined,
  "a confirmed future reschedule must supersede a cancellation",
);

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const snapshot = JSON.parse(
  await readFile(path.join(repositoryRoot, "src/data/f1sd-matches.json"), "utf8"),
);

assert.equal(snapshot.event, "SOCAL Fall League 2026 - 2027");
assert.equal(snapshot.ageGender, "Male U10");
assert.equal(snapshot.division, "BU10 - F1 SD");
assert.ok(Number.isFinite(Date.parse(snapshot.sourceCapturedAt)));
assert.equal(snapshot.sourceMethod, "saved-html");
assert.ok(Number.isFinite(Date.parse(snapshot.importedAt)));
assert.ok(snapshot.matches.length > 0, "snapshot must contain real matches");
assert.equal(
  new Set(snapshot.matches.map((match) => match.matchNumber)).size,
  snapshot.matches.length,
  "match numbers must be unique",
);

for (const match of snapshot.matches) {
  assert.match(match.matchNumber, /^\d+$/);
  assert.ok(Number.isFinite(Date.parse(match.scheduledAt)));
  assert.ok(match.homeTeam);
  assert.ok(match.awayTeam);
  assert.notEqual(match.homeTeam, match.awayTeam);
  assert.equal(match.homeScore === null, match.awayScore === null);
  assert.ok(
    match.status === undefined ||
      match.status === "cancelled" ||
      match.status === "postponed",
    `match ${match.matchNumber} has an unsupported status`,
  );
  if (match.status === "cancelled" || match.status === "postponed") {
    assert.equal(match.homeScore, null, "blocked matches must not have scores");
  }
}

for (let index = 1; index < snapshot.matches.length; index += 1) {
  const previous = snapshot.matches[index - 1];
  const current = snapshot.matches[index];
  assert.ok(
    Date.parse(previous.scheduledAt) < Date.parse(current.scheduledAt) ||
      (previous.scheduledAt === current.scheduledAt &&
        Number(previous.matchNumber) < Number(current.matchNumber)),
    "matches must be sorted by scheduled time and match number",
  );
}

const { standings, pendingResults, cancelledMatches, postponedMatches } =
  calculateStandings(snapshot);
const scoredMatches = snapshot.matches.filter((match) => match.homeScore !== null);

assert.equal(
  standings.reduce((sum, team) => sum + team.played, 0),
  scoredMatches.length * 2,
  "each scored match must add two appearances",
);
assert.equal(
  standings.reduce((sum, team) => sum + team.wins, 0),
  standings.reduce((sum, team) => sum + team.losses, 0),
  "total wins must equal total losses",
);
assert.equal(
  standings.reduce((sum, team) => sum + team.goalsFor, 0),
  standings.reduce((sum, team) => sum + team.goalsAgainst, 0),
  "total goals for must equal total goals against",
);

for (const team of standings) {
  assert.equal(team.played, team.wins + team.draws + team.losses);
  assert.equal(team.points, team.wins * 3 + team.draws);
  assert.equal(team.goalDifference, team.goalsFor - team.goalsAgainst);

  const futureMatches = snapshot.matches.filter(
    (match) =>
      match.homeScore === null &&
      match.status !== "cancelled" &&
      match.status !== "postponed" &&
      Date.parse(match.scheduledAt) > Date.parse(snapshot.sourceCapturedAt) &&
      (match.homeTeam === team.team || match.awayTeam === team.team),
  );
  const opponentPpg = futureMatches.map((match) => {
    const opponentName =
      match.homeTeam === team.team ? match.awayTeam : match.homeTeam;
    const opponent = standings.find((entry) => entry.team === opponentName);
    return opponent.played ? opponent.points / opponent.played : null;
  });
  const expectedSos =
    opponentPpg.length > 0 && opponentPpg.every((value) => value !== null)
      ? opponentPpg.reduce((sum, value) => sum + value, 0) /
        opponentPpg.length
      : null;

  assert.equal(team.remainingSos, expectedSos);
}

const teamsByRemainingSos = standings
  .filter((team) => team.remainingSos !== null)
  .sort((a, b) => b.remainingSos - a.remainingSos);

teamsByRemainingSos.forEach((team, index) => {
  const previous = teamsByRemainingSos[index - 1];
  const expectedRank =
    previous && previous.remainingSos === team.remainingSos
      ? previous.sosRank
      : index + 1;
  assert.equal(
    team.sosRank,
    expectedRank,
    `${team.team} has an incorrect SOS rank`,
  );
});

for (const team of standings.filter((entry) => entry.remainingSos === null)) {
  assert.equal(team.sosRank, null, "unavailable SOS must not receive a rank");
}

for (let index = 1; index < standings.length; index += 1) {
  const previous = standings[index - 1];
  const current = standings[index];
  assert.ok(
    previous.points > current.points ||
      (previous.points === current.points &&
        previous.goalDifference >= current.goalDifference),
    "standings must be sorted by points, then goal difference",
  );
  assert.equal(
    current.rank === previous.rank,
    current.points === previous.points &&
      current.goalDifference === previous.goalDifference,
    "rank must be shared exactly when points and goal difference are equal",
  );
}

assert.deepEqual(
  pendingResults.map((match) => match.matchNumber),
  snapshot.matches
    .filter(
      (match) =>
        match.homeScore === null &&
        match.status !== "cancelled" &&
        match.status !== "postponed" &&
        Date.parse(match.scheduledAt) <= Date.parse(snapshot.sourceCapturedAt),
    )
    .map((match) => match.matchNumber),
);
assert.deepEqual(
  cancelledMatches.map((match) => match.matchNumber),
  snapshot.matches
    .filter((match) => match.status === "cancelled" && match.homeScore === null)
    .map((match) => match.matchNumber),
);
assert.deepEqual(
  postponedMatches.map((match) => match.matchNumber),
  snapshot.matches
    .filter((match) => match.status === "postponed" && match.homeScore === null)
    .map((match) => match.matchNumber),
);

console.log(
  `Verified ${standings.length} teams across ${snapshot.matches.length} matches: ${scoredMatches.length} scored, ${cancelledMatches.length} cancelled, ${postponedMatches.length} postponed, ${pendingResults.length} pending result(s).`,
);
