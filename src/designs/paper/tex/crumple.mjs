// Crumpled-sheet texture for the Paper design: writes crease-light.avif and crease-dark.avif next to this file.
// node src/designs/paper/tex/crumple.mjs [dbg]   (sharp comes with Next.js: it is not a direct dependency)
// The tile wraps at its edges (each crease is drawn again a tile away), so it repeats down a long page with no seam.
// Height field = soft tents along crease segments (facets meet at a soft ridge or valley) + a few long folds.
// Shading = slope towards a light at the upper left. Written as an RGBA overlay: brown shade or pale light.
import fs from "node:fs";
import sharp from "sharp";
const W = 1200,
  H = 1200;
let seed = Number(process.env.SEED || 7);
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const h = new Float32Array(W * H);

function crease(x0, y0, ang, len, amp, soft, reach) {
  const dx = Math.cos(ang),
    dy = Math.sin(ang),
    nx = -dy,
    ny = dx,
    s2 = soft * soft;
  const ext = len / 2 + reach * 2; // less than a tile, so the copies one tile away are all that wrap in
  for (const ox of [-W, 0, W])
    for (const oy of [-H, 0, H]) {
      const cx = x0 + ox,
        cy = y0 + oy;
      for (let y = Math.max(0, Math.floor(cy - ext)); y <= Math.min(H - 1, cy + ext); y++)
        for (let x = Math.max(0, Math.floor(cx - ext)); x <= Math.min(W - 1, cx + ext); x++) {
          const px = x - cx,
            py = y - cy;
          const t = (px * dx + py * dy) / len;
          if (Math.abs(t) > 0.5) continue;
          const d = px * nx + py * ny;
          if (Math.abs(d) > reach * 2) continue;
          const env = (0.5 + 0.5 * Math.cos(t * 2 * Math.PI)) * Math.exp(-((d / reach) ** 2));
          h[y * W + x] -= amp * env * Math.sqrt(d * d + s2);
        }
    }
}
const A = Number(process.env.AMP || 1);
// Long folds: the sheet was folded and opened.
for (let i = 0; i < 3; i++)
  crease(rnd() * W, rnd() * H, rnd() * Math.PI, 1000, (rnd() < 0.5 ? 1 : -1) * 0.12 * A, 3, 300);
// Crumples: shorter creases in all directions, each with its own facets.
for (let i = 0; i < 60; i++) {
  const len = 180 + rnd() * 700;
  crease(
    rnd() * W,
    rnd() * H,
    rnd() * Math.PI,
    len,
    (rnd() < 0.5 ? 1 : -1) * (0.04 + rnd() * 0.1) * A,
    1.5 + rnd() * 4,
    len * (0.15 + rnd() * 0.2),
  );
}

const s = new Float32Array(W * H);
const lx = -0.6,
  ly = -0.8;
const at = (x, y) => h[((y + H) % H) * W + ((x + W) % W)];
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const gx = (at(x + 1, y) - at(x - 1, y)) / 2,
      gy = (at(x, y + 1) - at(x, y - 1)) / 2;
    s[y * W + x] = -(gx * lx + gy * ly);
  }
const sample = [];
for (let i = 0; i < s.length; i += 97) sample.push(Math.abs(s[i]));
sample.sort((a, b) => a - b);
const k = 1 / sample[Math.floor(sample.length * 0.995)];

(async () => {
  if (process.argv[2] === "dbg") {
    const b = Buffer.alloc(W * H);
    for (let i = 0; i < W * H; i++) b[i] = Math.max(0, Math.min(255, 128 + s[i] * k * 110));
    await sharp(b, { raw: { width: W, height: H, channels: 1 } })
      .resize(1000)
      .png()
      .toFile(`${import.meta.dirname}/dbg-s.png`);
    return;
  }
  const paint = (shade, shadeA, light, lightA) => {
    const d = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const v = Math.max(-1, Math.min(1, s[i] * k));
      const c = v < 0 ? shade : light,
        a = v < 0 ? -v * shadeA : v * lightA;
      d.set(c, i * 4);
      d[i * 4 + 3] = Math.round(a * 255);
    }
    return sharp(d, { raw: { width: W, height: H, channels: 4 } });
  };
  const q = Number(process.env.Q || 40);
  const L = Number(process.env.L || 1);
  for (const [name, img] of [
    ["light", paint([92, 64, 28], 0.075 * L, [255, 253, 244], 0.1 * L)],
    ["dark", paint([2, 6, 16], 0.15 * L, [200, 214, 240], 0.05 * L)],
  ]) {
    const b = await img.avif({ quality: q, effort: 7 }).toBuffer();
    fs.writeFileSync(`${import.meta.dirname}/crease-${name}.avif`, b);
    console.log(name, b.length);
  }
})();
