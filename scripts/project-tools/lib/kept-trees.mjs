// @level infrastructure
// Roadkeeper — the kept trees: the objects git writes for a tested tree beside the repository's own, kept in a folder
// named by the tree in .run/tested-trees/ of the clone's main checkout, so a later comparison reads a tree never
// committed. A record folder (record-folder.mjs): read and written only when no link and the user's own, and only
// where git ignores it; the newest RECORDS_KEPT trees are kept, a tree tested again counted as new; a folder a killed
// run left half written is removed by a later write.

import { lstatSync, mkdtempSync, renameSync, rmSync, utimesSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { OBJECT_HASH as TREE_HASH } from "../../_git.mjs";
import { RUN_DIR, dropOldestEntries, isIgnored, isOwn, listEntryNames, madeFolder, ownFolder, recordFolder } from "./record-folder.mjs";

const KEPT_DIR = "tested-trees";     // the kept trees' folder in RUN_DIR
const WRITING_PREFIX = "writing-";   // how the name of a folder git is writing into starts, its tree not yet known
const KILLED_AFTER = 60 * 60 * 1000; // ms a folder is written into before it counts as a killed run's: a write takes seconds

const isFolder = (st) => st.isDirectory(); // a kept tree is a folder of git's objects

// A new folder in the main checkout's kept trees for git to write a tested tree's objects into, before the tree is
// known; null when the kept trees' folder is refused: a link, not the user's own, or one git does not ignore.
export function startKeptObjects(main) {
  if (!main || !isIgnored(main, `${RUN_DIR}/${KEPT_DIR}`)) return null;
  const folder = recordFolder(main, KEPT_DIR, madeFolder);
  if (!folder) return null;
  dropKilledWrites(folder);
  try { return mkdtempSync(join(folder, WRITING_PREFIX)); } catch { return null; }
}

// Removes the folders of the kept trees' `folder` a run killed while git wrote into them, among its first entries read
// (listEntryNames): named by WRITING_PREFIX and older than KILLED_AFTER; one another run removed first is passed over.
function dropKilledWrites(folder) {
  const paths = listEntryNames(folder).filter((name) => name.startsWith(WRITING_PREFIX)).map((name) => join(folder, name));
  for (const path of paths.filter(isKilledWrite)) rmSync(path, { recursive: true, force: true });
}

// whether the folder at `path` is the user's own, no link, and written into longer ago than KILLED_AFTER
const isKilledWrite = (path) => {
  try { const st = lstatSync(path); return isOwn(st) && Date.now() - st.mtimeMs > KILLED_AFTER; } catch { return false; }
};

// Moves the folder `writing` to `kept`, or dates the folder already there now, so it counts as the newest; a failure
// leaves the tree unkept, which isTreeKept says.
function placeObjects(writing, kept) {
  try {
    if (ownFolder(kept)) { const at = new Date(); utimesSync(kept, at, at); } else renameSync(writing, kept);
  } catch { /* unkept: the green says so (isTreeKept) */ }
}

// Names the folder `writing` (startKeptObjects') by the tree `tree` its objects make, a folder already kept for that
// tree dated now in its place, then drops the oldest. The caller removes `writing` when it is left.
export function keepObjects(writing, tree) {
  if (TREE_HASH.test(tree)) placeObjects(writing, join(dirname(writing), tree));
  dropOldestEntries(dirname(writing), isFolder);
}

// The kept folder of `tree` in the main checkout `main`, or null when the tree is not kept.
function findKeptFolder(main, tree) {
  const folder = main && TREE_HASH.test(tree) ? recordFolder(main, KEPT_DIR, ownFolder) : null;
  return folder && ownFolder(join(folder, tree)) ? join(folder, tree) : null;
}

// Whether the main checkout `main` keeps the tree `tree`'s objects.
export const isTreeKept = (main, tree) => findKeptFolder(main, tree) !== null;

// The variables that let git read the kept trees among `trees` (any names: a commit is passed over) in the main checkout
// `main`, beside the repository's own objects: none when none is kept.
export function makeKeptTreesVariables(main, trees) {
  const kept = trees.map((tree) => findKeptFolder(main, tree)).filter(Boolean);
  return kept.length ? { GIT_ALTERNATE_OBJECT_DIRECTORIES: kept.join(delimiter) } : {};
}
