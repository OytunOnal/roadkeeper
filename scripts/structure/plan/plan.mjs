// @level main
// Roadkeeper — a slice's plan, its one interface: the spec's `## Structure` section drawn on the project's structure, as
// text and as the plan page's drawings, and what was built checked against it. It wires the plan's disk reads
// (lib/plan-files.mjs), its reading and comparison (lib/slice-plan.mjs), its check's lines (lib/plan-lines.mjs), its
// drawing (lib/slice-plan-drawing.mjs) and its page's drawings (lib/plan-page.mjs, lib/plan-sides.mjs); everything under
// lib/ is private.
//
// What it reads, under the project root: the spec and the base structure.json at the paths given, and
// docs/roadkeeper/dependency-rules.md and structure.json. Writes nothing.

import { planFiles } from "./lib/plan-files.mjs";
import { planCheckLines } from "./lib/plan-lines.mjs";
import { planPageParts } from "./lib/plan-page.mjs";
import { planDrawLines } from "./lib/slice-plan-drawing.mjs";

// The plan in the spec at `specPath`, drawn as mermaid on the structure at `root`: { lines, failed }.
export const planDraw = (root, specPath) => planDrawLines(planFiles(root, specPath, null));

// The plan in the spec at `specPath`, gh's JSON of the spec issue, drawn on the structure at `root` before and after
// as the plan page's two still drawings (lib/plan-page.mjs), each under the page's `cap` in bytes: { page, lines,
// failed }, page null when none is drawn.
export const planPage = (root, specPath, cap) => ({ page: null, ...planPageParts(planFiles(root, specPath, null), cap) });

// What was built at `root` against the plan in the spec at `specPath`, from the base structure.json at `basePath`, or
// null when the slice adds structure.json: { lines, failed }.
export const planCheck = (root, specPath, basePath) => planCheckLines(planFiles(root, specPath, basePath), { noBase: basePath === null });
