export function isBracketPlaceholder(name) {
  return /^(?:TBD|BYE|Bracket [A-Z0-9]+ #\d+)$/i.test(name) || /\b(?:Winner|Loser)$/i.test(name);
}

export function groupByDateAndBracket(fixtures) {
  const dates = new Map();
  for (const fixture of fixtures) {
    if (!dates.has(fixture.dateKey)) dates.set(fixture.dateKey, { date: fixture.date, brackets: new Map() });
    const { brackets } = dates.get(fixture.dateKey);
    const bracket = fixture.bracket ?? "Knockout";
    if (!brackets.has(bracket)) brackets.set(bracket, []);
    brackets.get(bracket).push(fixture);
  }
  return [...dates].sort(([a], [b]) => a.localeCompare(b));
}

export function teamAnnotation(name, mappings, fall) {
  if (isBracketPlaceholder(name)) return { text: "", provisional: false };
  const mapping = Object.hasOwn(mappings, name) ? mappings[name] : undefined;
  if (!mapping || mapping.unavailable) return { text: "(record unavailable)", provisional: false };

  const division = fall.records.find((entry) => entry.division === mapping.division);
  const team = division?.teams.find((entry) => mapping.leagueTeamId
    ? entry.teamIds.includes(mapping.leagueTeamId)
    : entry.name === mapping.leagueTeam);
  if (!team || team.name !== mapping.leagueTeam) throw new Error(`Review the Fall League mapping for ${name}.`);

  const placement = Number.isInteger(team.rank) ? `#${team.shared ? "T" : ""}${team.rank} ${division.label}` : division.label;
  const record = team.wins + team.draws + team.losses ? `${team.wins}–${team.draws}–${team.losses}` : "record unavailable";
  return { text: `(${placement}, ${record})`, provisional: team.provisional };
}
