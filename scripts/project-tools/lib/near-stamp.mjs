// @level infrastructure
// Roadkeeper — the near stamp: the green tree a tree differs from only in files the patterns it is handed name
// (listed-path.mjs, the green's own inputs never among them): `readByNothing`'s, or those with `readByStepsOnly`'s
// for the stepped mode; the one comparison the green and the landing check share.
// Asks git (scripts/_git.mjs), each call bounded as a git listing is (commit-tree.mjs, listingLimit), reading the
// clone's kept trees beside the repository's objects (kept-trees.mjs), and reads the clone's green stamp
// (green-stamp.mjs); writes nothing. The stamped trees are compared in two calls: `cat-file --batch-check` says which
// git holds, a tree it reports `missing` uncompared; one `diff-tree --stdin` compares every held one, its output read
// pair by pair against the pairs fed. A difference over CHANGED_MAX files does not count. When either call fails, its
// output passes git's output cap or does not read as the pairs fed, the trees are compared one call each, as
// changedFiles does, where a tree git does not hold or a difference over the cap does not count.

import { gitWithin, mainCheckout } from "../../_git.mjs";
import { listingLimit } from "./commit-tree.mjs";
import { stampedTrees } from "./green-stamp.mjs";
import { makeKeptTreesVariables } from "./kept-trees.mjs";
import { isListedPath } from "./listed-path.mjs";

const CHANGED_MAX = 10000; // files changed between two trees read: a docs-only change is a handful
const DIFF_WORDS = ["diff-tree", "-r", "-z", "--name-only", "--no-renames"]; // the changed files' names, NUL-ended

// `files`, a difference's changed files, or null when they are over CHANGED_MAX.
const limitToMaxOrNull = (files) => (files.length > CHANGED_MAX ? null : files);

// The files changed between two trees (a commit names its own), a tested tree never committed read from the clone's
// kept trees, or null when git cannot say or they are over CHANGED_MAX.
export function changedFiles(root, from, to) {
  let out;
  const call = { own: makeKeptTreesVariables(mainCheckout(root), [from, to]), timeout: listingLimit(root) };
  try { out = gitWithin([...DIFF_WORDS, from, to], root, call); } catch { return null; }
  return limitToMaxOrNull(out.split("\0").filter(Boolean));
}

// Whether `cat-file --batch-check`'s line for `tree` says git holds it: true for a tree, false for `missing`, else null.
function readHeldOrNull(line, tree) {
  if (line.startsWith(`${tree} tree `)) return true;
  return line === `${tree} missing` ? false : null;
}

// Whether git holds each of `trees`, as `cat-file --batch-check` says it (readHeldOrNull); null when the call fails or a line
// says anything else.
function findHeldTrees(root, trees, call) {
  let out;
  try { out = gitWithin(["cat-file", "--batch-check"], root, { ...call, input: trees.map((tree) => `${tree}\n`).join("") }); }
  catch { return null; }
  const lines = out.split("\n");
  if (lines.length !== trees.length) return null;
  const held = lines.map((line, k) => readHeldOrNull(line, trees[k]));
  return held.includes(null) ? null : held;
}

// The changed files of each pair of `pairs` ([from, to]), read from one `diff-tree --stdin` call's output: each pair's
// `<from> <to>` line, then its files, NUL-ended; null when the call fails or its output does not read so. A name
// holding a line end is refused, so a name can never stand for the next pair's line.
function diffPairs(root, pairs, call) {
  const lines = pairs.map((pair) => `${pair.join(" ")}\n`);
  let out;
  try { out = gitWithin([...DIFF_WORDS, "--stdin"], root, { ...call, input: lines.join("") }); } catch { return null; }
  const text = out.endsWith("\0") ? out : `${out}\n`; // the output trimmed of the last pair's line end
  const read = [];
  let at = 0;
  for (const [k, line] of lines.entries()) {
    const end = k + 1 < lines.length ? text.indexOf(lines[k + 1], at + line.length) : text.length;
    const names = text.slice(at + line.length, end);
    const reads = text.startsWith(line, at) && end >= 0 && (names === "" || names.endsWith("\0"));
    if (!reads) return null;
    read.push(names.split("\0").filter(Boolean));
    at = end;
  }
  return read.flat().some((name) => name.includes("\n")) ? null : read;
}

// The changed files between each of `trees` and `tree` (changedFiles' answer each) in two git calls; null when either
// fails or does not read.
function findChangedFilesEach(root, trees, tree) {
  const call = { own: makeKeptTreesVariables(mainCheckout(root), [...trees, tree]), timeout: listingLimit(root) };
  const held = findHeldTrees(root, [...trees, tree], call);
  if (!held?.at(-1)) return null;
  const pairs = trees.filter((_, k) => held[k]).map((from) => [from, tree]);
  const read = pairs.length ? diffPairs(root, pairs, call) : [];
  if (!read) return null;
  const each = [];
  let next = 0;
  for (let k = 0; k < trees.length; k += 1) {
    if (!held[k]) { each.push(null); continue; }
    each.push(limitToMaxOrNull(read[next]));
    next += 1;
  }
  return each;
}

// The green stamp in `main` read against the tree `tree`: { near, uncompared, stampedCount }, `near` the newest stamped
// tree `tree` differs from only in files `patterns` names (null: none), `uncompared` how many stamped trees before it
// git could not compare with `tree`, `stampedCount` how many the stamp holds. `place`: { root, main, matches }, the
// worktree asked, its clone's main checkout, and the file-pattern match the patterns read through.
export function nearStamp({ root, main, matches }, tree, patterns) {
  const trees = stampedTrees(main);
  const each = trees.length ? findChangedFilesEach(root, trees, tree) : [];
  const findChangedFilesOf = each ? (k) => each[k] : (k) => changedFiles(root, trees[k], tree);
  let uncompared = 0;
  for (const [k, stampedTree] of trees.entries()) {
    const files = findChangedFilesOf(k);
    if (files === null) uncompared += 1;
    else if (files.every((path) => isListedPath(path, patterns, matches))) return { near: stampedTree, uncompared, stampedCount: trees.length };
  }
  return { near: null, uncompared, stampedCount: trees.length };
}
