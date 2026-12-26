const fs = require("fs");
const idir = process.env.MAKEFUN_INPUT_DIR || "/input";
const odir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = fs.readdirSync(idir)[0];
const buf = fs.readFileSync(idir + "/" + name);
const a = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
const n = a.length;
let w = 0;

// A blank is space (32) or tab (9) only; LF (10) is never a blank and the
// line structure is preserved exactly. Every other byte is content.
// state: 0 line start, 1 content on line, 2 blank run after content.
// A blank run between two content runs becomes one space; leading and
// trailing runs are dropped, so a blanks-only line stays empty.
//
// Two loops, chosen by sampling the first 8 KiB of large inputs:
// - run loop wins when runs are long, and when no blank run in the sample
//   would be squeezed (single blanks between words, none leading or
//   trailing): then w === r at each content run and it only scans.
// - per-byte loop wins on short words with frequent squeezing, where
//   per-token run setup costs more than it saves.
let useRun = false;
if (n >= 65536) {
  const m = 8192;
  let runs = 0;
  let bad = 0; // blank runs that would be squeezed or trimmed
  let prev = -1;
  let blen = 0;
  let bstart = false;
  for (let i = 0; i < m; i++) {
    const b = a[i];
    const c = b === 32 || b === 9 ? 1 : b === 10 ? 2 : 0;
    if (c !== prev) {
      runs++;
      if (prev === 1 && (blen > 1 || bstart || c === 2)) bad++;
      if (c === 1) {
        blen = 0;
        bstart = prev === -1 || prev === 2;
      }
      prev = c;
    }
    if (c === 1) blen++;
  }
  const avgRun = m / runs;
  useRun = avgRun >= 4 || (bad === 0 && avgRun >= 1.8);
}

if (useRun) {
  let r = 0;
  let state = 0;
  while (r < n) {
    const b = a[r];
    if (b > 32) {
      // Content run: letters, digits and UTF-8 bytes are all > 32, so
      // the inner loop needs one compare per byte.
      if (state === 2) a[w++] = 32;
      if (w === r) {
        do r++;
        while (r < n && a[r] > 32);
        w = r;
      } else {
        do a[w++] = a[r++];
        while (r < n && a[r] > 32);
      }
      state = 1;
    } else if (b === 32 || b === 9) {
      if (state === 1) state = 2;
      do r++;
      while (r < n && (a[r] === 32 || a[r] === 9));
    } else if (b === 10) {
      a[w++] = 10;
      r++;
      state = 0;
    } else {
      // Rare content byte <= 32 (VT, FF, other controls): ordinary text.
      if (state === 2) a[w++] = 32;
      a[w++] = b;
      r++;
      state = 1;
    }
  }
} else {
  let state = 0;
  for (let r = 0; r < n; r++) {
    const b = a[r];
    if (b === 32 || b === 9) {
      if (state === 1) state = 2;
    } else if (b === 10) {
      a[w++] = 10;
      state = 0;
    } else {
      if (state === 2) a[w++] = 32;
      a[w++] = b;
      state = 1;
    }
  }
}
fs.writeFileSync(odir + "/" + name.slice(0, -3) + ".out", buf.subarray(0, w));
