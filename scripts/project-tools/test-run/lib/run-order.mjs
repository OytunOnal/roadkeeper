// @level domain
// Roadkeeper — the order a tree's test runs start in: the slowest first, so none of them starts last and holds the
// rest waiting; a run whose time is not known yet goes ahead of them all, since it may be the slowest.

// The groups' indexes (each group a run's test files) in the order their runs start: first each group with a file that
// `seconds` (a map of file to its seconds) holds no entry for, in the groups' order, then the rest by their files'
// seconds summed, slowest first.
function orderRunsSlowestFirst(groups, seconds) {
  const isTimed = (group) => group.every((file) => seconds.has(file));
  const sumSeconds = (group) => group.reduce((sum, file) => sum + seconds.get(file), 0);
  const indexes = groups.map((_, k) => k);
  const untimed = indexes.filter((k) => !isTimed(groups[k]));
  const timed = indexes.filter((k) => isTimed(groups[k])).sort((a, b) => sumSeconds(groups[b]) - sumSeconds(groups[a]));
  return [...untimed, ...timed];
}

// Each group's run, `runAt(group, k)`, taking its turn in `pool` (run-pool.mjs' makeSharedPool or runInPool), the runs
// started in orderRunsSlowestFirst's order: a promise of their results in the groups' order.
export async function runSlowestFirst({ pool, groups, seconds }, runAt) {
  const order = orderRunsSlowestFirst(groups, seconds);
  const started = await pool(order.map((k) => () => runAt(groups[k], k)));
  const results = [];
  order.forEach((k, at) => { results[k] = started[at]; });
  return results;
}
