#!/usr/bin/env node
// @level main
// Roadkeeper — a slice's planned structure, run on a project's tree:
//   structure-plan.mjs [--root <path>] draw <spec>               the plan drawn on the current structure, as mermaid
//   structure-plan.mjs [--root <path>] check <spec> <base.json>  what was built against the plan; `--no-base` when
//                                                                the slice adds structure.json
// The tree is the one --root names, resolved against the working directory, else the directory it is run in; a --root
// with no value, given twice or naming no directory is a usage error (scripts/_root-option.mjs). <spec> holds the spec
// issue's body with its `## Structure` section; <base.json> is structure.json at the slice's base; both resolve against
// the working directory, as the usage says.
//
// Prints the structure module's answer (scripts/structure/, `planDraw` and `planCheck`), which reads the spec, the base
// and docs/roadkeeper/dependency-rules.md and structure.json; asks git nothing, runs no command, writes nothing. `check`
// exits 1 on any line but a seam's, 0 when the plan is as built. `draw` exits 1 when a line was unread, so a broken plan
// is not approved as drawn. Names print through `printable`.

import { resolve } from "node:path";
import { rootOption } from "./_root-option.mjs";
import { shownName } from "./_text.mjs";
import { planCheck, planDraw } from "./structure/structure.mjs";

// what a usage error prints after its line naming the value and the step
const USAGE = "usage: structure-plan.mjs [--root <path>] draw <spec> | check <spec> <base structure.json | --no-base>"
  + " — <spec> and <base structure.json> resolve against the working directory";
const say = (lines, code) => { process.stdout.write(lines.join("\n") + "\n"); process.exit(code); };

// the usage error's line in the arguments but --root's, naming the value and the step, or null
function argumentsRefusal([mode, specPath, basePath]) {
  if (mode === undefined) return "give draw or check, then the spec: nothing is given";
  if (mode !== "draw" && mode !== "check") return `give draw or check first: ${shownName(mode)} is neither`;
  if (!specPath) return `name the spec file after ${mode}: none is given`;
  return mode === "check" && !basePath ? "name the base structure.json, or --no-base, after the spec: none is given" : null;
}

const { root, rest, refused } = rootOption(process.argv.slice(2));
const [mode, specPath, basePath] = rest;
const usageError = refused || argumentsRefusal(rest);
if (usageError) say([`structure-plan: ${usageError}`, USAGE], 2);
// a path the caller gives resolves against the working directory, or is absolute — a reviewer writes the base into its
// scratch
const spec = resolve(specPath);
const answer = mode === "draw" ? planDraw(root, spec) : planCheck(root, spec, basePath === "--no-base" ? null : resolve(basePath));
say(answer.lines, answer.failed ? 1 : 0);
