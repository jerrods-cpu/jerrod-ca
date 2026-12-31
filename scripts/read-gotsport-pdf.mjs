import { execFile } from "node:child_process";
import { basename } from "node:path";
import { promisify } from "node:util";
import { load } from "cheerio";

const run = promisify(execFile);
const fixtureHeader = "# Time Home Team Results Away Team Location";
const dateHeading = /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), [A-Z][a-z]+ \d{1,2}, \d{4}$/;

export async function readGotSportPdf(file) {
  const [{ stdout: text }, { stdout: xml }, { stdout: info }] = await Promise.all([
    run("pdftotext", ["-layout", file, "-"], { maxBuffer: 4 * 1024 * 1024 }),
    run("pdftotext", ["-bbox-layout", file, "-"], { maxBuffer: 4 * 1024 * 1024 }),
    run("pdfinfo", ["-isodates", file]),
  ]);
  const createdAt = info.match(/^CreationDate:\s+(\S+)/m)?.[1].replace(/([+-]\d{2})$/, "$1:00");
  const competition = text.match(/^\s*(.+) Schedule\s*$/m)?.[1];
  const ageGender = text.match(/^\s*((?:Male|Female) U\d+), /m)?.[1];
  const division = text.match(/^\s*Division: (.+)$/m)?.[1];
  if (!createdAt || !Number.isFinite(Date.parse(createdAt)) || !competition || !ageGender || !division) {
    throw new Error(`${file}: missing or invalid GotSport schedule metadata.`);
  }

  const $ = load(xml, { xmlMode: true });
  const matches = [];
  for (const [index, page] of $("page").toArray().entries()) {
    let nextBracket = null;
    let bracket = null;
    let date;
    let columns;
    let match;
    const lines = new Map();
    for (const node of $(page).find("word")) {
      const word = $(node);
      const y = Number(word.attr("yMin")).toFixed(2);
      if (!lines.has(y)) lines.set(y, []);
      lines.get(y).push({ x: Number(word.attr("xMin")), right: Number(word.attr("xMax")), text: word.text() });
    }

    for (const [y, words] of [...lines].sort(([a], [b]) => Number(a) - Number(b))) {
      words.sort((a, b) => a.x - b.x);
      const line = words.map((word) => word.text).join(" ");
      if (/^Bracket [A-Z0-9]+$/.test(line)) {
        nextBracket = line;
        match = undefined;
      } else if (dateHeading.test(line)) {
        bracket = nextBracket;
        nextBracket = null;
        date = line;
        columns = match = undefined;
      } else if (line === fixtureHeader) {
        const [, time, home, , score, away, , location] = words;
        // The score is centered, while team names and location are left-aligned.
        const scoreStart = Math.min(score.x, score.x + score.right - away.x + 2);
        columns = [time.x, home.x, scoreStart, away.x, location.x];
        match = undefined;
        continue;
      } else if (/^\d+ of \d+$/.test(line)) {
        match = undefined;
      } else if (words[0].x < 35 && /^\d{3,}$/.test(words[0].text)) {
        if (!date || !columns) throw new Error(`${file}: undated fixture ${words[0].text}.`);
        match = { number: words[0].text, bracket, date, page: index + 1, cells: columns.map(() => []) };
        matches.push(match);
      }

      if (match) {
        for (const word of words) {
          const column = columns.findLastIndex((x) => word.x >= x - 0.1);
          if (column >= 0) match.cells[column].push({ text: word.text, y });
        }
      }
    }
  }

  const textNumbers = [...text.matchAll(/^[ \t]*(\d{3,})[ \t]+/gm)].map((entry) => entry[1]);
  if (!matches.length || textNumbers.join(",") !== matches.map((match) => match.number).join(",") ||
      new Set(textNumbers).size !== textNumbers.length) {
    throw new Error(`${file}: fixture numbers disagree between PDF extracts or include duplicates.`);
  }

  return {
    file: basename(file), competition, division, ageGender, createdAt: new Date(createdAt).toISOString(),
    matches: matches.map(({ cells, ...match }) => {
      const [time, home, result, away, location] = cells.map((cell) => cell.map((word, index) => {
        const previous = cell[index - 1];
        const continuedWord = previous && previous.y !== word.y && /\w-$/.test(previous.text);
        return `${index && !continuedWord ? " " : ""}${word.text}`;
      }).join(""));
      if (!home || !away || !/^(?:-|\d+\s*-\s*\d+)$/.test(result)) {
        throw new Error(`${file} page ${match.page}: could not read the teams or score for fixture ${match.number}.`);
      }
      return { ...match, time, home, result, away, location };
    }),
  };
}
