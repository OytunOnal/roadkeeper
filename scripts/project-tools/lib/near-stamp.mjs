// @level infrastructure
// Roadkeeper — the near stamp: the green tree a tree differs from only in files the green does not read
// (read-by-nothing.mjs, its own inputs never among them), the one comparison the green and the landing check share.
// Asks git (scripts/_git.mjs), its listing bounded as a git listing is (commit-tree.mjs, listingLimit), reading the
// clone's kept trees beside the repository's objects (kept-trees.mjs), and reads the clone's green stamp
// (green-stamp.mjs); writes nothing. A tree git does not hold, or a difference over git's output cap or CHANGED_MAX
// files, does not count.

import { gitWithin, mainCheckout } from "../../_git.mjs";
import { listingLimit } from "./commit-tree.mjs";
import { stampedTrees } from "./green-stamp.mjs";
import { makeKeptTreesVariables } from "./kept-trees.mjs";
import { readByNothing } from "./read-by-nothing.mjs";

const CHANGED_MAX = 10000; // files changed between two trees read: a docs-only change is a handful

// The files changed between two trees (a commit names its own), a tested tree never committed read from the clone's
// kept trees, or null when git cannot say or they are over CHANGED_MAX.
export function changedFiles(root, from, to) {
  let out;
  const call = { own: makeKeptTreesVariables(mainCheckout(root), [from, to]), timeout: listingLimit(root) };
  try { out = gitWithin(["diff-tree", "-r", "-z", "--name-only", "--no-renames", from, to], root, call); } catch { return null; }
  const files = out.split("\0").filter(Boolean);
  return files.length > CHANGED_MAX ? null : files;
}

// The green stamp in `main` read against the tree `tree`: { near, uncompared, stampedCount }, `near` the newest stamped
// tree `tree` differs from only in files `patterns` names (null: none), `uncompared` how many stamped trees before it
// git could not compare with `tree`, `stampedCount` how many the stamp holds. `place`: { root, main, matches }, the
// worktree asked, its clone's main checkout, and the file-pattern match the patterns read through.
export function nearStamp({ root, main, matches }, tree, patterns) {
  const trees = stampedTrees(main);
  let uncompared = 0;
  for (const stampedTree of trees) {
    const files = changedFiles(root, stampedTree, tree);
    if (files === null) uncompared += 1;
    else if (files.every((path) => readByNothing(path, patterns, matches))) return { near: stampedTree, uncompared, stampedCount: trees.length };
  }
  return { near: null, uncompared, stampedCount: trees.length };
}
