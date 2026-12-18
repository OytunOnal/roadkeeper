// @level presentation
// Roadkeeper — the Architecture drawing's geometry, a part of its one embedded entry (tabDrawing, tab-drawing.mjs): it sizes
// the boxes, lays them out in the bands, and gives an arrow's curve from box to box, spread where curves share a box's
// side, and a declared relation's straight line, which a line takes where it is not routed (../routing/routing.mjs), and a
// declared relation's marker. Pure.
//
// The page embeds each function here by its own source, in one scope with the entry's (architecture-tab.mjs) and the
// words' (tab-words.mjs).

import { countInWords } from "../../../_words.mjs";
import { arrowKey, drawsRed, MARK } from "./tab-data.mjs";
import { measurePlacesRight, placeFromOutside } from "./tab-places.mjs";
import { declLine, filesLeftOutWords, foldLines, insideLine, isNewBreak, listModuleNotes, markClass, moduleCardLines, moreChipText, moreChipWords, seamMarkWords } from "./tab-words.mjs";

// spanBands: the bands a set of levels holds (occ), and the first and last of them; a box spans every band between, the
// ones it only crosses included. No level holds the band past the rings.
export function spanBands(levels, rows, none) {
  var occ = [], seen = Object.create(null);
  for (var i = 0; i < levels.length; i++) {
    var r = levels[i] >= 0 && rows[levels[i]] != null ? rows[levels[i]] : null;
    if (r == null || seen[r]) continue;
    seen[r] = 1; occ.push(r);
  }
  if (!occ.length) occ.push(none);
  occ.sort(function (a, b) { return a - b; });
  return { top: occ[0], bot: occ[occ.length - 1], occ: occ };
}
// listShownRows: the bands a view draws, top to bottom — the top view (`span` null) every ring, a module's view the rings
// its span covers — and any band a box holds, the no-level band among them.
export function listShownRows(span, boxes, none) {
  var rs = [], lo = 0, hi = none - 1;
  if (span) { lo = span.top; hi = Math.min(span.bot, none - 1); }
  for (var r = lo; r <= hi; r++) rs.push(r);
  for (var i = 0; i < boxes.length; i++) for (var q = boxes[i].top; q <= boxes[i].bot; q++) if (rs.indexOf(q) < 0) rs.push(q);
  return rs.sort(function (a, b) { return a - b; });
}
// layOutBoxes: the bands as rows, `rows` top to bottom. A box spanning bands takes the first column on the left whose
// bands it spans are free and reaches from its top band's top to its bottom band's bottom; a one-band box flows in its
// band right of the columns, wrapped at o.rowW, a new line where its `sub` changes. A band is as tall as the most any
// box needs of it: box.need[row]. Each place keeps its box (b) and its whole height (H), a one-band box's chips below it.
// With the places, the bands' tops and heights and the drawing's size, it gives the spacing the routes read: where the
// boxes start (left), the gap between two columns (gx) and a band's padding (pad).
//
// `o.extra`, where given, widens gaps the routes' lanes need (../routing/routing.mjs), each line and column kept as it was
// wrapped: x, by box id, the px added left of a box, so it and the boxes right of it in its line move right (left of
// a spanning box's column, its column and all right of it); y, by box id, the px added above a box's line, so it and
// the lines under it move down (above its band's first line, or a spanning box: its band's whole content); right and
// bottom, the px added at the drawing's right and bottom edges.
//
// `o.minRows`, where given, is each band's least height, by band; `o.places`, the places of a drawing beside
// (readPlaces), sets the boxes' places (placeFromOutside) and widens no gap.
export function layOutBoxes(boxes, rows, o) {
  var multi = boxes.filter(function (b) { return b.bot > b.top; }), single = boxes.filter(function (b) { return b.bot <= b.top; });
  var extra = (!o.places && o.extra) || makeNoExtra();
  var cols = placeSpanningColumns(multi), flow = flowLines(single, rows, o), bands = layBands(rows, { multi: multi, flow: flow, extra: extra }, o);
  var P = Object.create(null), x0 = o.left;
  cols.forEach(function (c) {
    x0 += findMostExtra(c.boxes, extra.x);
    c.boxes.forEach(function (b) {
      var y = bands.top[b.top] + o.pad + bands.firstExtra[b.top], h = bands.top[b.bot] + bands.rowH[b.bot] - o.pad - y;
      P[b.id] = { x: x0 + (c.w - b.w) / 2, y: y, w: b.w, h: h, H: h, b: b };
    });
    x0 += c.w + o.gx;
  });
  var flowW = 0;
  rows.forEach(function (r) {
    flow[r].lines.forEach(function (line, m) {
      var shift = 0, dy = bands.top[r] + o.pad + bands.firstExtra[r] + bands.lineExtra[r][m];
      line.forEach(function (p) {
        shift += extra.x[p.b.id] || 0;
        P[p.b.id] = { x: x0 + p.x + shift, y: dy + p.y, w: p.b.w, h: p.b.h || 0, H: p.b.H, b: p.b };
        flowW = Math.max(flowW, p.x + shift + p.b.w);
      });
    });
  });
  var width = x0 + flowW + 40 + extra.right;
  if (o.places) { P = placeFromOutside(P, bands, o); width = measurePlacesRight(P) + 40; }
  return { P: P, top: bands.top, rowH: bands.rowH, width: width, height: bands.height + extra.bottom, left: o.left, gx: o.gx, pad: o.pad };
}
// makeNoExtra: an extra (layOutBoxes' o.extra) that widens no gap.
export function makeNoExtra() {
  return { x: Object.create(null), y: Object.create(null), right: 0, bottom: 0 };
}
// placeSpanningColumns: the columns the boxes spanning bands take, left to right, each { used, boxes, w }: a box takes the
// first column whose bands it spans are free.
export function placeSpanningColumns(multi) {
  var cols = [];
  multi.forEach(function (b) {
    var c = cols.filter(function (col) { for (var q = b.top; q <= b.bot; q++) if (col.used[q]) return false; return true; })[0];
    if (!c) { c = { used: Object.create(null), boxes: [], w: 0 }; cols.push(c); }
    for (var q2 = b.top; q2 <= b.bot; q2++) c.used[q2] = 1;
    c.boxes.push(b); c.w = Math.max(c.w, b.w);
  });
  return cols;
}
// flowLines: each band's one-band boxes flowed in lines, by band: its lines, each its boxes as { b, x, y } from the
// flow's corner, wrapped at o.rowW and where a box's `sub` changes, o.gx and o.gy apart; and its height (h).
export function flowLines(single, rows, o) {
  var flow = Object.create(null);
  rows.forEach(function (r) {
    var x = 0, y = 0, lh = 0, sub = null, lines = [];
    single.forEach(function (b) {
      if (b.top !== r) return;
      var startsLine = x && (x + b.w > o.rowW || b.sub !== sub);
      if (startsLine) { x = 0; y += lh + o.gy; lh = 0; }
      if (!x) lines.push([]);
      sub = b.sub; lines[lines.length - 1].push({ b: b, x: x, y: y }); x += b.w + o.gx; lh = Math.max(lh, b.need[r] || 0);
    });
    flow[r] = { lines: lines, h: lines.length ? y + lh : 0 };
  });
  return flow;
}
// layBands: each band's top and height, and what its content moves down by: `firstExtra`, above its first line and its
// spanning boxes that start in it; `lineExtra`, by line, the sum added above it and the lines before it. A band is as
// tall as the most any box needs of it, its flow taller by what its lines moved, and at least as tall as o.minRows
// gives it, where given; then as tall again as its first extra.
// `content`: the boxes spanning bands (multi), the one-band boxes' flow (flowLines) and the extra.
export function layBands(rows, content, o) {
  var top = [], rowH = [], firstExtra = [], lineExtra = [], y0 = 0;
  rows.forEach(function (r) {
    var lines = content.flow[r].lines, starting = content.multi.filter(function (b) { return b.top === r; }), sum = 0;
    firstExtra[r] = findMostExtra(starting.concat(lines.length ? lines[0].map(function (p) { return p.b; }) : []), content.extra.y);
    lineExtra[r] = lines.map(function (line, m) { sum += m ? findMostExtra(line.map(function (p) { return p.b; }), content.extra.y) : 0; return sum; });
    var h = content.flow[r].h + sum;
    content.multi.forEach(function (b) { if (r >= b.top && r <= b.bot) h = Math.max(h, b.need[r] || 0); });
    rowH[r] = Math.max(o.minRow, h + 2 * o.pad, (o.minRows && o.minRows[r]) || 0) + firstExtra[r]; top[r] = y0; y0 += rowH[r];
  });
  return { top: top, rowH: rowH, firstExtra: firstExtra, lineExtra: lineExtra, height: y0 };
}
// findMostExtra: the most px `extra` (by box id) asks for any of the boxes `boxes`, 0 where it asks none.
export function findMostExtra(boxes, extra) {
  return boxes.reduce(function (most, b) { return Math.max(most, extra[b.id] || 0); }, 0);
}
// chooseLayoutOptions: the drawing's spacing — band padding, gaps between boxes, a left margin for the band's name — a band
// tall enough for its ring's names, and a row as wide as the boxes' area asks, within 1100 and 1700.
export function chooseLayoutOptions(boxes, rings) {
  var area = boxes.reduce(function (s, b) { return s + b.w * (b.H || b.body); }, 0);
  var peers = rings.reduce(function (n, r) { return Math.max(n, r.length); }, 1);
  return { pad: 16, left: 170, gx: 40, gy: 30, minRow: Math.max(56, 26 + 15 * peers), rowW: Math.max(1100, Math.min(1700, Math.sqrt(area) * 1.6)) };
}
// writeBandWords: a band's name, its lines — a ring's peers one per line, so a long ring's name stays left of the boxes; the
// band past the rings is "no level".
export function writeBandWords(r, rings) {
  var none = rings.length;
  if (r === none) return ['no level'];
  return rings[none - 1 - r].map(function (n, j) { return (j ? '| ' : '') + n; });
}
// cutText: `t` as it fits in `width`, `measureWidth` measuring it: whole, or its longest start that fits with an ellipsis
// after it.
export function cutText(t, width, measureWidth) {
  if (measureWidth(t) <= width) return t;
  for (var k = t.length - 1; k > 0; k--) if (measureWidth(t.slice(0, k) + '…') <= width) return t.slice(0, k) + '…';
  return '…';
}
// flowChips: part chips laid left to right in `width`, a new line where the next would pass it, `o.gap` apart; a chip
// wider than the width is cut to it, its text (t) cut with it to leave `o.pad` each side, `o.measureWidth` measuring it.
export function flowChips(items, width, o) {
  var x = 0, line = 0, out = [];
  items.forEach(function (it) {
    var w = Math.min(width, it.w);
    if (x && x + w > width) { line++; x = 0; }
    out.push({ it: it, t: w < it.w ? cutText(it.t, w - 2 * o.pad, o.measureWidth) : it.t, x: x, line: line, w: w }); x += w + o.gap;
  });
  return { chips: out, lines: items.length ? line + 1 : 0 };
}
// readBoxContent: what a box shows — a module's interface, its files and the way in, and skips; a file's
// declarations, a file no module holds its exported ones, and what uses it and what it depends on — at most pg.look.size.lines lines, the rest counted; its header, its
// cycles and its bands; red, or orange for a file of mixed levels or a module's several root files an exception covers;
// on a plan's after side, whether it is so by the plan alone (isNewBreak).
export function readBoxContent(x, pg) {
  var id = x.id, n = pg.N[id], m = pg.mods[id], max = pg.look.size.lines, lines, usage;
  function writeDeclLine(d) { return declLine(d, pg.declKinds); }
  if (n.kind === 'mod') {
    var content = readModuleContent(id, m, pg);
    lines = content.lines; usage = content.usage;
  } else {
    var alone = n.parent == null, all = (pg.decl[id] || []).filter(function (d) { return !alone || d[2]; }), shown = all.slice(0, max).map(writeDeclLine), nd = pg.node(id);
    var cut = alone ? pg.declExCut[id] : pg.declCut[id];
    lines = foldLines(shown, all.length - shown.length + (cut || 0), max); usage = 'used by ' + countInWords(nd.edgesIn, 'none') + ' · depends on ' + countInWords(nd.edgesOut, 'none');
  }
  var sp = spanBands(n.lv, pg.rows, pg.none);
  return {
    id: id, kind: n.kind, pkg: n.kind !== 'file', title: n.label, usage: usage, lines: lines, chips: x.chips, stat: insideLine(x.inside),
    cy: m && m.cy.length ? m.cy : null, top: sp.top, bot: sp.bot, occ: sp.occ, sub: x.sub, bad: x.red, exc: x.orange,
    planned: pg.planned.boxes[id] === true, seam: pg.planned.seams[id] === true, newBreak: isNewBreak(x, pg.planned),
  };
}
// readModuleContent: what module `id`'s box shows, { lines, usage }: its interface and its notes; or, where the page's
// words name it (a module a plan adds, which has no code to count), those words alone. Its dependencies on files the
// drawing leaves out are said last on its usage.
export function readModuleContent(id, m, pg) {
  var has = function (map) { return Object.prototype.hasOwnProperty.call(map, id); };
  var words = has(pg.moduleWords) ? pg.moduleWords[id] : null, notes = words ? [] : listModuleNotes(m);
  if (has(pg.filesLeftOut)) notes.push(filesLeftOutWords(pg.filesLeftOut[id]));
  return {
    lines: words ? words.map(function (t) { return { t: t, cls: '' }; }) : moduleCardLines(m.entry, pg),
    usage: notes.join(' · '),
  };
}
// measureParts: a module box's nested modules, measured, each one part chip in its entry's band, as a module seen from
// outside has its entry's level; one whose entry names no level in the top band its files hold.
export function measureParts(b, pg, measure) {
  var byRow = Object.create(null), any = false, pad = pg.look.size.partPad;
  if (b.kind !== 'mod') return { byRow: byRow, any: any };
  (pg.kids[b.id] || []).forEach(function (k) {
    if (pg.N[k].kind !== 'mod') return;
    any = true;
    var own = pg.mods[k].l, r = spanBands(own >= 0 ? [own] : pg.N[k].lv, pg.rows, pg.none).top;
    (byRow[r] = byRow[r] || []).push({ id: k, t: pg.N[k].label, w: measure(pg.N[k].label, 'part') + 2 * pad });
  });
  return { byRow: byRow, any: any };
}
// packUsageLines: a box's `usage`, the line under its name, as the lines it draws: split at its " · " and packed
// greedily, each line no wider than `room` as `measureWidth` measures it; a part wider than the room alone on its line.
export function packUsageLines(usage, room, measureWidth) {
  var lines = [];
  usage.split(' · ').forEach(function (part) {
    var last = lines.length - 1, joined = last < 0 ? part : lines[last] + ' · ' + part;
    if (last >= 0 && measureWidth(joined) <= room) lines[last] = joined; else lines.push(part);
  });
  return lines;
}
// sizeBox: a box's size from what it shows (readBoxContent), `measure(text, role)` measuring its text: its width, header and
// body, its part chips flowed in each band, where its header's lines (headerY) and its usage's lines (usageLines) go,
// its text, cycle tag and chips, and its class. Its usage wraps within the widest box's text room, and the box
// is as wide as its widest usage line.
export function sizeBox(c, pg, measure) {
  var S = pg.look.size, parts = measureParts(c, pg, measure), b = Object.create(null);
  for (var k in c) b[k] = c[k];
  function measureUsage(t) { return measure(t, 'usage'); }
  var sw = c.stat.reduce(function (s, p) { return s + measure(p.t, 'stat'); }, 0), cw = measure('cycle', 'stat');
  var lineW = Math.max.apply(null, c.lines.map(function (l) { return measure(l.t, 'line') + 24; }).concat([0]));
  var usage = packUsageLines(c.usage, 320 - 24, measureUsage), usageBoxW = Math.max.apply(null, usage.map(function (t) { return measureUsage(t) + 24; }));
  // the seam mark sits 8px after the title
  var titleW = measure(c.title, c.pkg ? 'pkg' : 'title'), seamW = c.seam ? 8 + measure(seamMarkWords(), 'title') : 0;
  b.w = Math.min(320, Math.max(titleW + seamW + 24, usageBoxW, 170, sw + (c.cy ? cw + 26 : 0) + 24, parts.any ? 220 : 0, lineW));
  b.spans = c.bot > c.top; b.x0 = b.spans ? 14 : 12; b.rx = c.pkg ? 8 : 4;
  b.seamMark = c.seam ? { t: seamMarkWords(), x: b.x0 + titleW + 8 } : null;
  // a planned box breaking a rule keeps the rule's border, the planned colour a ring outside it
  b.ringed = c.planned === true && Boolean(c.bad || c.exc);
  b.cls = 'card' + (c.pkg ? ' pkg' : '') + (b.spans ? ' span' : '') + (c.bad ? ' bad' : '') + (c.exc ? ' exc' : '') + (c.planned ? ' planned' : '') + (c.newBreak ? ' new-break' : '');
  b.statRow = c.stat.length > 0 || !!c.cy;
  // the header's lines, each by its y: the name's baseline, the usage's first under it, the rule under its last, the
  // header line's under that
  var hy = { title: 23, usage: 39, rule: 46 + (usage.length - 1) * S.usageH }; hy.stat = hy.rule + 14; b.headerY = hy;
  b.usageLines = usage.map(function (t, i) { return { t: t, y: hy.usage + i * S.usageH }; });
  b.head = b.statRow ? hy.stat + 4 : hy.rule; b.body = b.head + 6 + c.lines.length * S.lineH + 10;
  b.cyc = c.cy ? { x: b.x0 + sw + (sw ? 8 : 0), y: hy.stat - 11, w: cw + 12 } : null;
  b.pf = Object.create(null);
  var partFlow = { gap: S.partGap, pad: S.partPad, measureWidth: function (t) { return measure(t, 'part'); } };
  for (var r in parts.byRow) b.pf[r] = flowChips(parts.byRow[r], b.w - 20, partFlow);
  b.foot = c.chips.length ? 30 : 0;
  b.row = layChipRow(b, pg, measure);
  return measureBoxNeeds(b, S);
}
// measureBoxNeeds: how tall a box is and what it needs of each band it spans: a one-band box its body, its part chips and its
// chips below (h without them, H with); a spanning box its body and chips in its top band, its chips in each band
// below, and its foot in its last.
export function measureBoxNeeds(b, S) {
  var need = Object.create(null);
  function measurePartsHeight(r) { return b.pf[r] && b.pf[r].lines ? b.pf[r].lines * (S.partH + S.partGap) + 6 : 0; }
  b.need = need;
  if (!b.spans) { b.h = b.body + measurePartsHeight(b.top); b.H = b.h + b.foot; need[b.top] = b.H; return b; }
  need[b.top] = b.body + measurePartsHeight(b.top);
  for (var q = b.top + 1; q <= b.bot; q++) need[q] = 10 + measurePartsHeight(q) + (q === b.bot ? b.foot + 8 : 0);
  return b;
}
// layChipRow: what a box reaches outside the view, as one row of chips under it, each labelled and classed by its mark,
// chipGap apart and from the box's edges. The chips past the box's width are counted: their mark (moreText, its tip
// moreTip) where the next would start, room kept for it. A first chip wider than its room is cut to it. The row ends
// at `end`, 0 with no chip.
export function layChipRow(b, pg, measure) {
  var S = pg.look.size, x = S.chipGap, out = [], n = b.chips.length;
  function measureWidth(t) { return measure(t, 'chip'); }
  for (var i = 0; i < n; i++) {
    var ch = b.chips[i], t = (pg.N[ch.t] ? pg.N[ch.t].label : ch.t) + ' ' + ch.n, w = measureWidth(t) + 2 * S.chipPad;
    var room = b.w - S.chipGap - x - (i < n - 1 ? S.chipGap + measureWidth(moreChipText(n - 1 - i)) : 0);
    if (w > room) {
      if (out.length) break;
      t = cutText(t, room - 2 * S.chipPad, measureWidth); w = measureWidth(t) + 2 * S.chipPad;
    }
    out.push({ ch: ch, t: t, x: x, w: w, cls: markClass(ch.mark) });
    x += w + S.chipGap;
  }
  var left = b.chips.slice(out.length), mark = left.length ? moreChipWords(b.title, left) : { t: '', tip: null }, end = out.length ? x - S.chipGap : 0;
  if (left.length) end = x + measureWidth(mark.t);
  return { chips: out, more: left.length, moreX: left.length ? x : 0, moreText: mark.t, moreTip: mark.tip, end: end };
}
// placeBox: a placed box's insides that hang on its place `P` and the bands `L`: its body's height, its strips — solid
// (held) in a band it has files in, dashed in one it only passes through — where its part chips start in each band,
// where its chips go, and a ringed box's planned ring around its body (ring, else null).
export function placeBox(b, P, L) {
  var bodyH = b.spans ? P.h : b.h;
  // the ring's line, 4px wide, runs 4px out from the body's edge, so it meets the edge's own 4px line
  var ring = b.ringed ? { x: -4, y: -4, w: P.w + 8, h: bodyH + 8, rx: b.rx + 4 } : null;
  var strips = [], partY = Object.create(null);
  if (b.spans) {
    for (var r = b.top; r <= b.bot; r++) {
      if (L.top[r] == null) continue;
      var part = clipToBand(P.y, P.y + P.h, measureBand(L, r, 4)), y0 = part[0] - P.y, y1 = part[1] - P.y, held = b.occ.indexOf(r) >= 0;
      strips.push({ cls: 'strip ' + (held ? 'occ' : 'gap'), held: held, y: y0 + 6, h: Math.max(4, y1 - y0 - 12) });
    }
  }
  for (var pr in b.pf) partY[pr] = +pr === b.top ? b.body : L.top[+pr] - P.y + 10;
  return { bodyH: bodyH, strips: strips, partY: partY, footY: b.spans ? P.h - 26 : b.h + 10, ring: ring };
}
// measureBand: band `r`'s top and bottom in the layout `L`, `inset` in from each: [top, bottom].
export function measureBand(L, r, inset) {
  return [L.top[r] + inset, L.top[r] + L.rowH[r] - inset];
}
// clipToBand: the part of the span `lo` to `hi` (a box's, down the drawing) within `band` (measureBand): [from, to], `to`
// under `from` where they do not meet.
export function clipToBand(lo, hi, band) {
  return [Math.max(lo, band[0]), Math.min(hi, band[1])];
}
// placeArrowEnds: an arrow's two ends between two placed boxes, `arrow` naming the boxes (from, to) and the bands it leaves
// and enters (rf, rt): straight down or up where the boxes share columns, else sideways at its two bands. ka and kb name
// the side of the box each end sits on.
export function placeArrowEnds(arrow, L) {
  var A = L.P[arrow.from], B = L.P[arrow.to], rf = arrow.rf, rt = arrow.rt;
  function placeEndY(box, r) {
    if (L.top[r] == null) return box.y + Math.min(box.h, 60) / 2;
    var part = clipToBand(box.y + 22, box.y + box.h - 14, measureBand(L, r, 8));
    return part[1] < part[0] ? box.y + box.h / 2 : (part[0] + part[1]) / 2;
  }
  if (Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) > 20) {
    var down = B.y > A.y;
    return { vert: true, x1: A.x + A.w / 2, x2: B.x + B.w / 2, y1: down ? A.y + A.H : A.y, y2: down ? B.y : B.y + B.H, ka: arrow.from + '\nB' + (down ? 'B' : 'T'), kb: arrow.to + '\nB' + (down ? 'T' : 'B'), span: Math.min(A.w, B.w) * .6 };
  }
  var right = B.x > A.x;
  return { vert: false, x1: right ? A.x + A.w : A.x, x2: right ? B.x : B.x + B.w, y1: placeEndY(A, rf), y2: placeEndY(B, rt), ka: arrow.from + '\n' + (right ? 'R' : 'L') + rf, kb: arrow.to + '\n' + (right ? 'L' : 'R') + rt, span: Math.min(L.rowH[rf] || 60, L.rowH[rt] || 60) * .55 };
}
// drawArrowCurves: arrows between placed boxes drawn as curves from box to box, each one's path; ends sharing one side of
// one box in one band spread apart.
export function drawArrowCurves(arrows, L) {
  var gs = arrows.map(function (p) { return placeArrowEnds(p, L); }), ends = Object.create(null);
  gs.forEach(function (g) { [[g.ka, g, 'a'], [g.kb, g, 'b']].forEach(function (z) { (ends[z[0]] = ends[z[0]] || []).push(z); }); });
  function spread(lst) {
    var span = Math.min(lst[0][1].span, 14 * lst.length);
    lst.forEach(function (z, k) {
      var g = z[1], d = -span / 2 + span * (k + .5) / lst.length;
      if (g.vert) { if (z[2] === 'a') g.x1 += d; else g.x2 += d; } else if (z[2] === 'a') g.y1 += d; else g.y2 += d;
    });
  }
  for (var key in ends) if (ends[key].length > 1) spread(ends[key]);
  return gs.map(function (g) {
    var c = placeCurvePoints(g);
    function formatPoint(p) { return p[0] + ',' + p[1]; }
    return 'M' + formatPoint(c[0]) + ' C' + formatPoint(c[1]) + ' ' + formatPoint(c[2]) + ' ' + formatPoint(c[3]);
  });
}
// drawRelationStraight: a declared relation drawn as a straight line between its two placed boxes, `line` naming
// them (from, to) and their top bands (rf, rt).
export function drawRelationStraight(line, L) {
  var g = placeArrowEnds(line, L);
  return 'M' + g.x1 + ',' + g.y1 + ' L' + g.x2 + ',' + g.y2;
}
// placeCurvePoints: the four points of an arrow's curve, as its path draws them.
export function placeCurvePoints(g) {
  if (g.vert) { var c = Math.max(30, Math.abs(g.y2 - g.y1) * .45) * (g.y2 > g.y1 ? 1 : -1); return [[g.x1, g.y1], [g.x1, g.y1 + c], [g.x2, g.y2 - c], [g.x2, g.y2]]; }
  var cx = Math.max(40, Math.abs(g.x2 - g.x1) * .4) * (g.x2 > g.x1 ? 1 : -1);
  return [[g.x1, g.y1], [g.x1 + cx, g.y1], [g.x2 - cx, g.y2], [g.x2, g.y2]];
}
// chooseRelationMarker: a declared relation's marker — a diamond at the start for an aggregation or a composition, an open
// head at the end otherwise.
export function chooseRelationMarker(r) {
  var id = 'open';
  if (r.k === 'aggregation') id = 'dia'; else if (r.k === 'composition') id = 'diaf';
  return { at: id === 'open' ? 'marker-end' : 'marker-start', url: 'url(#sv-' + id + '-rel)' };
}
// chooseArrowLook: how an arrow draws — its path's classes by its mark and its first kind, its head's marker, and its width,
// growing with its file edges.
export function chooseArrowLook(p, kinds) {
  var k = kinds[Object.keys(p.kinds).map(Number)[0]] || 'dependency', head = 'open', dash = '', cls = markClass(p.mark);
  if (k === 'implements' || k === 'inheritance') head = 'tri';
  if (k === 'type-only') dash = ' type'; else if (k === 'implements') dash = ' impl';
  return { edge: 'edge' + cls + dash, marker: 'url(#sv-' + head + cls.replace(' ', '-') + ')', width: String(Math.min(1.2 + Math.log(p.n) / Math.LN2 * 0.8, 6)) };
}
// markPlannedArrow: arrow `p`'s look (chooseArrowLook, its `kinds`) with its halo's class, by the drawing's planned marks
// (`planned`, readPlannedMarks). An arrow the plan adds, line and head: in the planned colour while it keeps to the
// rules (planned), else in the rule's colour (planned-break), a level's or the entry's, orange excepted, the plan's
// bright red where either is red, its head the planned-break marker. Every arrow is under the focus halo alone.
export function markPlannedArrow(p, kinds, planned) {
  var key = arrowKey(p.from, p.to), entry = planned.entryBreaks[key];
  if (planned.arrows[key] !== true) return Object.assign(chooseArrowLook(p, kinds), { halo: 'edge-halo' });
  var mark = entry !== undefined && !drawsRed(p.mark) ? entry : p.mark, look = chooseArrowLook({ kinds: p.kinds, mark: mark, n: p.n }, kinds);
  var breakHead = drawsRed(mark) ? look.marker.replace('-bad)', '-planned-break)') : look.marker;
  if (mark > MARK.inward) return { edge: look.edge + ' planned-break', marker: breakHead, width: look.width, halo: 'edge-halo' };
  return { edge: look.edge + ' planned', marker: look.marker.replace(')', '-planned)'), width: look.width, halo: 'edge-halo' };
}
