// @level presentation
// Roadkeeper — the cards' lines as tidy-up's builders read them: one JSON text, `cards` one entry per card given, in
// their order, each its number, test file and cases, `lines` the project's code only its cases reached in the whole
// suite, null when none of its code was read, and `notRead` what was not read for coverage, then `shared`, once per test
// file, the lines only several of its cards together reached. A reach's lines are given per code file, in path order,
// runs of consecutive numbers joined: [{ "code": "src/math.mjs", "lines": "2-3, 6" }].

// A number list's runs of consecutive numbers, ascending: "2-3, 6".
function formatRanges(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const runs = [];
  for (const n of sorted) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(", ");
}

// A reach (GLOSSARY.md, reached-lines.mjs's Reach) as its code files' lines, in path order; [] for none.
const listReach = (reach) => [...reach]
  .sort(([a], [b]) => (a < b ? -1 : Number(a > b)))
  .map(([code, lines]) => ({ code, lines: formatRanges(lines) }));

// What a card says was not read: a sentence as it is; a coverage reader's folder that could not be listed,
// { language, unlisted }, its `language` code not read, and why.
const buildNotReadLine = (unread) => (typeof unread === "string" ? unread
  : `Its ${unread.language} code was not read for coverage: the run's coverage folder could not be listed (${unread.unlisted}).`);

// One card's entry: `card` cards-file.mjs's, `coverage` sweep-runs.mjs's { alone, unread }, `alone` null when nothing
// was read.
const cardEntry = (card, { alone, unread }) => ({ card: card.number, file: card.file, cases: card.cases,
  lines: alone ? listReach(alone) : null, notRead: unread.map(buildNotReadLine) });

// The cards' lines as JSON text, for the cards and their coverage in the same order, then each file's lines only several
// of its cards together reached (`shared`, sweep-runs.mjs's { file, lines }).
export function formatCardLines(cards, coverage, shared) {
  const entries = cards.map((card, k) => cardEntry(card, coverage[k]));
  const files = shared.map(({ file, lines }) => ({ file, lines: listReach(lines) }));
  return `${JSON.stringify({ cards: entries, shared: files }, null, 2)}\n`;
}
