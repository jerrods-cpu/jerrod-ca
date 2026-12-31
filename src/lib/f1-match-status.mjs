function hasScore(match) {
  return Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore);
}

function hasBlockingStatus(match) {
  return match?.status === "cancelled" || match?.status === "postponed";
}

export function reconcileMatchStatuses(previousSnapshot, nextSnapshot) {
  if (previousSnapshot?.sourceUrl && nextSnapshot.sourceUrl && previousSnapshot.sourceUrl !== nextSnapshot.sourceUrl) {
    throw new Error("Cannot reconcile different event/group snapshots.");
  }
  const previousMatches = new Map(
    (previousSnapshot?.matches ?? []).map((match) => [match.matchNumber, match]),
  );
  const sourceCapturedAt = Date.parse(
    nextSnapshot.sourceCapturedAt ?? nextSnapshot.refreshedAt,
  );

  const matches = nextSnapshot.matches
    .map((match) => {
      const previous = previousMatches.get(match.matchNumber);
      let normalizedMatch = match;

      if (match.scheduledTimeMissing) {
        if (match.sourceDateUnconfirmed) {
          if (!previous || !hasBlockingStatus(previous) || hasScore(match)) {
            throw new Error(
              `Match ${match.matchNumber} has an unconfirmed date and no prior blocked fixture to reconcile.`,
            );
          }
          const { scheduledTimeMissing, sourceDateUnconfirmed, ...otherMatch } = match;
          return {
            ...otherMatch,
            sourceDateUnconfirmed: match.scheduledAt,
            scheduledAt: previous.scheduledAt,
            status: previous.status,
          };
        }
        if (
          !previous ||
          previous.scheduledAt.slice(0, 10) !== match.scheduledAt
        ) {
          throw new Error(
            `Match ${match.matchNumber} omitted its kickoff time without a matching prior fixture date.`,
          );
        }

        const { scheduledTimeMissing, ...matchWithKnownTime } = match;
        normalizedMatch = {
          ...matchWithKnownTime,
          scheduledAt: previous.scheduledAt,
        };
      }

      if (hasScore(normalizedMatch)) {
        return normalizedMatch;
      }

      const hasConfirmedFutureReschedule =
        previous &&
        !hasBlockingStatus(normalizedMatch) &&
        normalizedMatch.scheduledAt !== previous.scheduledAt &&
        Date.parse(normalizedMatch.scheduledAt) > sourceCapturedAt;

      if (hasConfirmedFutureReschedule) {
        const { status, ...rescheduledMatch } = normalizedMatch;
        return rescheduledMatch;
      }

      if (hasBlockingStatus(normalizedMatch)) {
        return normalizedMatch;
      }

      return hasBlockingStatus(previous)
        ? { ...normalizedMatch, status: previous.status }
        : normalizedMatch;
    })
    .sort(
      (a, b) =>
        Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt) ||
        Number(a.matchNumber) - Number(b.matchNumber),
    );

  return {
    ...nextSnapshot,
    matches,
  };
}
