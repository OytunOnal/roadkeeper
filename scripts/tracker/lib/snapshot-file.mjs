// @level infrastructure
// Roadkeeper — the tracker's snapshot file, docs/roadkeeper/issues.json: read back cleaned (clean-snapshot.mjs), the
// tree's own, else, in a linked worktree, its main checkout's (scripts/_git.mjs); written whole inside the root unless
// a newer read is on disk; each undated issue's first-seen day carried from the previous snapshot. Reads a plain file
// under SNAPSHOT_CAP with no link on the way from its root; refuses anything else as no snapshot.

import { join } from "node:path";
import { todayLocal } from "../../_clock.mjs";
import { insideRoot, readPlainFile, replaceFile, recordsDir } from "../../_files.mjs";
import { mainCheckout } from "../../_git.mjs";
import { cleanSnapshot } from "./clean-snapshot.mjs";

export const SNAPSHOT = "docs/roadkeeper/issues.json"; // the last read, in the records folder, for an offline draw
const SNAPSHOT_CAP = 64 * 1024 * 1024; // bytes of a snapshot read back

// the snapshot file under `root`, cleaned, or null when there is none to read
function readSnapshotFile(root) {
  if (!recordsDir(root)) return null;
  const text = readPlainFile(join(root, SNAPSHOT), SNAPSHOT_CAP);
  if (text == null) return null;
  try { return cleanSnapshot(JSON.parse(text)); } catch { return null; }
}

// The tree's snapshot: its own, else, in a linked worktree, its main checkout's, read under the same guards from the
// main checkout's root. { snap, fromMainCheckout }, snap null when neither is read.
export function readTreeSnapshot(root) {
  const own = readSnapshotFile(root);
  if (own) return { snap: own, fromMainCheckout: false };
  const main = mainCheckout(root);
  const mainSnap = main ? readSnapshotFile(main) : null;
  return { snap: mainSnap, fromMainCheckout: mainSnap !== null };
}

// Whether the tree's own snapshot on disk comes from a later read than `snap`, one made beside this one. Reads within
// the same second are equal. A `fetched` later than now is no read (a hand edit, a clock set back), else it would
// stop every later write.
export function newerReadOnDisk(root, snap) {
  const disk = readSnapshotFile(root);
  const diskRead = disk ? disk.fetched : null;
  if (!diskRead || Date.parse(diskRead) > Date.now()) return false;
  const thisRead = snap && snap.fetched;
  return !thisRead || diskRead > thisRead;
}

// Writes `snap` whole to the tree's own snapshot, unless a newer read is on disk (newerReadOnDisk).
export function writeSnapshotUnlessNewerOnDisk(root, snap) {
  const path = join(root, SNAPSHOT);
  if (insideRoot(root, path) && !newerReadOnDisk(root, snap)) replaceFile(path, JSON.stringify(snap, null, 1) + "\n");
}

// The day Roadkeeper first saw each issue with no creation date: the previous snapshot's, or today. A dated issue has none.
export function stampSeen(snap, previous) {
  const before = new Map((previous ? previous.issues : []).map((i) => [i.number, i.seenAt]));
  const today = todayLocal();
  for (const i of snap.issues) i.seenAt = i.createdAt ? null : before.get(i.number) || today;
  return snap;
}
