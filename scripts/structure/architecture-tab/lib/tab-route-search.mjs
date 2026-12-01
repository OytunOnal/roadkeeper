// @level presentation
// Roadkeeper — the Architecture drawing's route search, a part of its one embedded entry (tabDrawing, tab-drawing.mjs):
// a line's cheapest path on the corridors (tab-corridors.mjs) between the ports its two ends may take, for the routes
// (tab-routes.mjs). Pure.
//
// The page embeds each function here by its own source, in one scope with the entry's, the routes' and the corridors'.

import { readNodeX, readNodeY } from "./tab-corridors.mjs";

// makeRouteSearch: the search every line on the `corridors` reuses, for at most `steps` steps over all of them: each
// state's cost and previous state, a state being a node and the way the path entered it (encodeState); its heap; the
// states it wrote; each node's goal way; the range of the goal ports (aim); and the steps left.
export function makeRouteSearch(corridors, steps) {
  var count = corridors.columnCount * corridors.rowCount * 4;
  return { cost: new Float64Array(count).fill(Infinity), prev: new Int32Array(count).fill(-1), heap: [], touched: [], goal: new Int8Array(corridors.columnCount * corridors.rowCount).fill(-1), aim: null, stepsLeft: steps };
}
// encodeState: a search state, one number: the node at index `node` and the way the path entered it (0 right, 1 left,
// 2 down, 3 up).
export function encodeState(node, way) {
  return node * 4 + way;
}
// readStateNode, readStateWay: a state's node index and its way, read back.
export function readStateNode(state) {
  return state >> 2;
}
export function readStateWay(state) {
  return state & 3;
}
// findCheapestRouteOrNull: the cheapest path on the `corridors` from a port in `starts` to one in `goals` (each { node,
// way out of its box }), leaving the one box and entering the other: a stretch costs its length, and its length times
// rules.share more for each line already on it, and a turn rules.bend more. Searched cheapest estimate first (A*), the
// estimate never over the true cost, so the path found is the cheapest; each state taken off the heap spends one of the
// search's steps (corridors.search.stepsLeft). Its states (encodeState), first to last; null where no path reaches, or
// the steps run out first.
export function findCheapestRouteOrNull(corridors, starts, goals) {
  var search = corridors.search, path = null;
  if (!starts.length || !goals.length) return null;
  search.aim = measureAim(corridors, goals);
  goals.forEach(function (p) { search.goal[p.node] = p.way; });
  // a start keeps no previous state: -1, as the search left it
  starts.forEach(function (p) { var state = encodeState(p.node, p.way); if (isCheaper(search, state, 0)) keepState(corridors, state, 0); });
  while (search.heap.length && search.stepsLeft > 0) {
    var top = popHeap(search.heap), state = top[1];
    if (top[0] > rankState(search.cost[state], estimate(corridors, state))) continue;
    search.stepsLeft--;
    if (search.goal[readStateNode(state)] === (readStateWay(state) ^ 1)) { path = tracePathBack(search.prev, state); break; }
    expandState(corridors, state);
  }
  clearSearch(corridors, goals);
  return path;
}
// measureAim: the range, [x0, x1, y0, y1], holding every port in `ports`.
export function measureAim(corridors, ports) {
  var xs = ports.map(function (p) { return readNodeX(corridors, p.node); }), ys = ports.map(function (p) { return readNodeY(corridors, p.node); });
  return [Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys)];
}
// estimate: from `state` to the nearest point of the search's aim, the range holding its goal ports, the length and
// the turns no path can do without: at most the path's cost from there, as each stretch costs at least its length and
// each turn rules.bend. A path needs a turn to move on both axes, and two to go back against its way.
export function estimate(corridors, state) {
  var aim = corridors.search.aim, node = readStateNode(state), way = readStateWay(state), x = readNodeX(corridors, node), y = readNodeY(corridors, node);
  // how far the node has gone past the aim each way, in the order of the ways: right of it, left, below, above
  var past = [x - aim[1], aim[0] - x, y - aim[3], aim[2] - y];
  var dx = measureBeyond(past[0], past[1]), dy = measureBeyond(past[2], past[3]);
  var turns = (way < 2 ? dy : dx) > 0 ? 1 : 0;
  if (past[way] > 0) turns = 2;
  return dx + dy + turns * corridors.rules.bend;
}
// measureBeyond: how far a node lies outside the aim on one axis, given how far it has gone past each of its two edges,
// at most one of them above 0. Plain comparisons, no Math: a search reads it at every state, and a global read inside a
// suite's vm context costs several times a local one.
export function measureBeyond(past, pastOther) {
  if (past > 0) return past;
  return pastOther > 0 ? pastOther : 0;
}
// rankState: a state's place on the heap by its cost so far and its estimate: the least total first, and among equal
// totals the one nearest its aim, so the search follows one cheapest path rather than every path as cheap. An
// estimate's millionth stays under the least step's cost, half a pixel.
export function rankState(cost, estimated) {
  return cost + estimated + estimated / 1e6;
}
// isCheaper: whether `state` reached at `cost` is cheaper than the `search` has reached it so far.
export function isCheaper(search, state, cost) {
  return cost < search.cost[state];
}
// keepState: `state` kept at `cost` in the corridors' search, and put on its heap; the step that reached it writes
// itself as its previous.
export function keepState(corridors, state, cost) {
  var search = corridors.search;
  if (search.cost[state] === Infinity) search.touched.push(state);
  search.cost[state] = cost; pushHeap(search.heap, [rankState(cost, estimate(corridors, state)), state]);
}
// clearSearch: the search's costs, links, heap and goal cleared where this search wrote them, for the next line.
export function clearSearch(corridors, goals) {
  var search = corridors.search;
  search.touched.forEach(function (state) { search.cost[state] = Infinity; search.prev[state] = -1; });
  search.touched.length = 0; search.heap.length = 0;
  goals.forEach(function (p) { search.goal[p.node] = -1; });
}
// expandState: each stretch from `state` to the next node along a corridor, never straight back, costed into the
// search; and at a goal port's node reached another way, the turn there into its box (turnIntoPort).
export function expandState(corridors, state) {
  var node = readStateNode(state), way = readStateWay(state), rules = corridors.rules;
  turnIntoPort(corridors, state);
  for (var next = 0; next < 4; next++) {
    var nextNode = corridors.link[next][node];
    if (next === (way ^ 1) || nextNode < 0) continue;
    var length = next < 2 ? Math.abs(readNodeX(corridors, nextNode) - readNodeX(corridors, node)) : Math.abs(readNodeY(corridors, nextNode) - readNodeY(corridors, node));
    var cost = corridors.search.cost[state] + length * (1 + countStretchUse(corridors, node, next) * rules.share) + (next !== way ? rules.bend : 0);
    var reached = encodeState(nextNode, next);
    if (isCheaper(corridors.search, reached, cost)) { keepState(corridors, reached, cost); corridors.search.prev[reached] = state; }
  }
}
// turnIntoPort: from `state` at a goal port's node, reached along another way than into the port's box, the state that
// turns there into the box, costed one turn more: a port with no corridor straight out of it, a box's left side at the
// drawing's left edge, is entered by a turn at its node.
export function turnIntoPort(corridors, state) {
  var node = readStateNode(state), goal = corridors.search.goal[node], into = encodeState(node, goal ^ 1);
  if (goal < 0 || readStateWay(state) === (goal ^ 1)) return;
  var cost = corridors.search.cost[state] + corridors.rules.bend;
  if (isCheaper(corridors.search, into, cost)) { keepState(corridors, into, cost); corridors.search.prev[into] = state; }
}
// countStretchUse: how many lines already take the stretch from `node` the way `way`.
export function countStretchUse(corridors, node, way) {
  return pickStretchCounts(corridors, way)[findStretchStart(corridors, node, way)];
}
// takeStretch: the stretch from `node` the way `way` counted as taken by one more line.
export function takeStretch(corridors, node, way) {
  pickStretchCounts(corridors, way)[findStretchStart(corridors, node, way)]++;
}
// pickStretchCounts: the counts of the stretches running the way `way`: right of each node across (usedRight), under
// each node down (usedDown).
export function pickStretchCounts(corridors, way) {
  return way < 2 ? corridors.usedRight : corridors.usedDown;
}
// findStretchStart: the node a stretch from `node` the way `way` is counted at: the node itself going right or down,
// the next node going left or up (an odd way).
export function findStretchStart(corridors, node, way) {
  return way % 2 ? corridors.link[way][node] : node;
}
// tracePathBack: the states from a path's first to state `last`, by each one's previous.
export function tracePathBack(prev, last) {
  var states = [];
  for (var state = last; state >= 0; state = prev[state]) states.push(state);
  return states.reverse();
}
// pushHeap, popHeap: a heap of [cost, state], its cheapest on top.
export function pushHeap(heap, item) {
  heap.push(item);
  for (var k = heap.length - 1; k > 0;) {
    var up = (k - 1) >> 1;
    if (heap[up][0] <= heap[k][0]) break;
    var swap = heap[up]; heap[up] = heap[k]; heap[k] = swap; k = up;
  }
}
export function popHeap(heap) {
  var top = heap[0], last = heap.pop();
  if (!heap.length) return top;
  heap[0] = last;
  for (var k = 0; ;) {
    var left = 2 * k + 1, least = k;
    if (left < heap.length && heap[left][0] < heap[least][0]) least = left;
    if (left + 1 < heap.length && heap[left + 1][0] < heap[least][0]) least = left + 1;
    if (least === k) return top;
    var swap = heap[least]; heap[least] = heap[k]; heap[k] = swap; k = least;
  }
}
