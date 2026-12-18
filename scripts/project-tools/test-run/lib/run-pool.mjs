// @level infrastructure
// Roadkeeper — how many of the project tools' test runs go at once: one per processor, in a pool callers may share
// (same-cases' two trees take their turns in one), or, for the test sweep of a stack whose runs build into one output
// of the tree, one at a time.

import { availableParallelism } from "node:os";

const WORKERS = availableParallelism(); // runs side by side: one per processor

// A pool every caller of it shares: `pool(tasks)` runs each task, WORKERS at a time across all the tasks any caller has
// handed it, in the order they were handed in; a promise of their results, in the tasks' order.
export function makeSharedPool() {
  let freeSlots = WORKERS;
  const waiting = [];
  const takeSlot = () => (freeSlots > 0 ? (freeSlots--, Promise.resolve()) : new Promise((resolve) => waiting.push(resolve)));
  const release = () => { const next = waiting.shift(); if (next) next(); else freeSlots++; };
  return (tasks) => Promise.all(tasks.map(async (task) => {
    await takeSlot();
    try { return await task(); } finally { release(); }
  }));
}

// Each task run, WORKERS at a time: a promise of their results, in the tasks' order.
export const runInPool = (tasks) => makeSharedPool()(tasks);

// The test sweep's tasks, each a run in the worktree `setup` holds (test-run.mjs's setUpTests): run WORKERS at a time
// (runInPool), or one at a time when the stack's runs build into one output of the tree (the adapter's
// `sharesBuildOutput`), which two runs at once would each hold from the other. A promise of their results, in the
// tasks' order.
export async function runSweepTasks({ adapter }, tasks) {
  if (!adapter.sharesBuildOutput) return runInPool(tasks);
  const results = [];
  for (const task of tasks) results.push(await task());
  return results;
}
