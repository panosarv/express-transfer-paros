// Builds public/hero/terrain.png, the height map behind the 3D island.
// Red + green hold the height in decimetres, blue is 255 on land and 0 at sea.
// Elevation: Terrain Tiles on AWS (Mapzen/Tilezen; EU-DEM and SRTM sources).
// Usage: node scripts/build-terrain.mjs   (downloads about 25 small tiles)
import sharp from 'sharp';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EXTENT } from '../src/hero/extent.js';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const map = JSON.parse(fs.readFileSync(at('src/data/map.json'), 'utf8'));
// Same box and projection as scripts/build-map.mjs, so roads and terrain line up.
const BOX = { n: 37.172, s: 36.955, w: 25.03, e: 25.305 };
const lngAt = (x) => BOX.w + (x / map.width) * (BOX.e - BOX.w), latAt = (y) => BOX.n - (y / map.height) * (BOX.n - BOX.s);
const spanX = EXTENT.x1 - EXTENT.x0, spanY = EXTENT.y1 - EXTENT.y0;
const W = 512, H = Math.round((W * spanY) / spanX);
const Z = 12, N = 2 ** Z;
const tx = (lng) => ((lng + 180) / 360) * N;
const ty = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;

const tiles = new Map();
const jobs = [];
for (let x = Math.floor(tx(lngAt(EXTENT.x0))); x <= Math.floor(tx(lngAt(EXTENT.x1))); x++) {
  for (let y = Math.floor(ty(latAt(EXTENT.y0))); y <= Math.floor(ty(latAt(EXTENT.y1))); y++) {
    jobs.push(fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`, { signal: AbortSignal.timeout(20000) })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Tile ${x}/${y}: ${r.status}`);
        tiles.set(`${x}/${y}`, await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer());
      }));
  }
}
await Promise.all(jobs);

function height(px, py) {
  const t = tiles.get(`${px >> 8}/${py >> 8}`);
  if (!t) return 0;
  const i = ((py & 255) * 256 + (px & 255)) * 3;
  return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768;
}
const smooth = (lng, lat) => {
  const x = tx(lng) * 256 - 0.5, y = ty(lat) * 256 - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  return (height(x0, y0) * (1 - fx) + height(x0 + 1, y0) * fx) * (1 - fy) + (height(x0, y0 + 1) * (1 - fx) + height(x0 + 1, y0 + 1) * fx) * fy;
};

const land = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${EXTENT.x0} ${EXTENT.y0} ${spanX} ${spanY}"><rect x="${EXTENT.x0}" y="${EXTENT.y0}" width="100%" height="100%" fill="#000"/><path fill="#fff" d="${map.coast.paros}"/><path fill="#fff" d="${map.coast.antiparos}"/></svg>`))
  .removeAlpha().extractChannel(0).raw().toBuffer();

const out = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const lng = lngAt(EXTENT.x0 + ((x + 0.5) / W) * spanX), lat = latAt(EXTENT.y0 + ((y + 0.5) / H) * spanY);
  const i = y * W + x, on = land[i];
  const h = Math.round(Math.max(0, smooth(lng, lat)) * 10) * (on > 127 ? 1 : 0);
  out[i * 3] = h >> 8; out[i * 3 + 1] = h & 255; out[i * 3 + 2] = on;
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 9, palette: false }).toFile(at('public/hero/terrain.png'));
console.log(W, H, fs.statSync(at('public/hero/terrain.png')).size, 'bytes');
