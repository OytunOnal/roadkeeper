#!/usr/bin/env node
// @level main
// Roadkeeper — the structure stamp, the last step of a project's structure command:
// `node <roadkeeper>/scripts/structure-stamp.mjs [--root <path>]`, on the tree `--root` names, else the working directory.
// It writes into structure.json each module's `files` and the files no module holds (`loose`), read from disk, and the
// `digest` of their contents and of the test files outside the modules, so structure-check.mjs can tell a graph older
// than its code (scripts/structure/, `stamp`).
//
// Writes: the tree's docs/roadkeeper/structure.json only, in place, keeping every other field — and only when no folder on
// the way to it is a link. Runs no command and asks git nothing. Any other argument, or a `--root` with no value, given
// twice or naming no folder, prints a line naming it and the step, then the usage line, and exits 2, writing nothing;
// --help prints the usage line alone, exit 2. Exits 1, writing nothing, on any stop; each says why. Stops on
// docs/roadkeeper missing or a link, a structure.json that is not an object with modules, and a disk-unread line. A
// stale or hard line never stops it.

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { rootOption } from "./_root-option.mjs";
import { shownName } from "./_text.mjs";
import { stamp } from "./structure/structure.mjs";

const { root, rest, refused } = rootOption(process.argv.slice(2));
const isHelp = rest[0] === "--help";
const usageError = refused || (rest.length > 0 && !isHelp && `leave out ${shownName(rest[0])}: structure-stamp takes no argument but --root`);
if (usageError || isHelp) {
  process.stdout.write((usageError ? `structure-stamp: ${usageError}\n` : "") + "usage: structure-stamp.mjs [--root <path>]\n");
  process.exit(2);
}
const say = (line) => { process.stdout.write(`structure-stamp: ${line}\n`); };
const stamped = stamp(root);
if (stamped.refused) {
  if (stamped.refused.length) process.stdout.write(stamped.refused.join("\n") + "\n");
  say(stamped.why ? `${stamped.why} — nothing written` : "nothing written");
  process.exit(1);
}
writeFileSync(join(root, "docs", "roadkeeper", "structure.json"), stamped.text);
say(`${stamped.files} files, digest ${stamped.digest.slice(0, 12)}`);
