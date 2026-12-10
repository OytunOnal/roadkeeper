// @level presentation
// Roadkeeper — the Architecture tab's drawing, the client's one embedded entry: tabDrawing, given the view's data
// (tabData, tab-data.mjs) and a text measure, counts and decides everything the client (tab-dom.mjs) draws. Pure:
// it reads nothing and writes nothing outside itself, keeping only each view's last routes; the measure is the page's
// canvas, fixed widths in a suite.
//
// The page embeds each function here by its own source (architecture-tab.mjs), in one scope with its five parts': the
// counting (tab-counts.mjs), the words (tab-words.mjs), the detail (tab-panel.mjs), the geometry (tab-layout.mjs) and
// the routes (tab-routes.mjs, with its corridors, tab-corridors.mjs, its search, tab-route-search.mjs, and its lanes,
// tab-lanes.mjs).

import { drawingOf } from "./tab-counts.mjs";
import { MARK } from "./tab-data.mjs";
import { chooseLayoutOptions, chooseRelationMarker, layOutBoxes, listShownRows, markPlannedArrow, placeBox, readBoxContent, sizeBox, spanBands, writeBandWords } from "./tab-layout.mjs";
import { listPanelBlocks } from "./tab-panel.mjs";
import { placeLayoutOptions, readPlaces } from "./tab-places.mjs";
import { pickArrowPath, routeView } from "./tab-routes.mjs";
import { arrowWords, chipWords, countWords, cycleLines, levelNames, pageOf } from "./tab-words.mjs";

// The drawing of the view's data `V`, `measure(text, role)` giving a text's width in a role's font: title, pkg (a
// module's title), stat (a box's header), line (a card's line), chip (an outside chip), usage (a box's
// usage, the line under its name), part (a nested module's chip). Returns:
// - size: a card's line and its chips' sizes;
// - node(id): a tree node, { id, kind, label, parent, lv }, or undefined;
// - scene(view, alignment), null for the top: drawScene; count(view, how), its count line: countView;
// - for a drawing beside another, the plan page's: rowHeights(view), its bands' heights laid out alone; places(view),
//   the places its last scene of the view hands the other (readPlaces); beside(scene, other), its scene as large as the
//   other's (shareSceneSize); fitFrame(stage, scene), the view fitting it in a stage filling its frame (fitToFrame);
// - panel(sel), the detail beside the drawing; shown(e, mode, sel), whether an arrow shows, is a Tab stop and is in the
//   accessibility tree; tip(a, edge), the lines an arrow's tip shows: listArrowTip;
//   fit(width, winH, scene), zoom(T, point, f), zoomKeepingSelection(T, f, view), wheel(T, w, point), kept(T, scene, stage) and dragged(dx, dy), the view's moves; takesWheel(held),
//   whose a wheel turn is, turnOrNull(held, w, place), the view a turn leaves or null for the page's, and
//   heldAfter(held, move, at), whether the drawing holds the wheel after a press or a focus move; escape(sel) and
//   open(id), what Esc and opening a node do; scrollsToDetail(stage, side), whether showing a node's detail scrolls the
//   page; openingButton(), the arrows toggle's button the drawing opens on, and toggleAfter(toggle, selection), the
//   toggle after the selection changes;
// - mode, what the drawing's mode allows (readDrawingMode), the drawing and its client reading it alike.
export function tabDrawing(V, measure) {
  // a card shows twelve lines of 16px, its 12px text with leading; a part chip is 20px tall, its 11px label with room
  // above and below and 7px left and right, and 5px apart, so two chips' outlines never touch; an outside chip is 18px
  // tall, its 10.5px label 6px from its left and right, and 6px apart and from its box's edges; a box's usage wraps onto
  // lines 13px apart, its 10.5px text with leading
  var LOOK = { size: { lines: 12, lineH: 16, partH: 20, partGap: 5, partPad: 7, chipH: 18, chipPad: 6, chipGap: 6, usageH: 13 } };
  var D = drawingOf(V), PG = pageOf(V, D, LOOK), mode = readDrawingMode(V.drawing);
  var drawing = { V: V, measure: measure, look: LOOK, D: D, pg: PG, routes: Object.create(null), mode: mode };
  return {
    size: LOOK.size, node: function (id) { return PG.N[id]; }, scene: function (view, alignment) { return drawScene(drawing, view, alignment); },
    rowHeights: function (view) { return layOutView(drawing, view, null).laid.rowH; },
    places: function (view) { return readPlaces(drawing.routes[view == null ? '' : view].L); }, beside: shareSceneSize, fitFrame: fitToFrame,
    count: function (view, how) { return countView(drawing, view, how); },
    panel: function (sel) { return listPanelBlocks(sel, PG); }, shown: mode.shown, tip: mode.tip,
    fit: fitToStage, zoom: zoomAt, zoomKeepingSelection: zoomKeepingSelection, wheel: applyWheelTurn, kept: keepInStage,
    takesWheel: drawingTakesWheel, turnOrNull: wheelTurnOrNull, heldAfter: holdsWheelAfter, dragged: isDrag,
    escape: chooseEscapeStep, open: function (id) { return chooseOpenStep(PG.N[id]); },
    scrollsToDetail: scrollsToDetail, openingButton: function () { return mode.openingButton(D.view(null)); }, toggleAfter: toggleAfter,
    mode: mode,
  };
}
// readDrawingMode: what the drawing's mode `name` (V.drawing) allows, one entry per mode: 'explorable', The Road's tab
// and the default, or 'still', the plan page's. Its fields: name; selects, whether a box, a nested module's chip or
// an arrow selects and opens on a click or a key, and Esc or a click on nothing clears or goes up; detail, whether the
// breadcrumb and the detail are drawn; drawsItself, whether it draws and fits itself on load, where a still drawing
// waits for its page (../still-joint/lib/tab-joint.mjs); boxRole and arrowRole, a box's and an arrow's role in the accessibility tree;
// shown and tip, whether an arrow shows and its tip's lines (decideArrowShown and listArrowTip, or their still forms);
// openingButton(view), the arrows toggle's button it opens on; markerSets, the arrowheads it defines, each [its ids'
// suffix, its class]: the plain, red, orange and declared relations' heads, and a still drawing's planned heads and
// the plan's red breaks' heads too.
export function readDrawingMode(name) {
  var heads = [['', ''], ['bad', 'bad'], ['exc', 'exc'], ['rel', 'rel']];
  if (name !== 'still') {
    return { name: 'explorable', selects: true, detail: true, drawsItself: true, boxRole: 'button', arrowRole: 'button', shown: decideArrowShown, tip: listArrowTip, openingButton: pickOpeningButton, markerSets: heads };
  }
  return { name: 'still', selects: false, detail: false, drawsItself: false, boxRole: 'img', arrowRole: 'img', shown: decideStillArrowShown, tip: listStillArrowTip, openingButton: function () { return 'all'; }, markerSets: heads.concat([['planned', 'planned'], ['planned-break', 'planned-break']]) };
}

// placeSizedBox: sized box `b` given its place in the layout `L` (P), its insides placed there (at) and what its tips say;
// `drawing` is tabDrawing's.
export function placeSizedBox(b, L, drawing) {
  var PG = drawing.pg;
  b.P = L.P[b.id]; b.at = placeBox(b, b.P, L);
  b.cycleTip = b.cy ? [b.title].concat(cycleLines(b.cy, drawing.V.cycles)) : null;
  for (var r in b.pf) b.pf[r].chips.forEach(function (c) { c.tip = [c.it.id, levelNames(PG.N[c.it.id].lv, PG.rings)]; });
  b.row.chips.forEach(function (c) { c.tip = chipWords(b.title, c.ch); });
}
// countView: view `view`'s count line (countWords) as the arrows toggle and the selection `how` ({ mode, selected, edge })
// leave it.
export function countView(drawing, view, how) {
  return countWords(drawing.D.view(view), drawing.pg, { view: view, mode: how.mode, selected: how.selected, edge: how.edge });
}
// drawScene: view `view` of `drawing` (tabDrawing's), null for the top: its bands, top to bottom, each { y, h,
// names }; its boxes in reading order (sortInReadingOrder), each sized, placed (P) and with its insides placed (at), its tips said; its arrows,
// each { e, d, look, words, access }, the arrow's file edges in e; the declared relations drawn, each { r, d, at, url,
// tip, access }; the totals; the width and height. Each arrow's and relation's path d is routed around the boxes, all
// together once for the view's layout (routeView; `drawing` keeps each view's last routes), so the toolbar, a
// selection and a hover only show, hide or light a line, never move one; an arrow a plan adds straight where its boxes
// face (pickArrowPath). No arrow draws its count: its tip and its
// name say it. What the accessibility tree reads, access: an arrow is a button named by its tip's first line, an image
// in a still drawing, where it does nothing; a
// relation is an image named by its tip.
export function drawScene(drawing, view, alignment) {
  var V = drawing.V, PG = drawing.pg, key = view == null ? '' : view;
  var layout = layOutView(drawing, view, alignment), agg = layout.agg, boxes = layout.boxes, arrows = [], relations = [];
  var lines = agg.arrows.concat(V.relations.map(function (r) { return makeRelationLine(r, layout.laid); }));
  drawing.routes[key] = routeView(drawing.routes[key], lines, { L: layout.laid, boxes: boxes, rows: layout.rows, options: layout.options });
  var L = drawing.routes[key].L, paths = drawing.routes[key].paths;
  boxes.forEach(function (b) { placeSizedBox(b, L, drawing); });
  agg.arrows.forEach(function (p, i) {
    if (!paths[i]) return;
    var words = arrowWords(p, PG);
    arrows.push({ e: p, d: pickArrowPath(p, L, { planned: PG.planned, routed: paths[i] }), look: markPlannedArrow(p, V.kinds, PG.planned), words: words, access: { role: drawing.mode.arrowRole, name: words.tip[0] } });
  });
  V.relations.forEach(function (r, k) {
    var d = paths[agg.arrows.length + k], mark = chooseRelationMarker(r), tip = r.a + ' → ' + r.b + ' · ' + r.k + ' (declared)';
    if (d) relations.push({ r: r, d: d, at: mark.at, url: mark.url, tip: tip, access: { role: 'img', name: tip } });
  });
  return {
    width: L.width, height: L.height, boxes: sortInReadingOrder(boxes), arrows: arrows, relations: relations,
    bands: layout.rows.map(function (r) { return { y: L.top[r], h: L.rowH[r], names: writeBandWords(r, V.rings) }; }),
    totals: agg.totals,
  };
}
// layOutView: view `view` of `drawing` (tabDrawing's) laid out, not routed, as the drawing beside asks (`alignment`,
// placeLayoutOptions): its boxes and arrows (agg, drawingView), its boxes sized, the bands it shows (rows), its spacing
// (options) and its boxes' places (laid, layOutBoxes).
export function layOutView(drawing, view, alignment) {
  var PG = drawing.pg, measure = drawing.measure;
  var agg = drawing.D.view(view), boxes = agg.boxes.map(function (x) { return sizeBox(readBoxContent(x, PG), PG, measure); });
  var rows = listShownRows(view != null ? spanBands(PG.N[view].lv, PG.rows, PG.none) : null, boxes, PG.none);
  var options = placeLayoutOptions(chooseLayoutOptions(boxes, drawing.V.rings), alignment);
  return { agg: agg, boxes: boxes, rows: rows, options: options, laid: layOutBoxes(boxes, rows, options) };
}
// sortInReadingOrder: placed boxes as a reader's eye meets them, so the page draws them, and Tab reaches them, in that order:
// by the band their top sits in, top band first; in a band, its lines top to bottom, each left to right. Their places
// stay, and no two meet, so the order paints nothing differently.
export function sortInReadingOrder(boxes) {
  return boxes.map(function (b, i) { return { b: b, i: i }; }).sort(function (x, y) {
    return x.b.top - y.b.top || x.b.P.y - y.b.P.y || x.b.P.x - y.b.P.x || x.i - y.i;
  }).map(function (x) { return x.b; });
}
// makeRelationLine: declared relation `r` as a line between its boxes, leaving and entering at their top bands, in the
// layout `L`, marked a relation (rel); a box not placed gives no band.
export function makeRelationLine(r, L) {
  var a = L.P[r.a], b = L.P[r.b];
  return { from: r.a, to: r.b, rf: a ? a.b.top : null, rt: b ? b.b.top : null, rel: true };
}

// decideArrowShown: whether an arrow shows, hot or dim, and is a Tab stop, by the arrows toggle (`mode`: bad, all, selected)
// and what is hovered and selected (`sel`: { hover, selected, edge }). The focus is the hovered and the selected box
// together: their arrows and the selected arrow always show, hot; the rest dim while anything has the focus, unless the
// toggle shows only those. A shown arrow is a Tab stop; a declared relation (`e.rel`) never is. An arrow or a relation
// not shown is out of the accessibility tree too (ariaHidden).
export function decideArrowShown(e, mode, sel) {
  var isEndOf = function (b) { return b != null && (e.from === b || e.to === b); };
  var f = sel.hover != null || sel.selected != null, t = isEndOf(sel.hover) || isEndOf(sel.selected), s = sel.edge === e;
  var shown = mode === 'all' || (mode === 'bad' && (e.mark > MARK.inward || e.rel)) || t || s;
  return { shown: shown, hot: t || s, dim: (f || !!sel.edge) && !t && !s && mode !== 'selected', tabStop: shown && !e.rel, ariaHidden: !shown };
}
// decideStillArrowShown: whether an arrow of a still drawing shows, hot or dim (decideArrowShown's fields): every arrow
// shows, whatever the toggle `mode`, hot or dim by the hover alone (`sel`); none is a Tab stop, since none opens anything.
export function decideStillArrowShown(e, mode, sel) {
  var s = decideArrowShown(e, 'all', { hover: sel.hover, selected: null, edge: null });
  return { shown: true, hot: s.hot, dim: s.dim, tabStop: false, ariaHidden: false };
}
// listStillArrowTip: the lines a still drawing's arrow `a` shows as its tip: its words' tip alone, since nothing on a
// still drawing is selected or clicked.
export function listStillArrowTip(a) {
  return a.words.tip;
}
// listArrowTip: the lines scene arrow `a`'s tip shows, `edge` the selected arrow's file edges or null: its words' tip, and
// the line asking for a click while it is not the one selected, whose file pairs the detail already lists.
export function listArrowTip(a, edge) {
  return a.e === edge ? a.words.tip : a.words.tip.concat([a.words.ask]);
}
// measureFitMargin: what Fit leaves between a drawing and the stage's edge; a move may pull a drawing larger than the stage as
// far past its edge (keepInStage), so the floor keeps Fit's own view.
export function measureFitMargin() {
  return 10;
}
// readFitLimits: what a fit keeps to: room, the 12px gap above the first band and as much below the last band; up, the
// most a small drawing grows, so its 12px lines stay near the page's own 14px text.
export function readFitLimits() {
  return { room: 24, up: 1.15 };
}
// fitToStage: the zoom that fits the whole drawing in the stage, every band in it: its width within measureFitMargin each side,
// at most readFitLimits' up, and the stage's height: the drawing's, within 380 px and 85% of the window, so the stage stays on one
// screen; a taller drawing shrinks until its height fits too, however small its text, and a zoom reads it. Nothing
// overflows the stage, so the wheel scrolls the page. Its view goes through the floor, so the first move never jumps.
export function fitToStage(width, winH, scene) {
  var limits = readFitLimits(), margin = measureFitMargin();
  var across = Math.min(limits.up, (width - 2 * margin) / scene.width), H = Math.max(380, Math.min(winH * 0.85, scene.height * across + limits.room));
  var k = Math.min(across, (H - limits.room) / scene.height);
  var T = keepInStage({ k: k, x: Math.max(margin, (width - scene.width * k) / 2), y: 12 }, scene, { width: width, height: H });
  return { k: T.k, x: T.x, y: T.y, H: H };
}
// fitToFrame: the view fitting the whole drawing `scene` in a still drawing's stage ({ width, height }), which fills its
// frame: as large as both ways allow, within measureFitMargin across and readFitLimits' room down, growing at most its
// up, centred.
export function fitToFrame(stage, scene) {
  var limits = readFitLimits(), margin = measureFitMargin();
  var k = Math.min(limits.up, (stage.width - 2 * margin) / scene.width, (stage.height - limits.room) / scene.height);
  return keepInStage({ k: k, x: (stage.width - scene.width * k) / 2, y: (stage.height - scene.height * k) / 2 }, scene, stage);
}
// shareSceneSize: drawn scene `scene` as large as `other` ({ width, height }) too, each way, its boxes kept: two drawings
// beside each other at one size, so one view shows both alike.
export function shareSceneSize(scene, other) {
  return { width: Math.max(scene.width, other.width), height: Math.max(scene.height, other.height), boxes: scene.boxes };
}
// zoomAt: the view `T` zoomed by `f` about `point`, which stays put; the zoom stays within 0.15 and 2.5, and a view
// already below 0.15, a Fit of a large drawing, zooms out no further, never in.
export function zoomAt(T, point, f) {
  var k = Math.min(2.5, Math.max(Math.min(0.15, T.k), T.k * f));
  return { k: k, x: point.x - (point.x - T.x) * k / T.k, y: point.y - (point.y - T.y) * k / T.k };
}
// zoomKeepingSelection: the view `T` after "+" or "−" zoom it by `f`, `view` ({ stage, scene, selected }: the
// stage's size, the drawing with its placed boxes, the selected box's id or null). With a box of the scene selected,
// the zoom is about the box's centre, and the view then moves just enough to keep the whole box measureFitMargin inside the
// stage each way it fits at the new zoom; with none, about the stage's centre; either view kept at its content's
// edge (keepInStage).
export function zoomKeepingSelection(T, f, view) {
  var stage = view.stage, scene = view.scene;
  var box = view.selected == null ? null : scene.boxes.filter(function (b) { return b.id === view.selected; })[0];
  if (!box) return keepInStage(zoomAt(T, { x: stage.width / 2, y: stage.height / 2 }, f), scene, stage);
  var P = box.P, Z = zoomAt(T, { x: T.x + (P.x + P.w / 2) * T.k, y: T.y + (P.y + P.H / 2) * T.k }, f);
  var x = Z.x + shiftIntoStage(Z.x + P.x * Z.k, P.w * Z.k, stage.width), y = Z.y + shiftIntoStage(Z.y + P.y * Z.k, P.H * Z.k, stage.height);
  return keepInStage({ k: Z.k, x: x, y: y }, scene, stage);
}
// shiftIntoStage: how far a stretch of a box, starting `at` and `size` long one way on a stage `room` long that way,
// moves to lie measureFitMargin inside both its ends: none where it already does, or where it cannot fit.
export function shiftIntoStage(at, size, room) {
  var margin = measureFitMargin(), fits = size + 2 * margin <= room;
  if (!fits) return 0;
  if (at < margin) return margin - at;
  return Math.min(0, room - margin - (at + size));
}
// isDrag: whether a pointer moved `dx`, `dy` from where it went down far enough to drag: past 4 px, so a click that
// slips a little still selects.
export function isDrag(dx, dy) {
  return Math.abs(dx) + Math.abs(dy) > 4;
}
// applyWheelTurn: the view `T` after a wheel turn `w` ({ deltaX, deltaY, shiftKey, ctrlKey, metaKey }) over `point`:
// ctrl or cmd zooms about the point, shift scrolls sideways, else it scrolls both ways.
export function applyWheelTurn(T, w, point) {
  if (w.ctrlKey || w.metaKey) return zoomAt(T, point, Math.exp(-w.deltaY * 0.0015));
  if (w.shiftKey) return { k: T.k, x: T.x - (w.deltaY || w.deltaX), y: T.y };
  return { k: T.k, x: T.x - w.deltaX, y: T.y - w.deltaY };
}
// drawingTakesWheel: whether a wheel turn is the drawing's: only while it `held` the wheel (holdsWheelAfter); the keys
// held with the turn, ctrl and cmd included, never take it from the page.
export function drawingTakesWheel(held) {
  return held === true;
}
// wheelTurnOrNull: the view after a wheel turn `w` on the drawing at `place` ({ T, point, scene, stage }: its view,
// the pointer's point, the drawing and its stage), or null when the turn is the page's. Only while the drawing `held`
// the wheel: ctrl or cmd zooms it; else the turn scrolls it only in a direction in which it overflows the stage
// (overflowsStage), as far as its edge (keepInStage), and a turn that moves it nowhere is the page's, so the page
// scrolls on. At Fit the whole drawing is in the stage (fitToStage), so a turn without ctrl or cmd is the page's.
export function wheelTurnOrNull(held, w, place) {
  var T = place.T, scene = place.scene, stage = place.stage, zooms = w.ctrlKey || w.metaKey;
  if (!drawingTakesWheel(held)) return null;
  var to = applyWheelTurn(T, w, place.point);
  var scrollsAcross = zooms || overflowsStage(scene.width * T.k, stage.width);
  var scrollsDown = zooms || overflowsStage(scene.height * T.k, stage.height);
  var next = keepInStage({ k: to.k, x: scrollsAcross ? to.x : T.x, y: scrollsDown ? to.y : T.y }, scene, stage);
  if (zooms) return next;
  return next.x === T.x && next.y === T.y ? null : next;
}
// holdsWheelAfter: whether the drawing holds the wheel, `held` before, after a 'press' or a 'focus' move lands `at`: the
// 'drawing', its 'toolbar' (−, +, Fit and the arrows toggle) or elsewhere on the 'page'. A press on the drawing or its
// toolbar takes the wheel or keeps it; the focus moving in keeps what it was, so Tab alone never takes it; a press or
// the focus anywhere else gives it back.
export function holdsWheelAfter(held, move, at) {
  if (at !== 'drawing' && at !== 'toolbar') return false;
  return move === 'press' || held === true;
}
// keepInStage: the view `T` kept at its content's edge, the drawing `scene` ({ width, height }) at T.k on a stage
// ({ width, height }), each way apart: larger than the stage, it passes its edge by at most measureFitMargin; smaller, it stays
// inside the stage.
export function keepInStage(T, scene, stage) {
  var margin = measureFitMargin();
  function keepWithinRoom(at, size, room) {
    var overflows = overflowsStage(size, room), lo = overflows ? room - size - margin : 0, hi = overflows ? margin : room - size;
    return Math.min(hi, Math.max(lo, at));
  }
  return { k: T.k, x: keepWithinRoom(T.x, scene.width * T.k, stage.width), y: keepWithinRoom(T.y, scene.height * T.k, stage.height) };
}
// overflowsStage: whether a drawing `size` long, at its scale, one way, is longer than its stage's `room` that way.
export function overflowsStage(size, room) {
  return size > room;
}
// pickOpeningButton: the arrows toggle's button the drawing opens on, by the top view `view` (drawingView), its lines not
// routed: Violations ('bad') when an arrow between two of its drawn boxes is red or orange, else All arrows ('all'); a
// declared relation does not count.
export function pickOpeningButton(view) {
  var drawn = Object.create(null);
  view.boxes.forEach(function (b) { drawn[b.id] = true; });
  return view.arrows.some(function (p) { return drawn[p.from] && drawn[p.to] && p.mark > MARK.inward; }) ? 'bad' : 'all';
}
// toggleAfter: the arrows toggle `toggle` ({ mode, pressedBySelection }) after the selection becomes `selection`
// ({ selected, edge }). A box or an arrow selected: Violations presses Selected, which the selection then holds. Nothing
// selected: Selected, while the selection holds it, presses Violations again. Any other button stays.
export function toggleAfter(toggle, selection) {
  if (selection.selected != null || selection.edge) return toggle.mode === 'bad' ? { mode: 'selected', pressedBySelection: true } : toggle;
  return toggle.mode === 'selected' && toggle.pressedBySelection ? { mode: 'bad', pressedBySelection: false } : toggle;
}
// chooseEscapeStep: what Esc does with `sel` ({ edge, selected }): 'clear' a selected arrow or node first, else go 'up'.
export function chooseEscapeStep(sel) {
  return sel.edge || sel.selected != null ? 'clear' : 'up';
}
// chooseOpenStep: what opening a node does: a file 'show's its detail, a module is 'enter'ed as a view.
export function chooseOpenStep(node) {
  return node.kind === 'file' ? 'show' : 'enter';
}
// scrollsToDetail: whether showing a node's detail scrolls the page to it, by where the stage and the detail sit (each
// a box, { top, bottom }): only while the detail sits under the drawing, in a narrow window; beside it, the page stays still.
export function scrollsToDetail(stage, side) {
  return side.top >= stage.bottom;
}
