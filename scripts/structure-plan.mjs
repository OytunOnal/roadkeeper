#!/usr/bin/env node
// @level main
// Roadkeeper — a slice's planned structure, run on a project's tree:
//   structure-plan.mjs [--root <path>] draw <spec>               the plan drawn on the current structure, as mermaid
//   structure-plan.mjs [--root <path>] page <spec.json>          the plan drawn before and after as a page, its path
//                                                                printed
//   structure-plan.mjs [--root <path>] check <spec> <base.json>  what was built against the plan; `--no-base` when
//                                                                the slice adds structure.json
// The tree is the one --root names, resolved against the working directory, else the directory it is run in; a --root
// with no value, given twice or naming no directory is a usage error (scripts/_root-option.mjs). <spec> holds the spec
// issue's body with its `## Structure` section; <spec.json> the spec issue as `gh issue view <N> --json
// number,title,body` writes it; <base.json> is structure.json at the slice's base; each resolves against the working
// directory, as the usage says.
//
// Prints the structure module's answer (scripts/structure/, `planDraw`, `planPage` and `planCheck`), which reads the
// spec, the base and docs/roadkeeper/dependency-rules.md and structure.json; asks git nothing, runs no command. `check`
// exits 1 on any line but a seam's, 0 when the plan is as built. `draw` exits 1 when a line was unread, so a broken plan
// is not approved as drawn. `page` writes the page The Road draws from the structure module's drawings
// (scripts/road/, `structurePlanPage`) to `.run/structure-plan/spec-<N>.html` under the tree, and only there, and prints
// its path; exits 1, writing nothing, when a line was unread or the plan names more modules and files than the page
// draws, and 0 with one line and nothing written when the plan adds or moves nothing and names no seam. Names print
// through `printable`.

import { join, resolve } from "node:path";
import { insideRoot, replaceFile } from "./_files.mjs";
import { rootOption } from "./_root-option.mjs";
import { shownName } from "./_text.mjs";
import { MAX_PAGE, structurePlanPage } from "./road/road.mjs";
import { planCheck, planDraw, planPage } from "./structure/structure.mjs";

// what a usage error prints after its line naming the value and the step
const USAGE = "usage: structure-plan.mjs [--root <path>] draw <spec> | page <spec.json> | check <spec> <base structure.json | --no-base>"
  + " — <spec>, <spec.json> and <base structure.json> resolve against the working directory";
const say = (lines, code) => { process.stdout.write(lines.join("\n") + "\n"); process.exit(code); };
const MODES = ["draw", "page", "check"]; // the subcommands, in the usage's order

// the usage error's line in the arguments but --root's, naming the value and the step, or null
function argumentsRefusal([mode, specPath, basePath]) {
  if (mode === undefined) return "give draw, page or check, then the spec: nothing is given";
  if (!MODES.includes(mode)) return `give draw, page or check first: ${shownName(mode)} is none of them`;
  if (!specPath) return `name the spec file after ${mode}: none is given`;
  return mode === "check" && !basePath ? "name the base structure.json, or --no-base, after the spec: none is given" : null;
}

// The plan's page for the spec at `spec`, written under the tree at `root`: the lines to print and the exit code.
function writePage(root, spec) {
  const answer = planPage(root, spec, MAX_PAGE);
  if (!answer.page) return { lines: answer.lines, code: answer.failed ? 1 : 0 };
  const path = join(root, ".run", "structure-plan", `spec-${answer.page.number}.html`);
  if (!insideRoot(root, path)) return { lines: [`structure-plan: make ${join(root, ".run")} a plain folder of the project, no link on the way, then run page again`], code: 1 };
  replaceFile(path, structurePlanPage(answer.page));
  return { lines: [path], code: 0 };
}

const { root, rest, refused } = rootOption(process.argv.slice(2));
const [mode, specPath, basePath] = rest;
const usageError = refused || argumentsRefusal(rest);
if (usageError) say([`structure-plan: ${usageError}`, USAGE], 2);
// a path the caller gives resolves against the working directory, or is absolute — a reviewer writes the base into its
// scratch
const spec = resolve(specPath);
if (mode === "page") { const written = writePage(root, spec); say(written.lines, written.code); }
const answer = mode === "draw" ? planDraw(root, spec) : planCheck(root, spec, basePath === "--no-base" ? null : resolve(basePath));
say(answer.lines, answer.failed ? 1 : 0);
