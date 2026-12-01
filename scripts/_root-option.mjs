// @level infrastructure
// Roadkeeper — the `--root <path>` option of the commands that act on a tree: the tree it names, resolved against the working
// directory, else the working directory.
//
// `--root=<path>` reads as `--root <path>`. A `--root` with no value, given twice, or naming no directory is refused
// with a line naming the value and the step; each command says it in its own way.

import { statSync } from "node:fs";
import { resolve } from "node:path";
import { shownName } from "./_text.mjs";

const OPTION = "--root"; // the option's one spelling, alone or joined to its value by `=`

const isDirectory = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

// the refusal of the --root values given, opening with its step, or null when they name one folder
function rootRefusal(given) {
  if (given.length > 1) return `give --root once: it is given ${given.length} times`;
  if (!given[0]) return "give --root the path of a folder: its value is empty";
  return isDirectory(resolve(given[0])) ? null : `give --root the path of a folder: ${shownName(given[0])} is no folder`;
}

// { root, rest, refused }: the tree the arguments name, null when refused; the arguments but --root and its value; and
// the refusal's line, null when none.
export function rootOption(argv) {
  const given = [];
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === OPTION) given.push(argv[++i] ?? "");
    else if (a.startsWith(OPTION + "=")) given.push(a.slice(OPTION.length + 1));
    else rest.push(a);
  }
  if (given.length === 0) return { root: resolve(process.cwd()), rest, refused: null };
  const refused = rootRefusal(given);
  return { root: refused ? null : resolve(given[0]), rest, refused };
}
