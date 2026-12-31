import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { load } from "cheerio";
import { isBracketPlaceholder, teamAnnotation } from "../src/lib/statecup.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const schedules = JSON.parse(read("src/data/statecup-schedules.json"));
const fall = JSON.parse(read("src/data/statecup-fall-records.json"));
const mappings = JSON.parse(read("src/data/statecup-team-mappings.json"));
const base = process.argv[2];
const paths = schedules.map((schedule) => `/statecup/${schedule.slug}/`);
const mappedTeams = new Set();

async function page(path) {
  if (!base) return read(`dist${path.endsWith("/") ? `${path}index.html` : path}`);
  const response = await fetch(new URL(path, base), { cache: "no-store", signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  return response.text();
}

for (const division of fall.records) {
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalDifference = 0;
  for (const team of division.teams) {
    assert.equal(team.points, 3 * team.wins + team.draws, team.name);
    const ahead = division.teams.filter((rival) => rival.points > team.points ||
      (rival.points === team.points && rival.goalDifference > team.goalDifference));
    assert.equal(team.rank, ahead.length + 1, team.name);
    assert.equal(team.shared, division.teams.some((rival) => rival !== team && rival.points === team.points && rival.goalDifference === team.goalDifference), team.name);
    wins += team.wins;
    losses += team.losses;
    draws += team.draws;
    goalDifference += team.goalDifference;
  }
  assert.equal(wins, losses, division.division);
  assert.equal(wins + draws / 2, division.scored, division.division);
  assert.equal(goalDifference, 0, division.division);
}

const sample = {
  records: [{ division: "BU10 - F1 North", label: "North", teams: [{ name: "Sample U10", teamIds: ["101"], rank: 2, shared: true, provisional: true, wins: 9, draws: 0, losses: 2 }] }],
};
assert.deepEqual(teamAnnotation("Sample Cup U10", {
  "Sample Cup U10": { division: "BU10 - F1 North", leagueTeam: "Sample U10", leagueTeamId: "101" },
}, sample), { text: "(#T2 North, 9–0–2)", provisional: true });

for (const [index, schedule] of schedules.entries()) {
  const path = paths[index];
  const $ = load(await page(path));
  assert.equal($("h1").text(), `${schedule.division} schedule`);
  assert.equal($("meta[name=robots]").attr("content"), "noindex, nofollow");
  assert.equal(new URL($("link[rel=canonical]").attr("href")).pathname, path);
  assert.equal($("[data-match]").length, schedule.fixtures.length);
  const realTeams = new Set();
  for (const match of schedule.fixtures) {
    const row = $(`[data-match='${match.number}']`);
    assert.equal(row.length, 1, match.number);
    assert.equal(row.closest(".schedule-date").attr("id"), `date-${match.dateKey}`);
    assert.equal(row.closest("[data-bracket]").attr("data-bracket"), match.bracket ?? "Knockout");
    assert.equal(row.find(".match-number").text(), `#${match.number}`);
    assert.equal(row.find(".kickoff").text(), match.time || "Time unavailable");
    assert.equal(row.find(".location").text(), match.location || "Location unavailable");
    assert.equal(row.find(".score").text().trim(), match.result === "-" ? "—" : match.result);

    for (const [side, name] of [["home", match.home], ["away", match.away]]) {
      const team = row.find(`[data-side='${side}']`);
      assert.equal(team.find(".team-name").text(), name);
      if (!isBracketPlaceholder(name)) {
        assert.ok(Object.hasOwn(mappings, name), `Review the mapping for ${name}.`);
        realTeams.add(name);
        mappedTeams.add(name);
      }
      const annotation = teamAnnotation(name, mappings, fall);
      assert.equal(team.find(".annotation").text(), annotation.text, name);
      assert.equal(team.find(".provisional").length, Number(annotation.provisional), name);
    }
  }

  const matched = [...realTeams].filter((name) => !mappings[name].unavailable);
  assert.equal(new Set(matched.map((name) => `${mappings[name].division}/${mappings[name].leagueTeam}`)).size, matched.length);
  console.log(`${path} ${schedule.fixtures.length} fixtures, ${matched.length}/${realTeams.size} teams matched.`);
}
assert.deepEqual([...mappedTeams].sort(), Object.keys(mappings).sort(), "Review obsolete or missing team mappings.");

const homepage = load(await page("/"));
assert.equal(homepage("header a[href*='/statecup/']").length, 0);
const sitemap = load(await page("/sitemap-index.xml"), { xml: true });
assert.ok(sitemap("sitemap loc").length > 0, "Missing sitemap entries.");
for (const link of sitemap("sitemap loc").toArray()) {
  const xml = await page(new URL(sitemap(link).text()).pathname);
  assert.doesNotMatch(xml, /\/statecup\//);
}
