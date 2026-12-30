/* Shared browser / Node game rules. No UI, dates from the caller, no network. */
(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.HowBig = engine;
})(globalThis, function () {
  'use strict';
  const ranks = [
    {min: 0, name: 'Confused Sardine', line: 'You found the ocean. The fish are in there somewhere.'},
    {min: 125, name: 'Rookie Waddler', line: 'A little zig, a little zag. You’re on the right iceberg.'},
    {min: 225, name: 'Ballpark Penguin', line: 'You can spot a sensible guess from across the ice.'},
    {min: 325, name: 'Back-of-the-Napkin Ninja', line: 'Give you a pencil and a napkin and nothing is safe.'},
    {min: 425, name: 'Professor Flipperstein', line: 'Somewhere, a calculator just got nervous.'}
  ];
  const MAX = 999999999999999;
  function parseGuess(raw) {
    // Accept positive decimal guesses and optional US thousands grouping.
    const text = String(raw).trim();
    if (!/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{0,6})?|\.\d{1,6})$/.test(text)) return null;
    const n = Number(text.replaceAll(',', ''));
    return (Number.isFinite(n) && n > 0 && n <= MAX) ? n : null;
  }
  function score(guess, target) {
    if (![guess, target].every(x => Number.isFinite(x) && x > 0)) throw RangeError('Expected two positive numbers');
    const decades = Math.abs(Math.log10(guess) - Math.log10(target));
    return Math.max(0, Math.round(100 - 50 * decades));
  }
  function result(questions, guesses) {
    const points = guesses.map((g, i) => score(g, questions[i].target));
    const sum = points.reduce((t, p) => t+p, 0);
    const rank = ranks.filter(r => r.min <= sum).length;
    return {points, sum, rank, ...ranks[rank-1]};
  }
  // Count civil dates in this browser's time zone. UTC arithmetic avoids DST shifts.
  function day(date = new Date(), count = 7) {
    const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    const offset = (Date.UTC(y, m, d) - Date.UTC(2026, 11, 30)) / 86400000;
    const id = [y, String(m+1).padStart(2,'0'), String(d).padStart(2,'0')].join('-');
    return {id, index: ((offset % count) + count) % count};
  }
  function progress(raw) {
    if (!raw || !Array.isArray(raw.guesses) || raw.guesses.length > 5 ||
        raw.guesses.some(n => typeof n !== 'number' || parseGuess(n) !== n)) {
      return {guesses: [], revealed: false};
    }
    return {guesses: raw.guesses.slice(), revealed: Boolean(raw.revealed && raw.guesses.length)};
  }
  // The free game permits only the next unanswered slot on today's card.
  // Pass the most recently stored value to reject a stale tab at submission.
  function dailyAccess(date, count, session, slot, stored) {
    const available = day(date, count);
    const state = progress(stored);
    return session.id === available.id && session.index === available.index &&
      slot === state.guesses.length && !state.revealed && slot < 5;
  }
  function untilTomorrow(now = new Date()) {
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1);
    const s = Math.ceil((next.getTime()-now.getTime()) / 1000);
    return [Math.floor(s/3600), Math.floor(s/60)%60, s%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
  }
  return {parseGuess, score, result, day, dailyAccess, untilTomorrow, progress, ranks, MAX};
});
