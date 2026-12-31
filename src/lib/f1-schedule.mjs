import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { reconcileMatchStatuses } from "./f1-match-status.mjs";
import { divisions, divisionUrl } from "./f1-divisions.mjs";

export const SOURCE_URL =
  "https://system.gotsport.com/org_event/events/48745/schedules?date=All&group=526946";
export const EVENT_NAME = "SOCAL Fall League 2026 - 2027";
export const DIVISION_HEADING = "Male U10 - BU10 - F1 SD";
export const DIVISION = "BU10 - F1 SD";

const EXPECTED_HEADERS = [
  "Match #",
  "Time",
  "Home Team",
  "Results",
  "Away Team",
  "Location",
  "Host",
  "Division",
];

function parseScheduledAt(rawTime, matchNumber, status) {
  const match = rawTime.match(
    /^([A-Z][a-z]{2}) (\d{2}), (\d{4})\s+(\d{1,2}):(\d{2})(AM|PM)\s+(PDT|PST)\b/,
  );

  if (!match) {
    const dateOnlyMatch = rawTime.match(
      /^([A-Z][a-z]{2}) (\d{2}), (\d{4})\s+(Cancelled|Canceled|Postponed|Other)\b/i,
    );

    if (dateOnlyMatch && (status || /^other$/i.test(dateOnlyMatch[4]))) {
      const [, monthName, day, year, label] = dateOnlyMatch;
      const months = {
        Jan: "01",
        Feb: "02",
        Mar: "03",
        Apr: "04",
        May: "05",
        Jun: "06",
        Jul: "07",
        Aug: "08",
        Sep: "09",
        Oct: "10",
        Nov: "11",
        Dec: "12",
      };

      return {
        scheduledAt: `${year}-${months[monthName]}-${day}`,
        scheduledTimeMissing: true,
        ...(/^other$/i.test(label) ? { sourceDateUnconfirmed: true } : {}),
      };
    }

    throw new Error(`Could not parse the scheduled time for match ${matchNumber}.`);
  }

  const [, monthName, day, year, hourText, minute, meridiem, zone] = match;
  const months = {
    Jan: "01",
    Feb: "02",
    Mar: "03",
    Apr: "04",
    May: "05",
    Jun: "06",
    Jul: "07",
    Aug: "08",
    Sep: "09",
    Oct: "10",
    Nov: "11",
    Dec: "12",
  };
  let hour = Number(hourText) % 12;
  if (meridiem === "PM") hour += 12;
  const offset = zone === "PDT" ? "-07:00" : "-08:00";

  return {
    scheduledAt: `${year}-${months[monthName]}-${day}T${String(hour).padStart(2, "0")}:${minute}:00${offset}`,
  };
}

function parseStatus(rawTime) {
  if (/\b(cancelled|canceled)\b/i.test(rawTime)) return "cancelled";
  if (/\bpostponed\b/i.test(rawTime)) return "postponed";
  return undefined;
}

export function buildSnapshot(page, options = {}) {
  const normalizedOptions =
    typeof options === "string" ? { sourceCapturedAt: options } : options;
  const sourceCapturedAt =
    normalizedOptions.sourceCapturedAt ?? new Date().toISOString();
  const sourceMethod = normalizedOptions.sourceMethod ?? "live-browser";
  const config = normalizedOptions.division ?? divisions[0];
  const divisionName = config.name;
  const divisionHeading = `Male U10 - ${divisionName}`;

  if (
    page.text.includes("Please verify to continue") ||
    page.text.includes("Verifying, please wait")
  ) {
    throw new Error("GotSport returned a CAPTCHA instead of the real schedule.");
  }

  if ((!page.text.includes(EVENT_NAME) && !page.eventLinkVerified) || !page.text.includes(divisionHeading)) {
    throw new Error(
      `The input did not contain the expected event and division (${divisionHeading}).`,
    );
  }

  const scheduleTables = page.tables.filter(
    (table) =>
      table.length > 1 &&
      EXPECTED_HEADERS.every((header, index) => table[0][index] === header),
  );

  const rows = scheduleTables.flatMap((table) => table.slice(1));
  if (rows.length === 0) {
    throw new Error("The input contained no real match rows.");
  }

  const matchesByNumber = new Map();

  for (const row of rows) {
    if (row.length < EXPECTED_HEADERS.length) {
      throw new Error("A GotSport match row did not contain all expected columns.");
    }

    const [matchNumber, time, homeTeam, scoreText, awayTeam, , , division] = row;
    if (!/^\d+$/.test(matchNumber) || !homeTeam || !awayTeam) {
      throw new Error("A GotSport match row was missing its number or team name.");
    }
    if (division !== divisionName) {
      throw new Error(
        `Match ${matchNumber} belongs to unexpected division ${JSON.stringify(division)}.`,
      );
    }

    const score = scoreText.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!score && scoreText !== "-" && scoreText !== "") {
      throw new Error(`Unrecognized result for match ${matchNumber}: ${JSON.stringify(scoreText)}.`);
    }
    const status = score ? undefined : parseStatus(time);
    const parsedMatch = {
      matchNumber,
      ...parseScheduledAt(time, matchNumber, status),
      homeTeam,
      awayTeam,
      homeScore: score ? Number(score[1]) : null,
      awayScore: score ? Number(score[2]) : null,
      ...(status ? { status } : {}),
    };
    const existing = matchesByNumber.get(matchNumber);

    if (existing && JSON.stringify(existing) !== JSON.stringify(parsedMatch)) {
      throw new Error(`Conflicting duplicate rows found for match ${matchNumber}.`);
    }

    matchesByNumber.set(matchNumber, parsedMatch);
  }

  const matches = [...matchesByNumber.values()].sort(
    (a, b) =>
      Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt) ||
      Number(a.matchNumber) - Number(b.matchNumber),
  );

  const teamCounts = new Map();
  for (const match of matches) {
    for (const team of [match.homeTeam, match.awayTeam]) {
      teamCounts.set(team, (teamCounts.get(team) ?? 0) + 1);
    }
  }
  const scheduleComplete = page.dateFilter === "All" &&
    teamCounts.size === config.teams &&
    [...teamCounts.values()].every((count) => count === config.matchesPerTeam);

  return {
    sourceUrl: divisionUrl(config),
    event: EVENT_NAME,
    ageGender: "Male U10",
    division: divisionName,
    scheduleComplete,
    sourceCapturedAt,
    sourceMethod,
    ...(normalizedOptions.importedAt
      ? { importedAt: normalizedOptions.importedAt }
      : {}),
    matches,
  };
}

export function prepareSnapshot(fetchedSnapshot, previousSnapshot) {
  if (previousSnapshot && previousSnapshot.sourceUrl !== fetchedSnapshot.sourceUrl) {
    throw new Error("Refusing to reconcile matches from different events or groups.");
  }
  if (previousSnapshot && !fetchedSnapshot.scheduleComplete) {
    throw new Error("The replacement is not a complete schedule; the existing snapshot was preserved.");
  }
  if (previousSnapshot) {
    const incomingIds = new Set(fetchedSnapshot.matches.map((match) => match.matchNumber));
    const missing = previousSnapshot.matches.filter((match) => !incomingIds.has(match.matchNumber));
    if (missing.length) throw new Error(`The replacement omits previous matches: ${missing.map((match) => match.matchNumber).join(", ")}.`);
  }

  const snapshot = reconcileMatchStatuses(previousSnapshot, fetchedSnapshot);
  const previousMatches = new Map(
    (previousSnapshot?.matches ?? []).map((match) => [match.matchNumber, match]),
  );
  const sourceCapturedAt = Date.parse(
    fetchedSnapshot.sourceCapturedAt ?? fetchedSnapshot.refreshedAt,
  );
  const rescheduledMatches = snapshot.matches.filter((match) => {
    const previous = previousMatches.get(match.matchNumber);
    return (
      previous &&
      previous.scheduledAt !== match.scheduledAt &&
      match.homeScore === null &&
      !match.status &&
      Date.parse(match.scheduledAt) > sourceCapturedAt
    );
  });
  return { snapshot, rescheduledMatches };
}

export async function saveSnapshot(fetchedSnapshot, snapshotPath) {
  let previousSnapshot;
  try {
    previousSnapshot = JSON.parse(await readFile(snapshotPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const { snapshot, rescheduledMatches } = prepareSnapshot(fetchedSnapshot, previousSnapshot);
  const temporaryPath = `${snapshotPath}.tmp`;

  await mkdir(path.dirname(snapshotPath), { recursive: true });
  await writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`);
  await rename(temporaryPath, snapshotPath);

  return { snapshot, rescheduledMatches };
}
