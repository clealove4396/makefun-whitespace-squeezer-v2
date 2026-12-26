const fs = require("fs");
const idir = process.env.MAKEFUN_INPUT_DIR || "/input";
const odir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = fs.readdirSync(idir).find((n) => n.endsWith(".in"));
const buf = fs.readFileSync(idir + "/" + name);
const a = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
const n = a.length;
let w = 0;
let state = 0; // 0 line start, 1 content, 2 blank run after content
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
fs.writeFileSync(odir + "/" + name.slice(0, -3) + ".out", buf.subarray(0, w));
