// @level presentation
// Roadkeeper — the Architecture drawing's lanes, a part of its one embedded entry (tabDrawing, tab-drawing.mjs): once a
// view's lines are routed on the corridors (tab-routes.mjs), the runs that overlap along one corridor each take a lane
// of their own, a fixed spacing apart about the corridor's line, and a line's corners are where its runs, each moved to
// its lane, meet. Where a corridor's lanes have no room between the boxes either side of it, they sit closer to keep
// clear of the boxes, and ask the gap past them widened (layOutBoxes' extra, tab-layout.mjs). Pure.
//
// The page embeds each function here by its own source, in one scope with the entry's, the routes' and the geometry's.
//
// A routed line is laned as its runs in order, each across the one before it, each { h, at, from, to, laned }:
// whether it runs across (h); its place across its corridor (at: its y running across, else its x); its two ends along
// it, in the line's way (from, to); and whether it takes a lane (laned): a run between two of the corridors' nodes does;
// an end's stub, from its box to its port's node, keeps its port's place; the run carrying straight on from it shares
// that place where no other line's run is there, and the other runs beside it in its corridor take lanes clear of it.

import { makeNoExtra } from "./tab-layout.mjs";

// placeRunsInLanes: the place across its corridor of each run of each line (at, by line, by run), and the room its lanes
// lacked (extra, short; placeBundles). Each corridor's runs are laned (bundleByCorridor, placeBundles), then laned again
// by where the lanes moved their ends to, the runs of any two lines still drawn on one another (findDrawnMeetings) laned in
// one bundle, each run's span holding every span it was laned over before, until no two lines lie on one another and
// every run lies within the span its lane's room was read over (areRunsHeld), or for the rules' lane rounds.
export function placeRunsInLanes(lineRuns, L, rules) {
  var how = { L: L, spans: listBoxSpans(L), rules: rules, at: null, held: null }, joined = [], placed = null;
  for (var round = 0; round < rules.lane.rounds; round++) {
    var bundles = joinBundles(bundleByCorridor(lineRuns, how), joined);
    placed = placeBundles(bundles, how);
    var meetings = findDrawnMeetings(lineRuns, placed.at), held = collectHeldSpans(bundles);
    how = { L: L, spans: how.spans, rules: rules, at: placed.at, held: held };
    if (!meetings.length && areRunsHeld(lineRuns, { at: placed.at, held: held })) break;
    joined = joined.concat(meetings);
  }
  return placed;
}
// collectHeldSpans: the span each run of the bundles was laned over (bundleByCorridor' lo and hi), by line, by run.
export function collectHeldSpans(bundles) {
  var held = [];
  bundles.forEach(function (bundle) { bundle.forEach(function (run) { (held[run.k] = held[run.k] || [])[run.r] = [run.lo, run.hi]; }); });
  return held;
}
// areRunsHeld: whether each run of the lines, drawn at the places `lanes.at` (measureDrawnSpan), lies within the span it
// was laned over (`lanes.held`), so the room its lane was given holds it whole.
export function areRunsHeld(lineRuns, lanes) {
  return lineRuns.every(function (runs, k) {
    return !runs || runs.every(function (run, r) {
      var drawn = measureDrawnSpan(runs, { k: k, r: r }, lanes.at), span = lanes.held[k][r];
      return Math.min(drawn[0], drawn[1]) >= span[0] && Math.max(drawn[0], drawn[1]) <= span[1];
    });
  });
}
// listBoxSpans: each placed box of the layout `L`, its chips below included, as { id, x: [from, to], y: [from, to] }.
export function listBoxSpans(L) {
  return Object.keys(L.P).map(function (id) { var P = L.P[id]; return { id: id, x: [P.x, P.x + P.w], y: [P.y, P.y + P.H] }; });
}
// bundleByCorridor: the runs of the lines grouped by their corridor, each { id, k, r, h, at, pinned, lean, lo, hi }:
// its key (line:run), its line and run, its way and place, whether it keeps its place (an end's stub), the side its
// end's box lies on (findRunLean), and its span along the corridor (measureRunSpan); in each corridor, by where each starts, the
// runs whose spans overlap, each with the next, make one bundle.
export function bundleByCorridor(lineRuns, how) {
  var corridors = new Map(), out = [];
  lineRuns.forEach(function (runs, k) {
    if (!runs) return;
    runs.forEach(function (run, r) {
      var span = measureRunSpan(runs, { k: k, r: r }, how), key = (run.h ? 'h' : 'v') + run.at;
      if (!corridors.has(key)) corridors.set(key, []);
      corridors.get(key).push({ id: k + ':' + r, k: k, r: r, h: run.h, at: run.at, pinned: !run.laned, lean: findRunLean(runs, r), lo: span[0], hi: span[1] });
    });
  });
  corridors.forEach(function (runs) {
    runs.sort(function (a, b) { return a.lo - b.lo || a.hi - b.hi; });
    var bundle = null, reach = -Infinity;
    runs.forEach(function (run) {
      if (!bundle || run.lo > reach) { bundle = []; out.push(bundle); }
      bundle.push(run); reach = Math.max(reach, run.hi);
    });
  });
  return out;
}
// measureRunSpan: the span along its corridor of run `place.r` of a line's `runs` (line `place.k`), [from, to]: its two
// ends, and where the last laning moved the runs either side of it (how.at), the ends they moved it to, widened by the
// rules' lane pad each way, so two runs whose ends come within it overlap; and every span it was laned over before
// (how.held), so a run's span only grows from round to round.
export function measureRunSpan(runs, place, how) {
  var run = runs[place.r], ends = [run.from, run.to], pad = how.rules.lane.pad;
  if (how.at) ends = ends.concat(measureDrawnSpan(runs, place, how.at));
  var span = [Math.min.apply(null, ends) - pad, Math.max.apply(null, ends) + pad], held = how.held ? how.held[place.k][place.r] : span;
  return [Math.min(span[0], held[0]), Math.max(span[1], held[1])];
}
// findRunLean: the side of its corridor's line that run `r` of a line's `runs` meets its end's box on, where it meets an
// end's stub: -1 where the box lies before its line, 1 after it, 0 for a run between two other runs; so of two runs
// beside one another, each takes the lane nearer its own box, and neither's stub crosses the other's lane.
export function findRunLean(runs, r) {
  var last = runs.length - 1, edge = null;
  if (r === 1) edge = runs[0].from;
  else if (r === last - 1) edge = runs[last].to;
  return edge === null || !runs[r].laned ? 0 : Math.sign(edge - runs[r].at);
}
// measureDrawnSpan: run `place.r` of a line's `runs` as drawn with its runs at the places `at` (by line, by run): its two
// ends along it, where the runs before and after it sit, its first and last its ends on their boxes.
export function measureDrawnSpan(runs, place, at) {
  var r = place.r, last = runs.length - 1;
  return [r ? at[place.k][r - 1] : runs[r].from, r < last ? at[place.k][r + 1] : runs[r].to];
}
// joinBundles: `bundles` with every two holding the two runs of a pair in `joined` (each [id, id]) made one, its runs
// by where each starts.
export function joinBundles(bundles, joined) {
  var of = Object.create(null), root = bundles.map(function (b, n) { return n; });
  function findRoot(n) { while (root[n] !== n) n = root[n]; return n; }
  bundles.forEach(function (b, n) { b.forEach(function (run) { of[run.id] = n; }); });
  joined.forEach(function (pair) { var a = findRoot(of[pair[0]]), b = findRoot(of[pair[1]]); if (a !== b) root[b] = a; });
  var out = Object.create(null);
  bundles.forEach(function (b, n) { var m = findRoot(n); out[m] = (out[m] || []).concat(b); });
  return Object.keys(out).map(function (m) { return out[m].sort(function (a, b) { return a.lo - b.lo || a.hi - b.hi; }); });
}
// placeBundles: each bundle's runs at their lanes (placeBundle). Returns each run's place (at, by line, by run), and
// where a bundle's lanes lacked room, the px each gap past it needs (extra: x and y by the box past it, right and bottom
// at the drawing's edges, askExtra) and whether any lacked it (short).
export function placeBundles(bundles, how) {
  var at = [], extra = makeNoExtra(), short = false;
  bundles.forEach(function (bundle) {
    var placed = placeBundle(bundle, how);
    bundle.forEach(function (run, n) { (at[run.k] = at[run.k] || [])[run.r] = placed.at[n]; });
    if (placed.reach <= placed.across.room[1]) return;
    short = true;
    var spare = how.rules.lane.apart + (placed.reach - placed.across.room[0]) * how.rules.lane.spare;
    extra = askExtra(extra, { h: bundle[0].h, across: placed.across, px: placed.reach + spare });
  });
  return { at: at, extra: extra, short: short };
}
// placeBundle: a bundle's runs at their lanes, about its line: an end's stub's place where it holds one, else the middle
// of its corridors' places. Its lanes (assignLanes) the rules' lane spacing apart, a bundle with no stub moved or closed
// up to sit in the room across it (measureRoomAcross, shiftLanesIntoRoom), a bundle holding one closed up about its stub's place
// (fitPinnedLanes). Each run's place (at, in the bundle's order), the room across it (across) and how far past the room's
// near side its lanes reach at their spacing (reach).
export function placeBundle(bundle, how) {
  var pinned = bundle.filter(function (run) { return run.pinned; }), places = bundle.map(function (run) { return run.at; });
  var line = pinned.length ? pinned[0].at : (Math.min.apply(null, places) + Math.max.apply(null, places)) / 2;
  var spacing = how.rules.lane.apart, lanes = assignLanes(bundle, { line: line, spacing: spacing }), across = measureRoomAcross(bundle, { how: how, line: line });
  if (pinned.length) return { at: fitPinnedLanes(bundle, { lanes: lanes, room: across.room, line: line, spacing: spacing }).at, across: across, reach: line + lanes.hi * spacing };
  var shift = shiftLanesIntoRoom(lanes, across, { at: line, spacing: spacing });
  return { at: lanes.of.map(function (n) { return line + n * shift.spacing + shift.by; }), across: across, reach: across.room[0] + (lanes.hi - lanes.lo) * spacing };
}
// fitPinnedLanes: the lanes of a bundle holding a stub (`fit`: its lanes at the spacing, assignLanes; the room across
// it, measureRoomAcross; its line, the stub's place; the spacing): where they reach past the room, laned again on the
// roomier side of the line alone, and where they reach past it still, closer, as close as keeps the farthest lane in it.
export function fitPinnedLanes(bundle, fit) {
  var room = fit.room, line = fit.line, toward = room[1] - line >= line - room[0] ? 1 : -1;
  if (measureClosestFit(fit.lanes, fit) >= fit.spacing) return fit.lanes;
  var oneSide = assignLanes(bundle, { line: line, spacing: fit.spacing, side: toward }), closer = measureClosestFit(oneSide, fit);
  return closer >= fit.spacing ? oneSide : assignLanes(bundle, { line: line, spacing: Math.max(0, closer), side: toward });
}
// measureClosestFit: the widest spacing at which `lanes` (assignLanes), about `fit.line`, sit in the room `fit.room`.
export function measureClosestFit(lanes, fit) {
  var fits = [lanes.hi > 0 ? (fit.room[1] - fit.line) / lanes.hi : Infinity, lanes.lo < 0 ? (fit.line - fit.room[0]) / -lanes.lo : Infinity];
  return Math.min(fits[0], fits[1]);
}
// assignLanes: the lanes of a bundle's runs about its line (`place`: line, spacing, and side where the lanes keep to one
// side of it), the stubs first at their own places, then the runs carrying straight on from their own line's stub in
// their corridor (listLaningOrder): each such run keeps its stub's place where no run overlapping it sits within the
// spacing of it, so it shares its stub's line; every other run, and one whose stub's place is taken, takes the first
// lane, in the order 0, 1, -1, 2, -2 and on, the spacing apart from the line (0, -1, 1, -2, 2 for a run leaning before
// it, findRunLean; 0, 1, 2 or 0, -1, -2 on one side), that no such run sits within the spacing of. Each run's lane (of:
// a number of spacings from the line, null for a stub) and place (at), in the bundle's order, and the least and most
// lane (lo, hi).
export function assignLanes(bundle, place) {
  var of = bundle.map(function () { return null; }), at = bundle.map(function (run) { return run.at; }), taken = [], held = { taken: taken, at: at };
  bundle.forEach(function (run, n) { if (run.pinned) taken.push(n); });
  var order = listLaningOrder(bundle);
  order.stubbed.forEach(function (n) {
    if (isLaneTaken(bundle, held, { run: bundle[n], place: bundle[n].at, spacing: place.spacing })) return;
    of[n] = (bundle[n].at - place.line) / place.spacing; taken.push(n);
  });
  order.stubbed.concat(order.rest).forEach(function (n) {
    if (of[n] !== null) return;
    var run = bundle[n], lane = 0, side = run.lean < 0 ? -1 : 1;
    for (var k = 0; isLaneTaken(bundle, held, { run: run, place: place.line + lane * place.spacing, spacing: place.spacing }); k++) lane = pickNextLane(k, place.side || 0, side);
    of[n] = lane; at[n] = place.line + lane * place.spacing; taken.push(n);
  });
  var lanes = of.filter(function (n) { return n !== null; });
  return { of: of, at: at, lo: lanes.length ? Math.min.apply(null, lanes) : 0, hi: lanes.length ? Math.max.apply(null, lanes) : 0 };
}
// listLaningOrder: a bundle's runs that take lanes, by their index in it, in its order: those whose own line's stub lies
// in their corridor in the bundle (stubbed), so each carries straight on from it, and the rest.
export function listLaningOrder(bundle) {
  var stubs = bundle.filter(function (run) { return run.pinned; }), out = { stubbed: [], rest: [] };
  bundle.forEach(function (run, n) {
    var stubbed = stubs.some(function (stub) { return isSameCorridorLine(stub, run); });
    if (!run.pinned) out[stubbed ? 'stubbed' : 'rest'].push(n);
  });
  return out;
}
// isSameCorridorLine: whether two runs of a bundle (bundleByCorridor's) are one line's, in one corridor.
export function isSameCorridorLine(a, b) {
  return a.k === b.k && a.h === b.h && a.at === b.at;
}
// pickNextLane: the lane a run tries after its k-th try (assignLanes): on one side (`oneSide` 1 or -1), k + 1 lanes that
// way; else 1, -1, 2, -2 and on, each the other way for a run leaning before its line (`lean` -1).
export function pickNextLane(k, oneSide, lean) {
  if (oneSide) return oneSide * (k + 1);
  return lean * (k % 2 ? -(k + 1) / 2 : (k + 2) / 2);
}
// isLaneTaken: whether a place (`ask`: the run asking, the place, the spacing) is taken in a bundle: a run of `held` (its
// taken runs, by their index, and their places) overlapping the asking run sits within the spacing of it. The asking
// line's own stub in its corridor takes no place from it, so a run carrying straight on from it shares its line.
export function isLaneTaken(bundle, held, ask) {
  return held.taken.some(function (n) {
    var other = bundle[n], ownStub = other.pinned && isSameCorridorLine(other, ask.run), overlaps = !ownStub && other.lo <= ask.run.hi && ask.run.lo <= other.hi;
    return overlaps && Math.abs(held.at[n] - ask.place) < ask.spacing - 1e-6;
  });
}
// measureRoomAcross: the room across a bundle (`across`: the routes' how, its layout L, its boxes' spans and the rules' margin;
// the bundle's line), from the nearest box on one side of its line to the nearest on the other along the bundle's span,
// each the margin off, or the drawing's edge: [from, to] (room); each box on its far side along its span, { id, near,
// along }, near the margin off its side facing the line, along its span along the line (beyond); and the drawing's far
// edge (edge).
export function measureRoomAcross(bundle, across) {
  var how = across.how, h = bundle[0].h, along = h ? 'x' : 'y', way = h ? 'y' : 'x', margin = how.rules.margin, line = across.line;
  var lo = Math.min.apply(null, bundle.map(function (run) { return run.lo; })), hi = Math.max.apply(null, bundle.map(function (run) { return run.hi; }));
  var edge = h ? how.L.height : how.L.width, room = [0, edge], beyond = [];
  how.spans.forEach(function (s) {
    if (s[along][1] <= lo || s[along][0] >= hi) return;
    if (s[way][1] <= line) room[0] = Math.max(room[0], s[way][1] + margin);
    else if (s[way][0] >= line) { beyond.push({ id: s.id, near: s[way][0] - margin, along: s[along] }); room[1] = Math.min(room[1], s[way][0] - margin); }
  });
  return { room: room, beyond: beyond, edge: edge };
}
// shiftLanesIntoRoom: where a bundle's lanes (assignLanes), `place.spacing` apart about its line at `place.at`, sit in the room
// across it (measureRoomAcross), lane n at at + n * spacing + by: moved together not at all where they fit, else the least
// that keeps them in, a whole number of half spacings so no line jogs by a hair; where they are wider than the room,
// closer together to fill it, never through a box. Returns their spacing and how far they move (by).
export function shiftLanesIntoRoom(lanes, across, place) {
  var room = across.room, low = place.at + lanes.lo * place.spacing, high = place.at + lanes.hi * place.spacing, step = place.spacing / 2;
  if (high - low > room[1] - room[0]) {
    var closer = (room[1] - room[0]) / (lanes.hi - lanes.lo);
    return { spacing: closer, by: room[0] - place.at - lanes.lo * closer };
  }
  var fit = { spacing: place.spacing, by: 0 };
  if (low < room[0]) fit.by = Math.min(Math.ceil((room[0] - low) / step) * step, room[1] - high);
  else if (high > room[1]) fit.by = Math.max(-Math.ceil((high - room[1]) / step) * step, room[0] - low);
  return fit;
}
// findDrawnMeetings: the runs of two lines drawn on one another, the lines' runs at the places `at`: on one way, within a
// pixel across, their drawn spans (measureDrawnSpan) sharing more than half a pixel along. Each pair as [id, id]
// (bundleByCorridor' keys), so the next laning puts them in one bundle.
export function findDrawnMeetings(lineRuns, at) {
  var drawn = [], out = [];
  lineRuns.forEach(function (runs, k) {
    if (!runs) return;
    runs.forEach(function (run, r) {
      var span = measureDrawnSpan(runs, { k: k, r: r }, at);
      drawn.push({ id: k + ':' + r, k: k, h: run.h, at: at[k][r], lo: Math.min(span[0], span[1]), hi: Math.max(span[0], span[1]) });
    });
  });
  drawn.sort(function (a, b) { return Number(a.h) - Number(b.h) || a.at - b.at; });
  drawn.forEach(function (a, n) {
    for (var m = n + 1; m < drawn.length && isNearAcross(a, drawn[m]); m++) {
      var b = drawn[m], shared = Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo);
      if (b.k !== a.k && shared > 0.5) out.push([a.id, b.id]);
    }
  });
  return out;
}
// isNearAcross: whether drawn run `b`, at or after `a` in findDrawnMeetings' order, runs the same way within a pixel of it.
export function isNearAcross(a, b) {
  return b.h === a.h && b.at - a.at < 1;
}
// askExtra: `extra` (placeBundles') with every gap a bundle runs through on its far side (`ask`: its way, h, and the
// room across it, measureRoomAcross) asked wide enough that its lanes, with their spare, are clear up to `ask.px`: running
// across, the gap above each nearest box past it (y), else the gap left of it (x), by as much as that box lies short of
// it; a box behind a nearer one moves with it, its own gap kept; the drawing's bottom or right edge likewise. The most
// any bundle asks of one gap.
export function askExtra(extra, ask) {
  var out = addExtras(extra, makeNoExtra()), way = ask.h ? 'y' : 'x', edge = ask.h ? 'bottom' : 'right';
  var beyond = ask.across.beyond;
  beyond.forEach(function (b) {
    var behind = beyond.some(function (c) { return c.near < b.near && c.along[0] < b.along[1] && b.along[0] < c.along[1]; });
    if (!behind && b.near < ask.px) out[way][b.id] = Math.max(out[way][b.id] || 0, ask.px - b.near);
  });
  if (ask.across.edge < ask.px) out[edge] = Math.max(out[edge], ask.px - ask.across.edge);
  return out;
}
// addExtras: two extras (placeBundles') added gap by gap: what a layout widened by `was` lacks, on top of it.
export function addExtras(was, more) {
  var out = { x: Object.create(null), y: Object.create(null), right: was.right + more.right, bottom: was.bottom + more.bottom };
  ['x', 'y'].forEach(function (way) {
    [was, more].forEach(function (e) { for (var id in e[way]) out[way][id] = (out[way][id] || 0) + e[way][id]; });
  });
  return out;
}
