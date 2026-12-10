// @level presentation
// Roadkeeper — two still drawings joined as one picture, the plan page's before and after: each its own frame's, driven
// by the handle its client leaves (../../lib/tab-dom.mjs, makeStillHandle). Once the page and its frames have loaded, the one
// setting the places is laid out first, its bands as tall as the other's need, and the other drawn at its places; both
// share one size and one view, fitted to their stages. One set of −, + and Fit above them, and a drag or a zoom on
// either, moves both alike. Both are drawn again once their fonts are ready, and fitted again when the window resizes.
//
// The page embeds each function here by its own source, with the client's pressZoomButton (../../lib/tab-dom.mjs), and
// calls joinStillDrawings once (../still-joint.mjs); it imports nothing.

// joinStillDrawings: the frames by their ids, `ids` ({ leading, matching }: the frame setting the places, the frame
// drawn at them), joined once the page has loaded.
export function joinStillDrawings(ids) {
  addEventListener('load', function () {
    var sides = { leading: findStillDrawing(ids.leading), matching: findStillDrawing(ids.matching) };
    // a frame whose drawing did not start keeps its not-started line, which says so
    if (!sides.leading || !sides.matching) return;
    sides.leading.follow(function (T) { sides.matching.show(T); });
    sides.matching.follow(function (T) { sides.leading.show(T); });
    listenJointBar(sides);
    drawSidesTogether(sides);
    addEventListener('resize', function () { fitSidesTogether(sides); });
    var fonts = [sides.leading.fontsReady(), sides.matching.fontsReady()].filter(Boolean);
    if (fonts.length) Promise.all(fonts).then(function () { drawSidesTogether(sides); });
  });
}
// findStillDrawing: the still drawing's handle in the frame with id `id`, or null.
export function findStillDrawing(id) {
  var frame = document.getElementById(id);
  return frame && frame.contentWindow ? frame.contentWindow.stillDrawing || null : null;
}
// drawSidesTogether: the side setting the places drawn, its bands at least the other's heights, then the other at its
// places; each made as large as the other, then both fitted at one view.
export function drawSidesTogether(sides) {
  var leadingPlaces = sides.leading.draw({ minRows: sides.matching.rowHeights() }), matchingPlaces = sides.matching.draw({ places: leadingPlaces });
  sides.leading.share(matchingPlaces); sides.matching.share(leadingPlaces);
  fitSidesTogether(sides);
}
// fitSidesTogether: both sides shown at the view fitting the side setting the places, which is as large as the other.
export function fitSidesTogether(sides) {
  var T = sides.leading.fit();
  sides.leading.show(T); sides.matching.show(T);
}
// listenJointBar: the page's −, + and Fit (sv-joint) driving both sides: a zoom moves the side setting the places, which
// moves the other (follow).
export function listenJointBar(sides) {
  document.getElementById('sv-joint').addEventListener('click', function (ev) {
    var button = ev.target.closest('[data-z]');
    if (button) pressZoomButton(button.getAttribute('data-z'), { zoom: function (f) { sides.leading.zoom(f); }, fit: function () { fitSidesTogether(sides); } });
  });
}
