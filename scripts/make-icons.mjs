// Generates the convert2md logo as PNGs (16/48/128/512) with no external
// deps. Renders a 512px master, then area-averages down for crisp edges.
// Design: indigo gradient rounded badge + white "extract to file" arrow.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const MASTER = 512;
const A = [99, 102, 241]; // #6366F1 (gradient top)
const B = [67, 56, 202]; // #4338CA (gradient bottom)
const WHITE = [255, 255, 255];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// --- master raster (RGBA, premultiplied-free, straight alpha) ---
const buf = new Uint8ClampedArray(MASTER * MASTER * 4); // all 0 = transparent

function setPx(x, y, [r, g, b], alpha) {
  const i = (y * MASTER + x) * 4;
  const ba = buf[i + 3] / 255;
  const oa = alpha + ba * (1 - alpha);
  if (oa <= 0) return;
  buf[i] = (r * alpha + buf[i] * ba * (1 - alpha)) / oa;
  buf[i + 1] = (g * alpha + buf[i + 1] * ba * (1 - alpha)) / oa;
  buf[i + 2] = (b * alpha + buf[i + 2] * ba * (1 - alpha)) / oa;
  buf[i + 3] = oa * 255;
}

const S = (v) => v * MASTER;

function insideRR(px, py, x, y, w, h, r) {
  if (px < x || px > x + w || py < y || py > y + h) return false;
  const inX = px >= x + r && px <= x + w - r;
  const inY = py >= y + r && py <= y + h - r;
  if (inX || inY) return true;
  const cx = px < x + r ? x + r : x + w - r;
  const cy = py < y + r ? y + r : y + h - r;
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

function triArea(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
}
function inTri(px, py, t) {
  const d1 = triArea(px, py, t[0], t[1], t[2], t[3]);
  const d2 = triArea(px, py, t[2], t[3], t[4], t[5]);
  const d3 = triArea(px, py, t[4], t[5], t[0], t[1]);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

// Badge
const bx = S(0.06),
  by = S(0.06),
  bw = S(0.88),
  bh = S(0.88),
  br = S(0.22);
// Arrow shaft + head + slot (in 0..1, scaled)
const shaft = [S(0.43), S(0.24), S(0.14), S(0.34), S(0.04)]; // x,y,w,h,r
const head = [
  S(0.3),
  S(0.5),
  S(0.7),
  S(0.5),
  S(0.5),
  S(0.82),
];
const slot = [S(0.26), S(0.82), S(0.48), S(0.09), S(0.045)];

for (let y = 0; y < MASTER; y++) {
  for (let x = 0; x < MASTER; x++) {
    const px = x + 0.5;
    const py = y + 0.5;
    if (insideRR(px, py, bx, by, bw, bh, br)) {
      const t = (py - by) / bh;
      setPx(x, y, [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)], 1);
    }
    const onArrow =
      insideRR(px, py, shaft[0], shaft[1], shaft[2], shaft[3], shaft[4]) ||
      inTri(px, py, head) ||
      insideRR(px, py, slot[0], slot[1], slot[2], slot[3], slot[4]);
    if (onArrow) setPx(x, y, WHITE, 1);
  }
}

// --- downsample (area average) ---
function downsample(size) {
  const out = new Uint8ClampedArray(size * size * 4);
  const scale = MASTER / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0,
        n = 0;
      const x0 = Math.floor(x * scale),
        x1 = Math.floor((x + 1) * scale);
      const y0 = Math.floor(y * scale),
        y1 = Math.floor((y + 1) * scale);
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const i = (sy * MASTER + sx) * 4;
          const al = buf[i + 3] / 255;
          r += buf[i] * al;
          g += buf[i + 1] * al;
          b += buf[i + 2] * al;
          a += al;
          n++;
        }
      }
      const o = (y * size + x) * 4;
      if (a > 0) {
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
      }
      out[o + 3] = (a / n) * 255;
    }
  }
  return out;
}

// --- minimal PNG encoder ---
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return (b) => {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

function chunk(type, data) {
  const tb = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(CRC(Buffer.concat([tb, data])), 0);
  return Buffer.concat([len, tb, data, crc]);
}

function encodePNG(rgba, size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < size * 4; x++) {
      raw[y * (size * 4 + 1) + 1 + x] = rgba[y * size * 4 + x];
    }
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("icons", { recursive: true });
for (const size of [16, 48, 128, 512]) {
  const data = size === MASTER ? buf : downsample(size);
  writeFileSync(`icons/icon-${size}.png`, encodePNG(data, size));
  console.log(`wrote icons/icon-${size}.png`);
}
