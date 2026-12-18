// @level presentation
// Roadkeeper — the Architecture drawing's routing, a deep module nested in the tab, its one interface this file; lib/ is
// private. The drawing's one embedded entry (tabDrawing, ../lib/tab-drawing.mjs) calls routeView and pickArrowPath: each
// arrow and declared relation between a view's placed boxes drawn as right-angle lines in the gaps between the boxes,
// its corners rounded, by a cheapest path along the corridors between the boxes (lib/tab-corridors.mjs; the search,
// lib/tab-route-search.mjs), each line on a lane of its own in each corridor (lib/tab-lanes.mjs), the gaps widened where
// the lanes lack room and the lines routed again; an arrow a plan adds drawn clean, straight or with one elbow, where
// its boxes leave room (pickArrowPath). Where no path is found, or the draw's search steps run out, an arrow is drawn as
// a curve from box to box, spread where curves share a box's side, and a relation as a straight line
// (../lib/tab-layout.mjs). Pure.
//
// The page embeds each function here and in lib/ by its own source (formatRoutingSources), in one scope with the
// drawing's entry, the geometry's and the rest of the tab's.

import { functionSources } from "../../../_function-sources.mjs";
import { arrowKey } from "../lib/tab-data.mjs";
import { drawArrowCurves, drawRelationStraight, layOutBoxes } from "../lib/tab-layout.mjs";
import * as tabCorridorsPart from "./lib/tab-corridors.mjs";
import { buildCorridors, growBoxes, measurePortSides, readNodeX, readNodeY, roundToHalfPixel } from "./lib/tab-corridors.mjs";
import * as tabLanesPart from "./lib/tab-lanes.mjs";
import { addExtras, placeRunsInLanes } from "./lib/tab-lanes.mjs";
import * as tabRouteSearchPart from "./lib/tab-route-search.mjs";
import { encodeState, findCheapestRouteOrNull, makeRouteSearch, readStateNode, readStateWay, takeStretch } from "./lib/tab-route-search.mjs";

// formatRoutingSources: the routing's client, each function by its own source, in the order the page embeds them: the
// corridors, the search, the lanes, then this file's client functions by name.
export function formatRoutingSources() {
  const routes = {
    clampIntoSpanOrNull, countLineEnds, crossesOtherBox, describeRoutedLayout, drawRoundedPath, findEndPoint, findEndSides,
    keepCorners, keepRoute, makeEndKey, makePoint, makeRouteRules, makeRun, pickArrowPath, pickEndPorts, placeCorners,
    placeElbowOrNull, placeFacingEndsOrNull, routeLineOrNull, routeLines, routePass, routeView, splitIntoRuns, widenOptions,
  };
  return [tabCorridorsPart, tabRouteSearchPart, tabLanesPart, routes].map(functionSources).join("\n");
}

// makeRouteRules: the routing's numbers, each in px, or in the search's steps.
export function makeRouteRules() {
  return {
    // no line runs within this much of a box it does not leave or enter
    margin: 4,
    // the corridors just outside a box run this far from its edges, twice the margin, so a corner rounded there stays
    // clear of the box
    clearance: 8,
    // corridors this close are one, at the first of them: the layout puts many a pixel or two apart, and one line
    // there keeps the graph small and a path free of jogs; moved by at most this, a corridor stays clear of the margin
    merge: 2,
    // a turn costs as much as 40 px of line, so a path turns only to save more than that
    bend: 40,
    // each line already on a stretch costs half its length more, so the lines spread through the gaps
    share: 0.5,
    // an end sits at least this far in from its side's corners, so no line leaves or enters at a corner
    inset: 14,
    // the ends on one box sit at least this far apart where its sides have room
    apart: 16,
    // a corner rounds at this radius, or less where a leg is short
    round: 8,
    // the search steps one draw may take across its lines, a floor plus an allowance per line, counted in steps, never
    // in time, so a drawing always draws the same lines; the lines past it draw the fallback. Measured unbounded on
    // Roadkeeper's own top view (75 boxes, 154 lines): 1.37 million steps, about 8.9 thousand a line, at most 44
    // thousand for one. The allowance, about twice that mean, routes it with room; the floor, about four times its
    // dearest line, lets a view of a few long lines route them all. A 400-box drawing of 819 lines takes about 280
    // thousand a line, so most of its lines draw the fallback
    steps: { floor: 200000, perLine: 20000 },
    // the lanes in one corridor sit `apart` from one another, as wide as the widest arrow, so no two lines touch; runs
    // whose ends come within `pad` of one another take lanes apart, so two lines' moved corners never meet; a view is
    // routed, its gaps widened for its lanes and routed again, up to `passes` times in all. A laning is redone up to
    // `rounds` times until it settles: on Roadkeeper's own views each pass's last laning settles within 8, and one
    // that does not keeps its lanes clear of the boxes still. A gap lacking room is asked half the lanes' width again
    // as `spare`, as the next routing brings more lines to it: the least of 0, 0.5 and 1 measured that leaves no two
    // lines on one another on those views
    lane: { apart: 6, pad: 2, passes: 3, rounds: 8, spare: 0.5 },
  };
}
// routeView: a view's routes, { layoutKey, L, paths }, for its `lines` in its `layout` ({ L, boxes, rows, options }:
// the layout laid from its boxes, its bands and its spacing by layOutBoxes, and those three): `last`, the view's last
// routes, where they were for the same layout (describeRoutedLayout), so a redraw that moves no box, the fonts' when
// they change no width, routes nothing; else its lines routed (routeLines), with the layout widened for their lanes (L).
export function routeView(last, lines, layout) {
  var layoutKey = describeRoutedLayout(layout.L);
  if (last && last.layoutKey === layoutKey) return last;
  var routed = routeLines(lines, layout);
  return { layoutKey: layoutKey, L: routed.L, paths: routed.paths };
}
// describeRoutedLayout: what the routing reads of the layout `L`, as one string: the drawing's size, the bands, and each placed
// box's place, size and chip row's end.
export function describeRoutedLayout(L) {
  var parts = [L.width, L.height, L.top.join(), L.rowH.join()];
  for (var id in L.P) { var P = L.P[id]; parts.push(id, P.x, P.y, P.w, P.h, P.H, P.b.row.end); }
  return parts.join('\n');
}
// routeLines: lines between the placed boxes of the layout `layout.L` (routeView), each { from, to, rf, rt, rel }, the
// boxes and the bands it leaves and enters, and whether it is a declared relation, routed with a lane each (routePass);
// where its lanes lacked room, the layout widened for them and the lines routed again on it, up to the rules' passes in
// all. Returns the layout routed last (L) and each line's path on it (paths): its runs' corners, each run at its lane,
// rounded; where no route is found or the draw's steps ran out, an arrow's curve from box to box, spread where curves
// share a box's side (drawArrowCurves), a relation's straight line (drawRelationStraight); null where a box is not placed.
export function routeLines(lines, layout) {
  var rules = makeRouteRules(), L = layout.L, extra = null, pass = routePass(lines, L);
  for (var n = 1; n < rules.lane.passes && pass.laned.short; n++) {
    extra = extra ? addExtras(extra, pass.laned.extra) : pass.laned.extra;
    L = layOutBoxes(layout.boxes, layout.rows, widenOptions(layout.options, extra)); pass = routePass(lines, L);
  }
  var paths = pass.lineRuns.map(function (runs, k) { return runs ? drawRoundedPath(placeCorners(runs, pass.laned.at[k]), rules.round) : null; });
  var unrouted = lines.map(function (line, k) { return k; }).filter(function (k) { return !pass.lineRuns[k] && L.P[lines[k].from] && L.P[lines[k].to]; });
  var arrows = unrouted.filter(function (k) { return !lines[k].rel; }), curves = drawArrowCurves(arrows.map(function (k) { return lines[k]; }), L);
  arrows.forEach(function (k, n) { paths[k] = curves[n]; });
  unrouted.forEach(function (k) { if (lines[k].rel) paths[k] = drawRelationStraight(lines[k], L); });
  return { L: L, paths: paths };
}
// widenOptions: the layout's spacing `options` (chooseLayoutOptions) with the gaps `extra` widens (layOutBoxes).
export function widenOptions(options, extra) {
  return Object.assign(Object.create(null), options, { extra: extra });
}
// routePass: the lines routed on the layout `L` and laned: each line's runs, routed along the corridors (routeLineOrNull),
// null where no route is found, a box is not placed or the draw's steps ran out (lineRuns); and the runs laned
// (placeRunsInLanes). All are routed together, in order, within the rules' steps for as many lines: each line pays for the
// stretches the earlier ones take, and the ends on one box keep apart.
export function routePass(lines, L) {
  var rules = makeRouteRules(), corridors = buildCorridors(L, countLineEnds(lines, L), rules);
  corridors.search = makeRouteSearch(corridors, rules.steps.floor + rules.steps.perLine * lines.length); corridors.taken = Object.create(null);
  var lineRuns = lines.map(function (line) { return L.P[line.from] && L.P[line.to] ? routeLineOrNull(corridors, line) : null; });
  return { lineRuns: lineRuns, laned: placeRunsInLanes(lineRuns, L, rules) };
}
// makeEndKey: the key of an end on box `id` in band `band` of the layout `L`: a one-band box's ends share one key, a
// spanning box's are keyed by their band.
export function makeEndKey(L, id, band) {
  var b = L.P[id].b;
  return id + '\n' + (b.spans ? band : b.top);
}
// countLineEnds: the ends the `lines` between placed boxes of the layout `L` take, by their key (makeEndKey), each { id, band,
// count }: its box, its band and how many ends sit there.
export function countLineEnds(lines, L) {
  var ends = Object.create(null);
  function add(id, band) { var k = makeEndKey(L, id, band); if (!ends[k]) ends[k] = { id: id, band: band, count: 0 }; ends[k].count++; }
  lines.forEach(function (line) { if (L.P[line.from] && L.P[line.to]) { add(line.from, line.rf); add(line.to, line.rt); } });
  return ends;
}
// pickEndPorts: the ports an end may take on box `id` in band `band` on the `corridors`: those of its key no earlier
// line took on the box, else any.
export function pickEndPorts(corridors, id, band) {
  var all = corridors.ports[makeEndKey(corridors.L, id, band)] || [], taken = corridors.taken[id] || [];
  var free = all.filter(function (p) { return !taken.some(function (t) { return t.node === p.node && t.way === p.way; }); });
  return free.length ? free : all;
}
// routeLineOrNull: line `line` routed on the `corridors`, its path found (findCheapestRouteOrNull) and kept there
// (keepRoute): its runs (splitIntoRuns), from its end on box `from` to its end on box `to`, each end on its box's
// side. Null where no path is found.
export function routeLineOrNull(corridors, line) {
  var starts = pickEndPorts(corridors, line.from, line.rf), goals = pickEndPorts(corridors, line.to, line.rt), states = findCheapestRouteOrNull(corridors, starts, goals);
  if (!states) return null;
  var head = states[0], tail = states[states.length - 1];
  var first = starts.filter(function (p) { return encodeState(p.node, p.way) === head; })[0], last = goals.filter(function (p) { return encodeState(p.node, p.way ^ 1) === tail; })[0];
  keepRoute(corridors, line, { states: states, first: first, last: last });
  var nodes = [];
  // a turn into the end's box at its port's node (turnIntoPort) holds the node twice: it is one point
  states.forEach(function (state, k) { var node = readStateNode(state); if (!k || node !== readStateNode(states[k - 1])) nodes.push([readNodeX(corridors, node), readNodeY(corridors, node)]); });
  return splitIntoRuns({ start: findEndPoint(corridors, line.from, first), nodes: nodes, end: findEndPoint(corridors, line.to, last) });
}
// splitIntoRuns: a routed path as its runs (tab-lanes.mjs), from its points (`path`: its end on its first box, start; the
// corridors' nodes it passes, nodes; its end on its last box, end): the stub from its start to its first node, the runs
// between its nodes where it turns, and the stub from its last node to its end; where a stub runs on along the run
// beside it, a run of no length across them at their node, so a lane moving the one steps across there.
export function splitIntoRuns(path) {
  var nodes = path.nodes, runs = [makeRun(path.start, nodes[0], false)];
  for (var k = 1, from = 0; k < nodes.length; k++) {
    var turns = k + 1 < nodes.length && (nodes[k + 1][1] === nodes[k][1]) !== (nodes[k][1] === nodes[k - 1][1]);
    if (k + 1 === nodes.length || turns) { runs.push(makeRun(nodes[from], nodes[k], true)); from = k; }
  }
  runs.push(makeRun(nodes[nodes.length - 1], path.end, false));
  return runs.reduce(function (out, run) {
    var before = out[out.length - 1];
    if (before && before.h === run.h) out.push({ h: !run.h, at: run.from, from: run.at, to: run.at, laned: true });
    out.push(run);
    return out;
  }, []);
}
// makeRun: the run from point `a` to point `b` on one corridor, laned or not (tab-lanes.mjs' runs).
export function makeRun(a, b, laned) {
  var h = a[1] === b[1];
  return h ? { h: true, at: a[1], from: a[0], to: b[0], laned: laned } : { h: false, at: a[0], from: a[1], to: b[1], laned: laned };
}
// placeCorners: a line's corners as drawn, its `runs` at the places `at` gives them (placeRunsInLanes): where two runs meet,
// a corner at the one's place and the other's; first and last, its two ends on its boxes.
export function placeCorners(runs, at) {
  var points = [makePoint(runs[0], { along: runs[0].from, across: at[0] })];
  for (var r = 1; r < runs.length; r++) points.push(runs[r - 1].h ? [at[r], at[r - 1]] : [at[r - 1], at[r]]);
  var last = runs[runs.length - 1];
  points.push(makePoint(last, { along: last.to, across: at[runs.length - 1] }));
  return keepCorners(points);
}
// makePoint: a point on run `run`, `place.along` along its way and `place.across` across it, as [x, y].
export function makePoint(run, place) {
  return run.h ? [place.along, place.across] : [place.across, place.along];
}
// keepRoute: line `line`'s route kept on the `corridors`: each stretch it takes counted, its two ports kept on their
// boxes (taken), so the lines routed after it pay for its stretches and keep their ends apart from its.
export function keepRoute(corridors, line, route) {
  for (var k = 1; k < route.states.length; k++) {
    var from = readStateNode(route.states[k - 1]);
    if (from !== readStateNode(route.states[k])) takeStretch(corridors, from, readStateWay(route.states[k]));
  }
  (corridors.taken[line.from] = corridors.taken[line.from] || []).push(route.first);
  (corridors.taken[line.to] = corridors.taken[line.to] || []).push(route.last);
}
// findEndPoint: where a line's end meets box `id`'s card, at its port: a bottom end at the card's bottom, past the chip
// row.
export function findEndPoint(corridors, id, port) {
  var P = corridors.L.P[id], x = readNodeX(corridors, port.node), y = readNodeY(corridors, port.node);
  if (port.way === 0) return [P.x + P.w, y];
  if (port.way === 1) return [P.x, y];
  return port.way === 2 ? [x, P.y + P.h] : [x, P.y];
}
// keepCorners: a path's points kept where it turns, and its two ends.
export function keepCorners(points) {
  var out = [points[0]];
  for (var k = 1; k < points.length - 1; k++) {
    var p = points[k - 1], q = points[k], n = points[k + 1];
    if ((q[0] - p[0]) * (n[1] - q[1]) !== (q[1] - p[1]) * (n[0] - q[0])) out.push(q);
  }
  out.push(points[points.length - 1]);
  return out;
}
// pickArrowPath: the path arrow `p` (a view's line: from, to and their bands, rf and rt) draws in the layout `L`, its
// routed path `drawn.routed` (routeLines'). An arrow a plan adds (`drawn.planned`, readPlannedMarks) is drawn clean,
// taking no lane: one straight line where its two boxes face each other (placeFacingEndsOrNull); else one elbow from
// one box's side into the other's top or bottom (placeElbowOrNull, either way round): the first whose every leg
// passes no other box (crossesOtherBox). Where none does, and for every other arrow, its routed path.
export function pickArrowPath(p, L, drawn) {
  if (drawn.planned.arrows[arrowKey(p.from, p.to)] !== true) return drawn.routed;
  var a = findEndSides(L, p.from, p.rf), b = findEndSides(L, p.to, p.rt), back = placeElbowOrNull(b, a);
  var clean = [placeFacingEndsOrNull(a, b), placeElbowOrNull(a, b), back && back.reverse()].filter(function (corners) {
    return corners && !corners.slice(1).some(function (c, k) { return crossesOtherBox([corners[k], c], p, L); });
  })[0];
  return clean ? drawRoundedPath(clean, makeRouteRules().round) : drawn.routed;
}
// findEndSides: box `id`'s place in the layout `L` and where an end in band `band` may sit on it (measurePortSides),
// { P, sides }; null where the box is not placed.
export function findEndSides(L, id, band) {
  var P = L.P[id];
  return P ? { P: P, sides: measurePortSides(L, P, { band: band, inset: makeRouteRules().inset }) } : null;
}
// placeFacingEndsOrNull: the two ends of a straight line from end `a`'s box to end `b`'s (findEndSides), [[x, y], [x,
// y]], where their sides face: side by side, at a height both sides' ends may take (rows), `a`'s middle where `b`'s side
// holds it; one above the other, at an x the upper box's bottom and the lower's top both take, the upper's bottom only
// where it takes ends. Null where a box is not placed, they do not face or they share no such place.
export function placeFacingEndsOrNull(a, b) {
  if (!a || !b) return null;
  var A = a.P, B = b.P, right = B.x >= A.x + A.w, down = B.y >= A.y + A.H, up = A.y >= B.y + B.H;
  if (right || A.x >= B.x + B.w) {
    var y = clampIntoSpanOrNull(a.sides.rows.mid, [Math.max(a.sides.rows.from, b.sides.rows.from), Math.min(a.sides.rows.to, b.sides.rows.to)]);
    return y === null ? null : [[right ? A.x + A.w : A.x, y], [right ? B.x : B.x + B.w, y]];
  }
  var upper = down ? a.sides : b.sides, lower = down ? b.sides : a.sides, stacked = (down || up) && upper.bottom;
  if (!stacked) return null;
  var x = clampIntoSpanOrNull((down ? a.sides.under : a.sides.cols).mid, [Math.max(upper.under.from, lower.cols.from), Math.min(upper.under.to, lower.cols.to)]);
  return x === null ? null : [[x, down ? A.y + A.h : A.y], [x, down ? B.y : B.y + B.h]];
}
// placeElbowOrNull: the corners of one elbow from end `a`'s box's side, at its middle, across to above or below end
// `b`'s box, then into its top or bottom at its middle (findEndSides), [start, corner, end]: each leg at least two
// corners long, so both corners round whole and the head has room; its bottom only where it takes ends, and the leg
// across clear of its chip row. Null where a box is not placed or the boxes leave no such elbow.
export function placeElbowOrNull(a, b) {
  if (!a || !b) return null;
  var A = a.P, B = b.P, least = 2 * makeRouteRules().round, y = roundToHalfPixel(a.sides.rows.mid), right = B.x >= A.x + A.w;
  var down = y <= B.y - least, top = down ? b.sides.cols : b.sides.under, x = roundToHalfPixel(top.mid), side = right ? A.x + A.w : A.x;
  var across = (right ? x - side : side - x) >= least, into = down || (b.sides.bottom && y >= B.y + B.H + least);
  return across && into ? [[side, y], [x, y], [x, down ? B.y : B.y + B.h]] : null;
}
// clampIntoSpanOrNull: `v` moved into `span` ([from, to]) on the half pixel, or null where the span is empty.
export function clampIntoSpanOrNull(v, span) {
  return span[0] > span[1] ? null : roundToHalfPixel(Math.min(Math.max(v, span[0]), span[1]));
}
// crossesOtherBox: whether the straight leg between `ends` passes within the routing's margin of a placed box of the
// layout `L` other than arrow `p`'s two (growBoxes).
export function crossesOtherBox(ends, p, L) {
  var x = [Math.min(ends[0][0], ends[1][0]), Math.max(ends[0][0], ends[1][0])], y = [Math.min(ends[0][1], ends[1][1]), Math.max(ends[0][1], ends[1][1])];
  return growBoxes(L, makeRouteRules().margin).some(function (box) {
    var other = box.id !== p.from && box.id !== p.to, acrossX = x[0] < box.span.x[1] && box.span.x[0] < x[1] + 1e-9, acrossY = y[0] < box.span.y[1] && box.span.y[0] < y[1] + 1e-9;
    var inTheWay = other && acrossX && acrossY;
    return inTheWay;
  });
}
// drawRoundedPath: a right-angle path through `corners`, each corner rounded at `radius`, or less where a leg is short.
export function drawRoundedPath(corners, radius) {
  var d = 'M' + corners[0][0] + ',' + corners[0][1];
  for (var k = 1; k < corners.length - 1; k++) {
    var p = corners[k - 1], q = corners[k], n = corners[k + 1], l1 = Math.hypot(q[0] - p[0], q[1] - p[1]), l2 = Math.hypot(n[0] - q[0], n[1] - q[1]);
    var r = Math.min(radius, l1 / 2, l2 / 2), a = [q[0] - (q[0] - p[0]) / l1 * r, q[1] - (q[1] - p[1]) / l1 * r], b = [q[0] + (n[0] - q[0]) / l2 * r, q[1] + (n[1] - q[1]) / l2 * r];
    d += ' L' + a[0] + ',' + a[1] + ' Q' + q[0] + ',' + q[1] + ' ' + b[0] + ',' + b[1];
  }
  var end = corners[corners.length - 1];
  return d + ' L' + end[0] + ',' + end[1];
}
