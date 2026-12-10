// @level domain
// Roadkeeper — the architecture cards, the contract between the architecture reader and the session running `tidy-up`:
// their format's one home, the fields, kinds and caps below, which the page command's --help prints (CARDS_FORMAT),
// and a cards file's text checked against it. A model's output, so every field is held to its shape and cap; the first
// field breaking the format is refused, with what it must be, the card's place named.

import { hasFields, isText, PATH_CAP } from "../../_shape.mjs";

// a card's kind: a deepening candidate, or a dependency fix of one of three kinds
const KINDS = ["deepening", "violation", "coming exception", "level mismatch"];
const RATINGS = ["Strong", "Worth exploring", "Speculative"]; // how strongly the reader recommends a card
const CARD_FIELDS = ["kind", "file", "rating", "fix", "bet"]; // a card's fields, all, once, in the format's order
const MAX_CARDS = 200; // cards in one file: a close's read found about 20, with room
const TEXT_CAP = 2000; // characters of a fix or a bet: a paragraph naming files
const ABSOLUTE = /^([\\/]|[A-Za-z]:)/; // a path from a drive or a filesystem's root, not from the project's

// the cards' format, for --help: the contract the architecture reader writes to
export const CARDS_FORMAT = `The architecture cards: one JSON array, written by the architecture reader under .run/, 1 to ${MAX_CARDS} cards, each:
  kind     ${KINDS.join(" | ")}: a deepening candidate, or a dependency fix: an
           edge the dependency rules refuse, a coming exception, or code that does not match its @level
  file     the file it is about, a path from the project's root, at most ${PATH_CAP} characters
  rating   ${RATINGS.join(" | ")}
  fix      the proposed fix, naming the files it touches, at most ${TEXT_CAP} characters
  bet      what gets harder while it stays as it is, at most ${TEXT_CAP} characters`;

// Whether `file` is a path from the project's root, under the cap: relative, with no `..` segment.
const isPathFromRoot = (file) => isText(file, PATH_CAP) && !ABSOLUTE.test(file) && !file.split(/[\\/]/).includes("..");

// What a card breaks, the first in the format's order: the words saying what it must be, or null.
function findCardFault(card) {
  if (!hasFields(card, CARD_FIELDS)) return `its fields must be ${CARD_FIELDS.join(", ")}, each once`;
  if (!KINDS.includes(card.kind)) return `its kind must be one of ${KINDS.join(", ")}`;
  if (!isPathFromRoot(card.file)) return `its file must be a path from the root, at most ${PATH_CAP} characters`;
  if (!RATINGS.includes(card.rating)) return `its rating must be one of ${RATINGS.join(", ")}`;
  if (!isText(card.fix, TEXT_CAP)) return `its fix must be text of at most ${TEXT_CAP} characters`;
  return isText(card.bet, TEXT_CAP) ? null : `its bet must be text of at most ${TEXT_CAP} characters`;
}

// A cards file's text read against the format: { cards }, the list as written; or { fault }, the words saying what the
// first field at fault must be, its card's place named.
export function readArchitectureCards(text) {
  let cards;
  try { cards = JSON.parse(text); } catch { return { fault: "it is not JSON" }; }
  const isCardList = Array.isArray(cards) && cards.length > 0 && cards.length <= MAX_CARDS;
  if (!isCardList) return { fault: `it must be a list of 1 to ${MAX_CARDS} cards` };
  for (const [k, card] of cards.entries()) {
    const what = findCardFault(card);
    if (what) return { fault: `card ${k + 1}: ${what}` };
  }
  return { cards };
}
