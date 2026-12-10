// @level main
// Roadkeeper — The Road's entry, its one interface (ADR 0005): the page, the road model, the session-start line, the
// structure plan's page, the plugin's token file and the page cap. It wires the page's sources
// and the tracker's issue search (infrastructure), the road model (domain), the page's HTML (presentation, through the page's entry, page/page.mjs) and
// the structure module's Architecture tab part, and draws the page under its budget a size step at a time; everything
// under lib/ and page/ is private.
//
// What the module reads, under the project root: the page's sources (lib/page-sources.mjs) and, through the structure
// module's entry, the structure files; under the plugin's root, the token file. The tracker's read and today are the
// caller's. Writes nothing.

import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { architecture, report } from "../structure/structure.mjs";
import { issueSearch } from "./lib/issue-search.mjs";
import { modelSources, pageSources, pageTokens } from "./lib/page-sources.mjs";
import { roadModel as modelOf } from "./lib/road-model.mjs";
import { onePagerName } from "./lib/issue-body.mjs";
import { MAX_PAGE, roadHtml, structurePlanPageHtml } from "./page/page.mjs";

export { sessionLine } from "./lib/session-line.mjs";

// The page cap, which a drawing on a page The Road writes is drawn under (the structure plan's page)
export { MAX_PAGE };

const PAGE_BUDGET = 15.5 * 1024 * 1024; // a draw above this is redrawn at the next size step
// found from this file, so every project's Road draws from the plugin's one design
const PLUGIN_TOKENS = fileURLToPath(new URL("tokens.css", import.meta.url));

// Draw from the first size step, the Architecture tab's part drawn at each from the structure report (null with no
// structure declared), until the page is under PAGE_BUDGET. The attempt where the tab leaves its drawing out drops the
// issues' detail too and is the last: a repository's files never stop the page from being written. With no structure,
// the second attempt is that last one.
function drawBySizeStep(view, structure) {
  for (let sizeStep = 0; ; sizeStep++) {
    const part = structure && architecture(structure, { sizeStep, linkBase: view.linkBase, cap: MAX_PAGE });
    const last = structure ? part.leftOut : sizeStep > 0;
    const html = roadHtml({ ...view, structure: part }, { index: sizeStep, detail: !last });
    if (last || Buffer.byteLength(html, "utf8") <= PAGE_BUDGET) return html;
  }
}

// The structure plan's page, from the plan's page the structure module drew ({ heading, cut, before, after },
// structure.mjs's planPage), in the token file at `tokensPath`, the plugin's when not given: its HTML.
export function structurePlanPage(page, { tokensPath = PLUGIN_TOKENS } = {}) {
  return structurePlanPageHtml({ heading: page.heading, cut: page.cut, tokens: pageTokens(tokensPath), before: page.before, after: page.after });
}

// The plugin's token file, the one design every page Roadkeeper draws is in: { path, css }, `css` null when it cannot
// be read.
export const readPluginTokens = () => pageTokens(PLUGIN_TOKENS);

// The road model of `snap`, the tracker snapshot, on `today` (YYYY-MM-DD), with the page's sources read from `root`
// (lib/road-model.mjs). It carries the waiting threshold, `waiting.lateAfterDays`.
export function roadModel(root, snap, today) {
  return modelOf(snap, today, modelSources(root));
}

// The page of the project at `root`: { html }, or { refused }, the line to say when the page is over the cap even
// past the last size step. `tracker` is the tracker's read, { snap, live, error, failure }, with `snapshotPath`, the
// snapshot's path the page names when there is none; `today` is YYYY-MM-DD; `linkBase` starts file links; `tokensPath`
// the token file, the plugin's when not given.
export function roadPage(root, tracker, { today, linkBase, tokensPath = PLUGIN_TOKENS }) {
  const snap = tracker.snap;
  const sources = pageSources(root);
  const repoName = snap && snap.repo ? snap.repo.split("/")[1] : "";
  const structure = report(root, { snapshot: snap, today });
  const html = drawBySizeStep({
    road: snap ? modelOf(snap, today, sources) : null,
    read: { live: tracker.live, error: tracker.error, failure: tracker.failure, snapshotPath: tracker.snapshotPath },
    architecture: sources.architecture,
    onePager: sources.onePager,
    tokens: pageTokens(tokensPath),
    projectName: onePagerName(sources.onePager) || repoName || basename(root) || "This project",
    linkBase,
    issueSearch,
  }, structure.declared ? structure : null);
  const bytes = Buffer.byteLength(html, "utf8");
  if (bytes > MAX_PAGE) return { refused: `the page is ${(bytes / 1024 / 1024).toFixed(1)} MB even at the tightest fold, over the ${MAX_PAGE / 1024 / 1024} MB cap — no page written.` };
  return { html };
}
