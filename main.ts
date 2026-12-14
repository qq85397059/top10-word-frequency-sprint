import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Fastest top-10 word frequency: one byte scan, direct counters for
// 1-2 letter words, open-addressing hash table over raw bytes for the
// rest (no per-word string allocation), then a 10-slot selection.
const files = readdirSync('/input');
let name = '';
for (const f of files) if (f.endsWith('.in')) { name = f; break; }
const buf = readFileSync('/input/' + name);
const n = buf.length;

const c1 = new Int32Array(26), s1 = new Int32Array(26).fill(-1);
const c2 = new Int32Array(676), s2 = new Int32Array(676).fill(-1);

let cap = 1024;
while (cap < n / 8 && cap < 1048576) cap <<= 1;
let mask = cap - 1;
let starts = new Int32Array(cap).fill(-1);
let lens = new Int32Array(cap);
let counts = new Int32Array(cap);
let hashes = new Int32Array(cap);
let used = 0;

function grow() {
  const os = starts, ol = lens, oc = counts, oh = hashes;
  cap <<= 1; mask = cap - 1;
  starts = new Int32Array(cap).fill(-1);
  lens = new Int32Array(cap); counts = new Int32Array(cap); hashes = new Int32Array(cap);
  for (let i = 0; i < os.length; i++) {
    if (os[i] < 0) continue;
    let j = oh[i] & mask;
    while (starts[j] >= 0) j = (j + 1) & mask;
    starts[j] = os[i]; lens[j] = ol[i]; counts[j] = oc[i]; hashes[j] = oh[i];
  }
}

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  const start = i;
  let h = 2166136261 | 0;
  while (i < n) {
    c = buf[i];
    if (c < 97 || c > 122) break;
    h = Math.imul(h ^ c, 16777619);
    i++;
  }
  const len = i - start;
  if (len === 1) {
    const k = buf[start] - 97;
    if (c1[k] === 0) s1[k] = start;
    c1[k]++;
    continue;
  }
  if (len === 2) {
    const k = (buf[start] - 97) * 26 + buf[start + 1] - 97;
    if (c2[k] === 0) s2[k] = start;
    c2[k]++;
    continue;
  }
  h ^= len;
  let j = h & mask;
  for (;;) {
    const s = starts[j];
    if (s < 0) {
      starts[j] = start; lens[j] = len; counts[j] = 1; hashes[j] = h;
      if (++used * 10 > cap * 7) grow();
      break;
    }
    if (hashes[j] === h && lens[j] === len) {
      let k = 0;
      while (k < len && buf[s + k] === buf[start + k]) k++;
      if (k === len) { counts[j]++; break; }
    }
    j = (j + 1) & mask;
  }
}

// Top-10 selection: count desc, then lexicographic asc (bytes).
const tCnt = new Int32Array(10), tStart = new Int32Array(10), tLen = new Int32Array(10);
let tN = 0;
function lexLess(aS, aL, bS, bL) {
  const m = aL < bL ? aL : bL;
  for (let k = 0; k < m; k++) {
    const d = buf[aS + k] - buf[bS + k];
    if (d !== 0) return d < 0;
  }
  return aL < bL;
}
function consider(cnt, s, len) {
  if (tN === 10) {
    if (cnt < tCnt[9]) return;
    if (cnt === tCnt[9] && !lexLess(s, len, tStart[9], tLen[9])) return;
  }
  let p = tN < 10 ? tN : 9;
  while (p > 0) {
    if (tCnt[p - 1] > cnt) break;
    if (tCnt[p - 1] === cnt && lexLess(tStart[p - 1], tLen[p - 1], s, len)) break;
    p--;
  }
  const hi = tN < 10 ? tN : 9;
  for (let q = hi; q > p; q--) { tCnt[q] = tCnt[q - 1]; tStart[q] = tStart[q - 1]; tLen[q] = tLen[q - 1]; }
  tCnt[p] = cnt; tStart[p] = s; tLen[p] = len;
  if (tN < 10) tN++;
}
for (let k = 0; k < 26; k++) if (c1[k]) consider(c1[k], s1[k], 1);
for (let k = 0; k < 676; k++) if (c2[k]) consider(c2[k], s2[k], 2);
for (let j = 0; j < cap; j++) if (starts[j] >= 0) consider(counts[j], starts[j], lens[j]);

let out = '';
for (let k = 0; k < tN; k++) out += buf.toString('latin1', tStart[k], tStart[k] + tLen[k]) + ' ' + tCnt[k] + '\n';
writeFileSync('/output/' + name.slice(0, -3) + '.out', out);
