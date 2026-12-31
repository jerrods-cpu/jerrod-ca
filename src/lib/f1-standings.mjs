export function calculateStandings(snapshot) {
  const teams = new Map();

  const getTeam = (name) => {
    if (!teams.has(name)) {
      teams.set(name, {
        team: name,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
        remainingSos: null,
        sosRank: null,
      });
    }

    return teams.get(name);
  };

  for (const match of snapshot.matches) {
    const home = getTeam(match.homeTeam);
    const away = getTeam(match.awayTeam);

    if (!Number.isInteger(match.homeScore) || !Number.isInteger(match.awayScore)) {
      continue;
    }

    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeScore;
    home.goalsAgainst += match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.wins += 1;
      away.losses += 1;
      home.points += 3;
    } else if (match.homeScore < match.awayScore) {
      away.wins += 1;
      home.losses += 1;
      away.points += 3;
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  for (const team of teams.values()) {
    team.goalDifference = team.goalsFor - team.goalsAgainst;
  }

  const sourceCapturedAt = Date.parse(
    snapshot.sourceCapturedAt ?? snapshot.refreshedAt,
  );
  const remainingOpponents = new Map(
    [...teams.keys()].map((teamName) => [teamName, []]),
  );
  const pendingResults = [];
  const cancelledMatches = [];
  const postponedMatches = [];

  for (const match of snapshot.matches) {
    if (Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore)) {
      continue;
    }

    if (match.status === "cancelled") {
      cancelledMatches.push(match);
      continue;
    }

    if (match.status === "postponed") {
      postponedMatches.push(match);
      continue;
    }

    if (Date.parse(match.scheduledAt) > sourceCapturedAt) {
      remainingOpponents.get(match.homeTeam).push(match.awayTeam);
      remainingOpponents.get(match.awayTeam).push(match.homeTeam);
    } else {
      pendingResults.push(match);
    }
  }

  for (const [teamName, opponents] of remainingOpponents) {
    if (snapshot.scheduleComplete === false) continue;
    if (opponents.length === 0) continue;

    const opponentPpg = opponents.map((opponentName) => {
      const opponent = teams.get(opponentName);
      return opponent.played > 0 ? opponent.points / opponent.played : null;
    });

    if (opponentPpg.every((value) => value !== null)) {
      teams.get(teamName).remainingSos =
        opponentPpg.reduce((sum, value) => sum + value, 0) /
        opponentPpg.length;
    }
  }

  const teamsByRemainingSos = [...teams.values()]
    .filter((team) => team.remainingSos !== null)
    .sort((a, b) => b.remainingSos - a.remainingSos);

  teamsByRemainingSos.forEach((team, index) => {
    const previous = teamsByRemainingSos[index - 1];
    team.sosRank =
      previous && previous.remainingSos === team.remainingSos
        ? previous.sosRank
        : index + 1;
  });

  const standings = [...teams.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalDifference - a.goalDifference ||
      a.team.localeCompare(b.team),
  );

  standings.forEach((team, index) => {
    const previous = standings[index - 1];
    team.rank =
      previous &&
      previous.points === team.points &&
      previous.goalDifference === team.goalDifference
        ? previous.rank
        : index + 1;
  });

  return { standings, pendingResults, cancelledMatches, postponedMatches };
}
