// @level presentation
// Roadkeeper — the Architecture drawing's corridors, a part of its one embedded entry (tabDrawing, tab-drawing.mjs): the
// graph its routes search (tab-routes.mjs). Its candidate lines run just outside each box's edges, through its middle,
// and out from each port a line's end may take on a box's side, as far as the next box; a node sits where two candidate
// lines meet outside every box, and a stretch joins two nodes next on one line where it passes no box. Pure.
//
// The page embeds each function here by its own source, in one scope with the entry's and the routes'.

import { clipToBand, measureBand } from "./tab-layout.mjs";

// buildCorridors: the corridors over the layout `L` by the routing's `rules`, for the line ends `ends` (each { id,
// band, count } by its box and band): the candidate lines' places across (xs) and down (ys), columnCount by rowCount;
// a node's index, row by row, j * columnCount + i; whether a node sits there (hasNode); each node's next node each way
// (link, by way: 0 right, 1 left, 2 down, 3 up), -1 where none; how many lines take each stretch, the stretch right of
// a node (usedRight) and the one under it (usedDown); and the ports each end may take (ports, by its key), each
// { node, way out of its box }.
export function buildCorridors(L, ends, rules) {
  var boxes = growBoxes(L, rules.margin), sides = Object.create(null);
  for (var key in ends) sides[key] = listEndPlaces(L, ends[key], rules);
  var lines = listCandidateLines(L, { boxes: boxes, sides: sides }, rules.clearance), across = mergeLines(lines.across, rules.merge), down = mergeLines(lines.down, rules.merge);
  var xs = across.at, ys = down.at, columnCount = xs.length, rowCount = ys.length, count = columnCount * rowCount;
  var corridors = { L: L, rules: rules, xs: xs, ys: ys, columnCount: columnCount, rowCount: rowCount, hasNode: new Uint8Array(count), usedRight: new Uint16Array(count), usedDown: new Uint16Array(count), ports: Object.create(null) };
  var link = corridors.link = [0, 1, 2, 3].map(function () { return new Int32Array(count).fill(-1); });
  ys.forEach(function (y, j) {
    var row = listRowStretches(corridors, j, { spans: down.spans[j], cross: across.spans, cut: findBoxesCut(boxes, y, 'y') });
    row.nodes.forEach(function (node) { corridors.hasNode[node] = 1; });
    row.stretches.forEach(function (s) { link[0][s[0]] = s[1]; link[1][s[1]] = s[0]; });
  });
  xs.forEach(function (x, i) {
    listColumnStretches(corridors, i, { spans: across.spans[i], cut: findBoxesCut(boxes, x, 'x') }).forEach(function (s) { link[2][s[0]] = s[1]; link[3][s[1]] = s[0]; });
  });
  for (var k in sides) corridors.ports[k] = findEndPorts(corridors, sides[k]);
  return corridors;
}
// readNodeX, readNodeY: where the node at index `node` of the `corridors` sits, across and down.
export function readNodeX(corridors, node) {
  return corridors.xs[node % corridors.columnCount];
}
export function readNodeY(corridors, node) {
  var columns = corridors.columnCount;
  return corridors.ys[(node - node % columns) / columns];
}
// growBoxes: each placed box of the layout `L`, its chips below included, grown by `margin` on every side, as { id,
// span: { x, y } }, its span on each axis, [from, to]: what no line enters but at its own ends.
export function growBoxes(L, margin) {
  return Object.keys(L.P).map(function (id) {
    var P = L.P[id];
    return { id: id, span: { x: [P.x - margin, P.x + P.w + margin], y: [P.y - margin, P.y + P.H + margin] } };
  });
}
// roundToHalfPixel: `v` to the nearest half pixel, so two candidate lines at one place are one line.
export function roundToHalfPixel(v) {
  return Math.round(v * 2) / 2;
}
// isWithin: whether `v` lies inside `span`, [from, to], its ends not counted.
export function isWithin(span, v) {
  return span[0] < v && v < span[1];
}
// listCandidateLines: the candidate lines, across (each at an x, running down) and down (each at a y, running across),
// each a Map from its place to the spans it runs along, [from, to]: `clearance` outside each box's four edges and
// through its middle, the whole drawing long; one at the drawing's right edge and one at its bottom; and out from each
// port on an end's side (`placed.sides`, by its key), from the box's edge to the next grown box (measurePortRay,
// `placed.boxes`).
export function listCandidateLines(L, placed, clearance) {
  var across = new Map(), down = new Map(), whole = [-Infinity, Infinity];
  function add(lines, at, span) { var k = roundToHalfPixel(at); if (!lines.has(k)) lines.set(k, []); lines.get(k).push(span); }
  for (var id in L.P) {
    var P = L.P[id];
    [P.x - clearance, P.x + P.w + clearance, P.x + P.w / 2].forEach(function (x) { add(across, x, whole); });
    [P.y - clearance, P.y + P.H + clearance, P.y + P.h / 2].forEach(function (y) { add(down, y, whole); });
  }
  add(across, L.width, whole); add(down, L.height, whole);
  for (var key in placed.sides) placed.sides[key].forEach(function (place) { add(place.way < 2 ? down : across, place.at, measurePortRay(L.P[place.id], place, placed.boxes)); });
  return { across: across, down: down };
}
// mergeLines: a Map of candidate lines (listCandidateLines) with the lines lying within `merge` of one another made
// one, at the first of them, so the graph holds one line where the layout puts several a pixel or two apart: in order,
// each merged line's place (at) and the spans of the lines it holds (spans).
export function mergeLines(lines, merge) {
  var at = [], spans = [];
  Array.from(lines.keys()).sort(function (a, b) { return a - b; }).forEach(function (v) {
    var last = at.length - 1;
    if (last < 0 || v - at[last] > merge) { at.push(v); spans.push([]); last++; }
    spans[last] = spans[last].concat(lines.get(v));
  });
  return { at: at, spans: spans };
}
// findLineIndex: the index of the merged line (mergeLines) holding a candidate line at `v`: the last one at or before
// it.
export function findLineIndex(at, v) {
  var lo = 0, hi = at.length - 1;
  while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (at[mid] <= v) lo = mid; else hi = mid - 1; }
  return lo;
}
// measurePortRay: the span of the line out from the port `place` ({ id, way, at }) on box `P`'s side: from the box's
// edge, the way out of it, to the nearest grown box (growBoxes) its line runs into that way, or the drawing's end.
export function measurePortRay(P, place, boxes) {
  var edge = [P.x + P.w, P.x, P.y + P.h, P.y][place.way], out = place.way % 2 ? -1 : 1, near = out * Infinity, axis = place.way < 2 ? 'y' : 'x';
  boxes.forEach(function (box) {
    var along = box.span[axis === 'y' ? 'x' : 'y'], face = out > 0 ? along[0] : along[1];
    var ahead = (face - edge) * out >= 0 && (near - face) * out > 0, inWay = isWithin(box.span[axis], place.at) && ahead;
    if (box.id !== place.id && inWay) near = face;
  });
  return out > 0 ? [edge, near] : [near, edge];
}
// findBoxesCut: the grown boxes (growBoxes) a candidate line at `at` on axis `axis` ('x' or 'y') runs inside, each as
// the span it holds along the line, [from, to].
export function findBoxesCut(boxes, at, axis) {
  var along = axis === 'y' ? 'x' : 'y';
  return boxes.filter(function (box) { return isWithin(box.span[axis], at); }).map(function (box) { return box.span[along]; });
}
// isOnLine: whether `v` lies on a candidate line's `spans`.
export function isOnLine(spans, v) {
  return spans.some(function (span) { return span[0] <= v && v <= span[1]; });
}
// isInsideCut: whether `v` lies inside one of the `cut` spans (findBoxesCut), so inside a grown box.
export function isInsideCut(cut, v) {
  return cut.some(function (span) { return isWithin(span, v); });
}
// listRowStretches: row j's nodes and stretches on the `corridors`: along its line (row.spans), a node where a line
// across (row.cross) meets it outside every box (nodes), each joined to the one before it where the line between them
// runs and passes no box (row.cut): each stretch [from, to], left to right.
export function listRowStretches(corridors, j, row) {
  var prev = -1, y = corridors.ys[j], nodes = [], stretches = [];
  for (var i = 0; i < corridors.columnCount; i++) {
    var x = corridors.xs[i], node = j * corridors.columnCount + i;
    if (!isOnLine(row.spans, x) || isInsideCut(row.cut, x)) { prev = -1; continue; }
    if (!isOnLine(row.cross[i], y)) continue;
    nodes.push(node);
    if (prev >= 0) stretches.push([prev, node]);
    prev = node;
  }
  return { nodes: nodes, stretches: stretches };
}
// listColumnStretches: column i's stretches on the `corridors`: each of its nodes (hasNode) joined to the one above it
// where its line runs between them and passes no box (column.cut): each [from, to], top to bottom.
export function listColumnStretches(corridors, i, column) {
  var prev = -1, stretches = [];
  for (var j = 0; j < corridors.rowCount; j++) {
    var y = corridors.ys[j], node = j * corridors.columnCount + i;
    if (!isOnLine(column.spans, y) || isInsideCut(column.cut, y)) { prev = -1; continue; }
    if (!corridors.hasNode[node]) continue;
    if (prev >= 0) stretches.push([prev, node]);
    prev = node;
  }
  return stretches;
}
// listEndPlaces: where the ends `end` ({ id, band, count }) may sit on its box, each { id, way out of the box, at }:
// `at` along the side, its y on the left (way 1) and right (0), its x on the top (3) and bottom (2), each side giving as
// many places as the box has ends there (spreadOnSide), on the sides its band allows (measurePortSides). A place moves
// back by up to the rules' merge when its line is merged (mergeLines), so the places sit that much further apart and
// further in from the side's first corner, and stay the inset and `apart` from the corners and one another.
export function listEndPlaces(L, end, rules) {
  var sides = measurePortSides(L, L.P[end.id], { band: end.band, inset: rules.inset }), out = [], merge = rules.merge;
  function put(way, side) {
    spreadOnSide({ from: side.from + merge, to: side.to, mid: side.mid }, end.count, rules.apart + merge).forEach(function (at) { out.push({ id: end.id, way: way, at: at }); });
  }
  put(0, sides.rows); put(1, sides.rows);
  if (sides.top) put(3, sides.cols);
  if (sides.bottom) put(2, sides.under);
  return out;
}
// measurePortSides: where an end on the placed box `P` may sit, on its card (h), never beside or under the chip row
// hanging below a one-band card: along its left and right sides (rows), along its top (cols) and along its bottom right
// of the chip row (under), each { from, to, mid }, `end.inset` in from its corners; and whether its top and its bottom
// take ends, its bottom only with room right of the chips. A box spanning bands takes an end only within band
// `end.band`: its sides there, its top only in its first band and its bottom only in its last.
export function measurePortSides(L, P, end) {
  var b = P.b, inset = end.inset, chips = b.spans ? 0 : b.row.end, rows = [P.y, P.y + P.h], under = [P.x + chips, P.x + P.w], top = true, bottom = under[1] - under[0] >= 2 * inset;
  if (b.spans && L.top[end.band] != null) { rows = clipToBand(P.y, P.y + P.h, measureBand(L, end.band, 0)); top = end.band === b.top; bottom = end.band === b.bot; }
  function makeSide(span) { return { from: span[0] + inset, to: span[1] - inset, mid: (span[0] + span[1]) / 2 }; }
  return { rows: makeSide(rows), cols: makeSide([P.x, P.x + P.w]), under: makeSide(under), top: top, bottom: bottom };
}
// spreadOnSide: up to `count` places on a side (measurePortSides), `apart` from one another, the side's middle first,
// then either side of it in turn, each within the side's span; where none is, its middle alone.
export function spreadOnSide(side, count, apart) {
  var mid = roundToHalfPixel(side.mid), out = [];
  function put(at) { var onSide = at >= side.from && at <= side.to; if (onSide && out.length < count) out.push(at); }
  put(mid);
  for (var k = 1; out.length < count && k * apart <= side.mid - side.from; k++) { put(mid + k * apart); put(mid - k * apart); }
  return out.length ? out : [mid];
}
// findEndPorts: the ports of the places `places` (listEndPlaces), each { node, way }: the node just outside its side,
// the rules' clearance from the box, on the merged lines holding its own (findLineIndex), where one sits there.
export function findEndPorts(corridors, places) {
  var clearance = corridors.rules.clearance, out = [];
  places.forEach(function (place) {
    var P = corridors.L.P[place.id], x = [P.x + P.w + clearance, P.x - clearance, place.at, place.at][place.way], y = [place.at, place.at, P.y + P.H + clearance, P.y - clearance][place.way];
    var node = findLineIndex(corridors.ys, roundToHalfPixel(y)) * corridors.columnCount + findLineIndex(corridors.xs, roundToHalfPixel(x));
    if (corridors.hasNode[node]) out.push({ node: node, way: place.way });
  });
  return out;
}
