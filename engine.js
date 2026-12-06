(function (root) {
  var TOL = 11;
  function arc(cx, cy, rx, ry, a0, a1, n) {
    n = n || 28; var p = [];
    for (var i = 0; i <= n; i++) {
      var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return p;
  }
  var oShape = arc(50, 50, 28, 38, -90, -450, 36);
  var GLYPHS = {
    A: [[[50,12],[20,88]], [[50,12],[80,88]], [[32,60],[68,60]]],
    C: [arc(52, 50, 28, 38, -40, -320, 30)],
    E: [[[30,15],[30,85]], [[30,15],[75,15]], [[30,50],[68,50]], [[30,85],[75,85]]],
    H: [[[28,15],[28,85]], [[72,15],[72,85]], [[28,50],[72,50]]],
    I: [[[35,15],[65,15]], [[50,15],[50,85]], [[35,85],[65,85]]],
    L: [[[30,15],[30,85]], [[30,85],[72,85]]],
    O: [oShape],
    T: [[[22,15],[78,15]], [[50,15],[50,85]]],
    '0': [oShape],
    '1': [[[35,30],[52,15],[52,85]]],
    '2': [arc(50, 33, 24, 20, -180, 40, 20).concat([[20,85],[80,85]])],
    '4': [[[62,15],[20,60],[80,60]], [[62,15],[62,85]]],
    '7': [[[22,18],[78,18],[40,85]]]
  };
  function dist(a, b) { var dx = a[0]-b[0], dy = a[1]-b[1]; return Math.sqrt(dx*dx + dy*dy); }
  function segDist(p, a, b) {
    var dx = b[0]-a[0], dy = b[1]-a[1], l2 = dx*dx + dy*dy;
    if (l2 === 0) return dist(p, a);
    var t = ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return dist(p, [a[0]+t*dx, a[1]+t*dy]);
  }
  function polyDist(p, poly) {
    if (poly.length === 1) return dist(p, poly[0]);
    var m = Infinity;
    for (var i = 1; i < poly.length; i++) m = Math.min(m, segDist(p, poly[i-1], poly[i]));
    return m;
  }
  function minDistToAny(p, polys) {
    var m = Infinity;
    for (var i = 0; i < polys.length; i++) m = Math.min(m, polyDist(p, polys[i]));
    return m;
  }
  function resample(poly, n) {
    var len = 0, i;
    for (i = 1; i < poly.length; i++) len += dist(poly[i-1], poly[i]);
    if (len === 0) { var o = []; for (i = 0; i < n; i++) o.push(poly[0].slice(0,2)); return o; }
    var out = [], step = len / (n - 1), acc = 0, seg = 1, start = poly[0];
    out.push([start[0], start[1]]);
    var prev = [start[0], start[1]];
    for (var k = 1; k < n; k++) {
      var target = step * k;
      while (seg < poly.length) {
        var sl = dist(poly[seg-1], poly[seg]);
        if (acc + sl >= target - 1e-9) {
          var t = sl === 0 ? 0 : (target - acc) / sl;
          prev = [poly[seg-1][0] + (poly[seg][0]-poly[seg-1][0])*t, poly[seg-1][1] + (poly[seg][1]-poly[seg-1][1])*t];
          break;
        }
        acc += sl; seg++;
      }
      if (seg >= poly.length) prev = [poly[poly.length-1][0], poly[poly.length-1][1]];
      out.push(prev);
    }
    return out;
  }
  function signedArea(p) {
    var a = 0;
    for (var i = 0; i < p.length; i++) { var q = p[(i+1) % p.length]; a += p[i][0]*q[1] - q[0]*p[i][1]; }
    return a / 2;
  }
  function isClosed(s) { return dist(s[0], s[s.length-1]) < 10; }
  function coverage(tpts, polys) {
    if (!polys.length) return 0;
    var hit = 0;
    for (var i = 0; i < tpts.length; i++) if (minDistToAny(tpts[i], polys) <= TOL) hit++;
    return hit / tpts.length;
  }
  function score(glyphKey, childStrokes) {
    var tmpl = GLYPHS[glyphKey];
    if (!tmpl) throw new Error('Unknown glyph ' + glyphKey);
    var strokes = (childStrokes || []).filter(function (s) { return s.length > 1; });
    if (!strokes.length) return { score: 0, stars: 0, coverage: 0, accuracy: 0, direction: 0, order: 0, feedback: ['Try tracing the shape with your pencil.'] };
    var tpts = tmpl.map(function (s) { return resample(s, 40); });
    var allTp = [].concat.apply([], tpts);
    var cov = coverage(allTp, strokes);
    var cpts = [].concat.apply([], strokes.map(function (s) { return resample(s, 40); }));
    var ok = 0;
    for (var i = 0; i < cpts.length; i++) if (minDistToAny(cpts[i], tmpl) <= TOL) ok++;
    var acc = ok / cpts.length;
    var used = {}, dirOk = 0, lastIdx = -1, ordered = true, matched = 0;
    for (var t = 0; t < tmpl.length; t++) {
      var best = -1, bestCov = 0.3;
      for (var c = 0; c < strokes.length; c++) {
        if (used[c]) continue;
        var cv = coverage(tpts[t], [strokes[c]]);
        if (cv > bestCov) { bestCov = cv; best = c; }
      }
      if (best < 0) continue;
      used[best] = true; matched++;
      if (best < lastIdx) ordered = false;
      lastIdx = Math.max(lastIdx, best);
      var cs = strokes[best], ts = tmpl[t], good;
      if (isClosed(ts)) good = signedArea(resample(cs, 24)) * signedArea(resample(ts, 24)) > 0;
      else good = dist(cs[0], ts[0]) < dist(cs[0], ts[ts.length-1]);
      if (good) dirOk++;
    }
    var direction = matched ? dirOk / matched : 0;
    var order = ordered ? 1 : 0;
    function plen(ss) { var l = 0; ss.forEach(function (q) { for (var j = 1; j < q.length; j++) l += dist(q[j-1], q[j]); }); return l; }
    var ratio = plen(strokes) / plen(tmpl);
    var lenFactor = ratio > 1.5 ? Math.max(0.3, 1.5 / ratio) : 1;
    var extra = Math.max(0, strokes.length - tmpl.length);
    var complete = matched / tmpl.length;
    var total = 0.30*cov + 0.25*acc + 0.10*direction + 0.10*order + 0.25*complete - 0.03*extra;
    total = Math.max(0, Math.min(1, total * lenFactor));
    var stars = total >= 0.8 ? 3 : total >= 0.6 ? 2 : total >= 0.4 ? 1 : 0;
    var fb = [];
    if (cov < 0.8) fb.push('Trace all the way along the dotted shape.');
    if (acc < 0.8) fb.push('Stay close to the dotted line.');
    if (direction < 1) fb.push('Start at the green dot and follow the arrow direction.');
    if (lenFactor < 1) fb.push('Draw slowly and only once over each line.');
    if (!order) fb.push('Follow the numbered order of the strokes.');
    if (!fb.length) fb.push('Great writing!');
    return { score: total, stars: stars, coverage: cov, accuracy: acc, direction: direction, order: order, feedback: fb };
  }
  var api = { GLYPHS: GLYPHS, TOL: TOL, score: score, resample: resample };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UKGEngine = api;
})(typeof window !== 'undefined' ? window : this);
