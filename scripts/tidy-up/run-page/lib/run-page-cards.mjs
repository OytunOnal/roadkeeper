// @level presentation
// Roadkeeper — the tidy-up page's cards: an item's card for each section (landed with its before and after, its
// builder's choices and its undo commands, one per merge; skipped with its reason and "skipped again"; red and cut off with their kept
// branch and what happens next), the lists of items building now and waiting for the next run, and a question's card. Every text from the record
// is escaped where it is rendered.

import { escapeHtml } from "../../../_words.mjs";
import { countMinutes, listMerges, nameRun } from "../../lib/run-record.mjs";

// why the waiting items wait, by how the run ended
const WAITING_WHY = new Map([["stopped", "You stopped the run before it reached them; the next run starts with them."],
  ["running", "The run has not reached them yet."]]);
const WAITING_WHY_OTHERWISE = "The next run starts with them."; // why they wait, after an ending WAITING_WHY lacks

// An item's heading words: its number, its file in code, its title.
const drawItemTitle = (item) => `${item.number} · <code>${escapeHtml(item.file)}</code>: ${escapeHtml(item.title)}`;

// An item's findings as tags, each its source and, when given, its name.
const drawFindingTags = (item) => item.findings
  .map((f) => `<span class="tag">${escapeHtml(f.name === undefined ? f.source : `${f.source}: ${f.name}`)}</span>`).join(" ");

// A fixed item's builder's choices, folded, or "" for none.
function drawChoices(item) {
  const choices = item.choices ?? [];
  if (!choices.length) return "";
  const summary = `The builder's ${choices.length === 1 ? "choice" : "choices"} (${choices.length})`;
  return `<details><summary>${summary}</summary><ul>${choices.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul></details>`;
}

// A landed item's merges as its line names them: its own, then its fix's when it has one.
function drawMerges(item) {
  const [merge, fix] = listMerges(item).map((m) => `<code>${escapeHtml(m)}</code>`);
  return fix ? `${merge}, its fix as ${fix}` : merge;
}

// A landed item's undo: one revert per merge, the newest first.
const drawUndo = (item) => listMerges(item).toReversed()
  .map((m) => `<code>git revert -m 1 ${escapeHtml(m)}</code>`).join(", then ");

// A landed item's card.
function drawLandedCard(item) {
  const diff = item.diff.map((l) => `<span class="${l.startsWith("-") ? "del" : "add"}">${escapeHtml(l)}</span>`).join("\n");
  return `<article class="card landed">
<h3>${drawItemTitle(item)}</h3>
<p class="meta">${drawFindingTags(item)} Landed at ${escapeHtml(item.at)} in a batch, after a green, as ${drawMerges(item)}.</p>
${diff ? `<pre>${diff}</pre>` : ""}
${drawChoices(item)}
<p class="undo">Undo: ${drawUndo(item)}</p>
</article>`;
}

// A skipped item's card, tagged "skipped again" with its first date, that run's page linked, when `first`, that run's
// start, is given.
function drawSkippedCard(item, first) {
  const again = first ? ` <span class="tag again">skipped again, first on <a href="${escapeHtml(nameRun(first))}.html">${escapeHtml(first.slice(0, 10))}</a></span>` : "";
  return `<article class="card skipped">
<h3>${drawItemTitle(item)}</h3>
<p class="meta">${drawFindingTags(item)}${again}</p>
<p>Skipped: ${escapeHtml(item.reason)}</p>
</article>`;
}

// A red or cut-off item's card: why it did not land, its line for a red one, its branch and what happens next: the next
// run starts it over from `defaultBranch`. `sectionId` is its section's id, red or cut.
function drawKeptCard(item, sectionId, defaultBranch) {
  const why = sectionId === "red" ? "Not landed." : "Not landed: the run ended while it was being built.";
  return `<article class="card ${sectionId}">
<h3>${drawItemTitle(item)}</h3>
<p class="meta">${drawFindingTags(item)} ${why} Kept on branch <code>${escapeHtml(item.branch)}</code>.</p>
${sectionId === "red" ? `<pre>${escapeHtml(item.red)}</pre>` : ""}
${drawChoices(item)}
<p class="next">Next: the next run finds it again and starts over from <code>${escapeHtml(defaultBranch)}</code>. Delete the branch once you have read it: <code>git branch -D ${escapeHtml(item.branch)}</code></p>
</article>`;
}

// Items named in a list of the class `kind`, each with its findings' sources.
function drawItemList(items, kind) {
  const named = items.map((i) => `<li>${drawItemTitle(i)} (${escapeHtml(i.findings.map((f) => f.source).join(", "))})</li>`);
  return `<ul class="${kind}">\n${named.join("\n")}\n</ul>`;
}

// A section's body: its cards, the list of items building or waiting (under why they wait), or "None." for an empty
// Landed. `firstSkipped` is run-summary.mjs's findSkippedAgain.
export function drawSectionBody(record, section, firstSkipped) {
  if (!section.items.length) return "<p>None.</p>";
  if (section.id === "building") return drawItemList(section.items, "building");
  if (section.id === "waiting") return `<p>${WAITING_WHY.get(record.ending) ?? WAITING_WHY_OTHERWISE}</p>\n${drawItemList(section.items, "waiting")}`;
  const drawCard = (item) => {
    if (section.id === "landed") return drawLandedCard(item);
    if (section.id === "skipped") return drawSkippedCard(item, firstSkipped.get(item.file));
    return drawKeptCard(item, section.id, record.defaultBranch);
  };
  return section.items.map(drawCard).join("\n");
}

// Minutes as the page says a length: "6 h 40 min", "40 min", "2 h".
export function sayLength(minutes) {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

// A question's card: when and how long the run waited, the call, and the step that stops it asking.
export function drawQuestionCard(question) {
  if (question.kind === "refusal") {
    return `<article class="card wait">
<h3>At ${escapeHtml(question.from)}, refused</h3>
<pre>${escapeHtml(question.call)}</pre>
<p>Auto mode refused this call, and the run went on without it. To let it through: allow it in auto mode's environment, in your Claude Code settings.</p>
</article>`;
  }
  const when = question.until === null ? `Since ${escapeHtml(question.from)}, still waiting`
    : `From ${escapeHtml(question.from)} to ${escapeHtml(question.until)}, ${sayLength(countMinutes(question.until) - countMinutes(question.from))}`;
  return `<article class="card wait">
<h3>${when}</h3>
<pre>${escapeHtml(question.call)}</pre>
<p>Auto mode asked before this call, and nobody was there to answer. To stop it asking: name this project's repository trusted in auto mode's environment, in your Claude Code settings.</p>
</article>`;
}
