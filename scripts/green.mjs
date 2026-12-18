#!/usr/bin/env node
// @level main
// Roadkeeper — the green, run in a project's worktree: `node <roadkeeper>/scripts/green.mjs [--rerun-failed | --without-tests] [--root <path>]`.
//
// Acts on the root of the worktree holding --root's folder, resolved against the working directory, else the directory
// it is run in (scripts/_root-option.mjs). A project's copy of the plugin's lint rules, roadkeeper-lint/, that differs from
// them turns it red with nothing run, naming scripts/copy-lint-rules.mjs. Where the project holds dependency rules, the
// structure check runs before the first step, every hard, unread or stale line red with no step run. Then runs each
// `green` step of docs/roadkeeper/commands.json in order, from that root, and stops at the first red one with its last
// lines; then writes the green stamp for the tested tree in the main checkout's .run/. A tree already stamped is green
// with nothing run; a tree differing from a stamped one only in files no step reads runs its doc tests alone, no
// structure check; failing that, one differing only in those and step-read files (`readByStepsOnly`) runs every step
// but `["{tests}"]`, then its doc tests, no structure check, and is stamped. A red run is recorded for the tree there too. In a linked worktree with no install, the main
// checkout's is linked in first (scripts/project-tools/).
//
// --rerun-failed: the structure check, then the test files the tree's red run failed, alone, then the steps it never
// reached, and stamps the tree when they pass, once a tree; refused when the red was no test file's, or a failed file
// reaches the change against the remote's default branch.
//
// --without-tests: the structure check, then every step but `["{tests}"]`, and writes no stamp: a builder's run before
// its push. A stamped tree runs nothing.
//
// Exits 0 green, 1 red, 2 refused with nothing run: a usage error, no git repository, no Roadkeeper docs folder, a commands
// file missing or malformed, a rerun refused.

import { rootOption } from "./_root-option.mjs";
import { shownName } from "./_text.mjs";
import { green, greenWithoutTests } from "./project-tools/project-tools.mjs";

const RERUN = "--rerun-failed"; // the option rerunning the tree's red run's failed test files
const WITHOUT_TESTS = "--without-tests"; // the option running every step but the tests, before a push

// the usage error's line in the arguments but --root's, naming the value and the step, or null
function optionsRefusal(args) {
  const unknown = args.find((a) => a !== RERUN && a !== WITHOUT_TESTS);
  if (unknown !== undefined) return `leave out ${shownName(unknown)}: green takes only ${RERUN} or ${WITHOUT_TESTS}, and --root`;
  return args.length > 1 ? `give one of ${RERUN} and ${WITHOUT_TESTS}: ${args.length} options are given` : null;
}

const { root, rest, refused } = rootOption(process.argv.slice(2));
const usageError = refused || optionsRefusal(rest);
if (usageError) {
  process.stdout.write(`green: ${usageError}\nusage: green.mjs [${RERUN} | ${WITHOUT_TESTS}] [--root <path>]\n`);
  process.exit(2);
}
const option = rest[0];
const say = (line) => { process.stdout.write(line + "\n"); };
process.exitCode = option === WITHOUT_TESTS ? await greenWithoutTests(root, say) : await green(root, say, { rerun: option === RERUN });
