// @level infrastructure
// Roadkeeper — the tested tree: the hash of the tree `git add -A` and a commit would make of the worktree, the tree a run
// tests. Asks git only, through git's own content filters and ignore rules; writes nothing under .git: the index is
// copied into a temporary folder, and the objects git writes beside a read of the repository's own go into the main
// checkout's kept trees (kept-trees.mjs), so a later comparison reads the tree, or into the temporary folder when the
// kept trees are refused. Each git call over the worktree's files is bounded at git's own bound and LAYOUT_PER_FILE a
// file its index tracks.

import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GIT_TIMEOUT, findGitPath, gitWithin, mainCheckout, trackedFiles } from "../../_git.mjs";
import { limitFor } from "../../_time-limit.mjs";
import { LAYOUT_PER_FILE } from "./commit-tree.mjs";
import { keepObjects, startKeptObjects } from "./kept-trees.mjs";

// The bound of each git call making the tested tree of the worktree at `root`: git's own bound and LAYOUT_PER_FILE a
// file its index tracks, `git add -A` the call it was measured on.
export const testedTreeLimit = (root) => limitFor({ floor: GIT_TIMEOUT, perFile: LAYOUT_PER_FILE }, trackedFiles(root));

// The tested tree's hash of the worktree at `root`, its install folder `install` (null: none) left out, as a linked one
// is not the project's; null when git cannot say.
export function testedTree(root, install) {
  const temporary = mkdtempSync(join(tmpdir(), "roadkeeper-tree-"));
  const writing = startKeptObjects(mainCheckout(root));
  try {
    const index = join(temporary, "index");
    try { copyFileSync(findGitPath(root, "index"), index); } catch (e) { if (e.code !== "ENOENT") throw e; } // none: git starts one
    const objects = writing ?? join(temporary, "objects");
    mkdirSync(objects, { recursive: true });
    const own = { GIT_INDEX_FILE: index, GIT_OBJECT_DIRECTORY: objects, GIT_ALTERNATE_OBJECT_DIRECTORIES: findGitPath(root, "objects") };
    const call = { own, timeout: testedTreeLimit(root) };
    gitWithin(["add", "-A"], root, call);
    // taken out after the add: an exclude pathspec naming an ignored path fails it, and an ignore rule ending in `/`
    // misses a link where git reads it as a file
    if (install) gitWithin(["rm", "--cached", "-r", "-q", "--ignore-unmatch", "--", install], root, call);
    const tree = gitWithin(["write-tree"], root, call);
    if (writing) keepObjects(writing, tree);
    return tree;
  } catch {
    return null;
  } finally {
    rmSync(temporary, { recursive: true, force: true });
    if (writing) rmSync(writing, { recursive: true, force: true });
  }
}
