const E = require('../engine.js');
const assert = require('assert');
let n = 0;
function rnd(seed){ let s=seed; return ()=> (s = (s*16807)%2147483647)/2147483647; }
function jitter(strokes, amp, r){ return strokes.map(s=>E.resample(s,18).map(p=>[p[0]+(r()-0.5)*2*amp, p[1]+(r()-0.5)*2*amp])); }
for (const k of Object.keys(E.GLYPHS)) {
  const perfect = E.GLYPHS[k].map(s=>E.resample(s,60));
  const r = E.score(k, perfect);
  assert(r.stars === 3 && r.score > 0.95, k+' perfect '+JSON.stringify(r));
  assert(E.score(k, jitter(E.GLYPHS[k], 4, rnd(7))).stars === 3, k+' jitter');
  assert(E.score(k, []).stars === 0, k+' empty');
  assert(E.score(k, [[[5,95],[95,5],[5,5],[95,95]]]).stars < 3, k+' scribble');
  n += 4;
}
assert(E.score('L', E.GLYPHS['L'].map(s=>E.resample(s,60).reverse())).direction === 0); n++;
assert(E.score('T', [E.resample(E.GLYPHS['T'][0],60)]).stars < 3); n++;
assert(E.score('H', E.GLYPHS['H'].map(s=>E.resample(s,60).map(p=>[p[0]+25,p[1]+25]))).stars < 3); n++;
console.log('engine tests passed:', n);
