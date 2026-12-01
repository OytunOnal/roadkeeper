// @level infrastructure
// Roadkeeper — the worktree a tool runs in: its root, its main checkout, and the main checkout's install linked into it
// while the worktree's pins are the main checkout's: its package-lock.json beside the install folder the same, byte for
// byte. Asks git (scripts/_git.mjs) and reads the two lockfiles, plain files under their cap with no link on the way.
// Writes only the install's link, at its path in the worktree, and only where nothing lies: a folder or a link already
// there is the worktree's own and is left, but a link to the main checkout's install, removed once the pins differ.

import { lstatSync, readFileSync, renameSync, symlinkSync, unlinkSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";
import { isPlainDir, lexists, realPath } from "../../_files.mjs";
import { findGitPath, mainCheckout } from "../../_git.mjs";

const LOCKFILE = "package-lock.json";  // npm's pins, beside the install folder
const LOCK_CAP = 64 * 1024 * 1024;     // bytes of a lockfile read: a large project's pins, with room

// The line refusing a folder no worktree holds (worktreeRoot null): every tool needing one says it.
export const NOT_IN_REPOSITORY = "run this inside a git repository: this folder is in none";

// The root of the worktree holding `dir`, or null outside one.
export function worktreeRoot(dir) {
  try { return resolve(findGitPath(dir, "top")); } catch { return null; }
}

const samePath = (a, b) => (process.platform === "win32"
  ? realPath(a).toLowerCase() === realPath(b).toLowerCase() : realPath(a) === realPath(b));

// { main, linked }: the main checkout of the worktree at `root` (the root itself when git keeps the repository elsewhere
// than a checkout's .git), and whether `root` is a linked worktree of it.
export function checkouts(root) {
  const main = mainCheckout(root);
  return main ? { main: resolve(main), linked: !samePath(main, root) } : { main: root, linked: false };
}

// Whether the worktree at `root` belongs to the clone holding the folder `dir`: the same main checkout.
export function sameClone(root, dir) {
  const other = worktreeRoot(dir);
  return Boolean(other) && samePath(checkouts(root).main, checkouts(other).main);
}

const isPlainFolder = (p) => { try { const st = lstatSync(p); return st.isDirectory() && !st.isSymbolicLink(); } catch { return false; } };
// Whether a symlink or a junction lies at the path.
export const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

// The folder at the path `folder` inside `from`, linked at the same path inside the tree at `root` (a junction on
// Windows), when nothing lies there, the folder holding it does, and `from`'s is a plain folder. Made at a temporary
// name beside it and renamed into place, so the path only ever holds nothing or a whole link: Windows makes a junction
// in two steps. One another tool laid first is kept.
export function linkFolder(root, from, folder) {
  const path = join(root, folder);
  const source = join(from, folder);
  if (lexists(path) || !isPlainFolder(source)) return;
  const temporary = join(dirname(path), `.roadkeeper-linking-${process.pid}-${basename(path)}`);
  try {
    symlinkSync(source, temporary, process.platform === "win32" ? "junction" : "dir");
    renameSync(temporary, path);
  } catch {
    try { unlinkSync(temporary); } catch { /* never made, or already renamed */ }
  }
}

// The bytes of the lockfile beside the install folder `folder` in the checkout at `root`; null when it is no plain file
// under LOCK_CAP with no link on the way.
function lockBytes(root, folder) {
  const dir = dirname(join(root, folder));
  const path = join(dir, LOCKFILE);
  if (dir !== resolve(root) && !isPlainDir(root, dir)) return null;
  try {
    const st = lstatSync(path);
    return st.isFile() && st.size <= LOCK_CAP ? readFileSync(path) : null;
  } catch { return null; }
}

// whether the two checkouts pin the same packages: each holds the lockfile, the same byte for byte
function samePins(root, main, folder) {
  const ours = lockBytes(root, folder);
  const theirs = lockBytes(main, folder);
  return ours !== null && theirs !== null && ours.equals(theirs);
}

// The line a tool says when the main checkout's install is not linked into a worktree pinning other packages: this
// worktree's step first (installStep), then why.
const unpinnedLine = (folder) => `${installStep(folder, "this worktree")}: this worktree's ${LOCKFILE} differs from the ` +
  `main checkout's, so ${folder} is not linked from there`;

// The step that lays the install folder `folder` in the checkout `where` names: npm's for a `node_modules` folder, run
// in the folder holding it; else the folder named.
function installStep(folder, where) {
  if (posix.basename(folder) !== "node_modules") return `in ${where}, install the project's packages into ${folder}`;
  const parent = posix.dirname(folder);
  return `in ${where}, run \`npm ci\`${parent === "." ? "" : ` in ${parent}/`}`;
}

// The line saying the step that lays the install folder `folder` in the checkout `where` names (installStep), then
// what is missing.
const sayInstallStep = (folder, where) => `${installStep(folder, where)}: it has no ${folder}`;

// The line borrow-install says when the link to the main checkout's install could not be laid: this worktree's step
// first (installStep), then why.
const unlinkedLine = (folder) => `${installStep(folder, "this worktree")}: ${folder} could not be linked from the main checkout`;

// The line a tool says when a linked worktree's main checkout holds no install to lend.
const sayMainHasNone = (folder) => sayInstallStep(folder, "the main checkout");

// The line a tool says when a main checkout holds no install of its own.
const sayThisHasNone = (folder) => sayInstallStep(folder, "this checkout");

// The line refusing a run in the worktree at `root` whose install folder `folder` is still missing once worktreeInstall
// said `said`: that line, or this checkout's step when nothing was said; null when the folder is there, or the checkout
// pins no packages (no lockfile beside the folder), so it has nothing to install.
export function findInstallRefusal(root, folder, said) {
  if (!folder || lexists(join(root, folder))) return null;
  if (said) return said;
  return lockBytes(root, folder) ? sayThisHasNone(folder) : null;
}

// The install folder `folder` (null: none) of the worktree at `root`: { from, said }. `from`, the checkout whose install
// a run there uses: the root itself, unless it is a linked worktree with none of its own, which gets its main checkout's
// linked in (linkFolder) while the two pin the same packages (samePins); null when there is none to use. `said`, the
// fixed line saying where to install: in the main checkout when it holds no install and the worktree pins packages (a
// lockfile beside the folder; a project with none has nothing to install), in the worktree when the pins differ, a
// link to the main checkout's install already there removed first.
export function worktreeInstall(root, folder) {
  if (!folder) return { from: null };
  const { main, linked } = checkouts(root);
  const path = join(root, folder);
  const source = join(main, folder);
  const ours = isLink(path) && samePath(path, source);
  const itsOwn = lexists(path) && !ours;
  if (!linked || itsOwn) return { from: root };
  if (!isPlainFolder(source)) return lockBytes(root, folder) ? { from: null, said: sayMainHasNone(folder) } : { from: null };
  if (!samePins(root, main, folder)) {
    if (ours) { try { unlinkSync(path); } catch { /* left: the run finds it and fails */ } }
    return { from: null, said: unpinnedLine(folder) };
  }
  linkFolder(root, main, folder);
  return { from: main };
}

// Borrow the install of the worktree at `root`, its install folder `folder` (null: the stack has none), and say how:
// { code, line }. 0 with an install there to use: linked in now, already linked, the worktree's own, the main checkout's
// own, or none to borrow; 1 with none: worktreeInstall's line (the main checkout has none, or the pins differ, a link
// laid before removed), the main checkout itself has none, or the link could not be laid.
export function borrowInstall(root, folder) {
  if (!folder) return { code: 0, line: "the stack has no install to borrow" };
  const { linked } = checkouts(root);
  const path = join(root, folder);
  const before = lexists(path);
  const { from, said } = worktreeInstall(root, folder);
  if (said) return { code: 1, line: said };
  const mainHasNone = linked ? !from : !before;
  if (mainHasNone) return { code: 1, line: linked ? sayMainHasNone(folder) : sayThisHasNone(folder) };
  if (!linked) return { code: 0, line: `the main checkout uses its own ${folder}` };
  if (from === root) return { code: 0, line: `${folder} is this worktree's own` };
  if (before) return { code: 0, line: `${folder} already linked from the main checkout` };
  if (!lexists(path)) return { code: 1, line: unlinkedLine(folder) };
  return { code: 0, line: `${folder} linked from the main checkout` };
}
