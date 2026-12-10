// @level presentation
// Roadkeeper — the Architecture drawing's places from outside, a part of its one embedded entry (tabDrawing,
// tab-drawing.mjs): a drawing beside another, the plan page's before beside its after, takes the other's places and
// bands, so each box both hold in the same bands sits at one place on both. Pure.
//
// The page embeds each function here by its own source (architecture-tab.mjs).

// readPlaces: what the laid-out drawing `L` (layOutBoxes, routed) hands the drawing beside it: each box's place by its
// id, its x, its depth below its top band's top (dy) and its bands (top, bot); its bands' heights (rowH); its size.
export function readPlaces(L) {
  var boxes = Object.create(null);
  for (var id in L.P) { var P = L.P[id]; boxes[id] = { x: P.x, dy: P.y - L.top[P.b.top], top: P.b.top, bot: P.b.bot }; }
  return { boxes: boxes, rowH: L.rowH.slice(), width: L.width, height: L.height };
}
// placeLayoutOptions: the layout's spacing `options` (chooseLayoutOptions) as the drawing beside asks (`alignment`):
// none, as they are; { minRows }, each band at least as tall as minRows gives it; { places }, the places of the drawing
// beside (readPlaces), its bands' heights the least too.
export function placeLayoutOptions(options, alignment) {
  if (!alignment) return options;
  var aligned = Object.assign(Object.create(null), options);
  aligned.minRows = alignment.places ? alignment.places.rowH : alignment.minRows;
  if (alignment.places) aligned.places = alignment.places;
  return aligned;
}
// placeFromOutside: the places `P` (layOutBoxes') moved to the drawing beside's, o.places, in the bands `bands`: a box
// it places in the same bands at its x and its depth in its top band; any other, a module moved to another band, at
// its top band's top, at its x beside where that is free, else right of the boxes sharing its bands (findFreeX).
export function placeFromOutside(P, bands, o) {
  var out = Object.create(null), later = [];
  for (var id in P) {
    var beside = o.places.boxes[id], b = P[id].b, sameBands = beside && beside.top === b.top && beside.bot === b.bot;
    if (sameBands) out[id] = movePlace(P[id], beside.x, bands.top[b.top] + beside.dy); else later.push(id);
  }
  later.forEach(function (id) {
    var beside = o.places.boxes[id], p = P[id];
    out[id] = movePlace(p, findFreeX(p, { x: beside ? beside.x : o.left, gap: o.gx }, out), bands.top[p.b.top] + o.pad);
  });
  return out;
}
// movePlace: place `p` moved to `x`, `y`; a spanning box's bottom kept at its bottom band's.
export function movePlace(p, x, y) {
  var spans = p.b.bot > p.b.top, h = spans ? p.y + p.h - y : p.h;
  return { x: x, y: y, w: p.w, h: h, H: spans ? h : p.H, b: p.b };
}
// findFreeX: where place `p` goes across among the places `out`, `want` ({ x, gap }): at x where no place sharing a band
// with it comes within gap of it, else gap right of the rightmost of those.
export function findFreeX(p, want, out) {
  var x = want.x, gap = want.gap, right = -Infinity, clash = false;
  for (var id in out) {
    var other = out[id], sharesBand = other.b.bot >= p.b.top && other.b.top <= p.b.bot;
    if (!sharesBand) continue;
    right = Math.max(right, other.x + other.w + gap);
    if (x < other.x + other.w + gap && other.x < x + p.w + gap) clash = true;
  }
  return clash ? right : x;
}
// measurePlacesRight: the right edge of the rightmost of the places `P`.
export function measurePlacesRight(P) {
  var right = 0;
  for (var id in P) right = Math.max(right, P[id].x + P[id].w);
  return right;
}
