// Everything about the island that takes real computing. Runs in a worker.
import map from '../data/map.json';
import { EXTENT } from './extent.js';
import { clamp } from './timeline.js';

export const UNIT = 0.01;                       // world units per map unit
const KM = 24400 / map.width;                   // metres per map unit
const RELIEF = (UNIT / KM) * 2.3;               // metres to world units, heights stretched 2.3 times
export const WIDE = (EXTENT.x1 - EXTENT.x0) * UNIT, DEEP = (EXTENT.y1 - EXTENT.y0) * UNIT;

const newCanvas = (w, h) => (typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));

/** Box blur, repeating the edge pixels beyond the border. */
function blur(src, w, h, r) {
  const run = (from, count, lines, step, line) => {
    const out = new Float32Array(from.length), n = 2 * r + 1;
    for (let l = 0; l < lines; l++) {
      const at = (i) => from[l * line + clamp(i, 0, count - 1) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < count; i++) { out[l * line + i * step] = sum / n; sum += at(i + r + 1) - at(i - r); }
    }
    return out;
  };
  return run(run(src, w, h, 1, w), h, w, w, 1);
}

/** Ground height in world units at u, v (0 to 1 across the terrain). */
export function heightAt({ coast, hills, w, h }, u, v) {
  const x = clamp(u * w - 0.5, 0, w - 1.001), y = clamp(v * h - 0.5, 0, h - 1.001), x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i = y0 * w + x0;
  const at = (f) => (f[i] * (1 - fx) + f[i + 1] * fx) * (1 - fy) + (f[i + w] * (1 - fx) + f[i + w + 1] * fx) * fy;
  const on = clamp((at(coast) - 0.25) * 2);
  return -0.14 + on * 0.2 + at(hills) * RELIEF * on;
}

// White stone with soft grey veins, and the island's roads scored into it.
function marble(size) {
  const c = newCanvas(size, Math.round((size * DEEP) / WIDE));
  const g = c.getContext('2d');
  g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    let x = rnd() * size, y = rnd() * size, a = 0.6 + rnd() * 0.7;
    g.strokeStyle = `rgba(118,134,148,${0.05 + rnd() * 0.16})`; g.lineWidth = size * (0.001 + rnd() * 0.006);
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 26; k++) { a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * size * 0.02; y += Math.sin(a) * size * 0.02; g.lineTo(x, y); }
    g.stroke();
  }
  g.scale((size * UNIT) / WIDE, (size * UNIT) / WIDE); g.translate(-EXTENT.x0, -EXTENT.y0);
  g.strokeStyle = 'rgba(84,108,126,.5)'; g.lineWidth = 2.6; g.lineJoin = 'round';
  for (const [k, r] of Object.entries(map.routes)) if (/port|naoussa|golden/.test(k)) g.stroke(new Path2D(`M${r.d}`));
  return createImageBitmap(c);
}

export async function buildTerrain(small, url) {
  const res = await fetch(url, { priority: 'high' });
  if (!res.ok) throw new Error('No terrain');
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const w = bmp.width, h = bmp.height;
  const g = newCanvas(w, h).getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0); bmp.close();
  const px = g.getImageData(0, 0, w, h).data;
  const land = new Float32Array(w * h), high = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { high[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 10; land[i] = px[i * 4 + 2] / 255; }
  const field = { coast: blur(land, w, h, 1), hills: blur(high, w, h, 1), w, h };

  const nx = small ? 230 : 380, ny = Math.round((nx * DEEP) / WIDE), row = nx + 1;
  const position = new Float32Array(row * (ny + 1) * 3), normal = new Float32Array(position.length), uv = new Float32Array(row * (ny + 1) * 2);
  const dx = WIDE / nx, dz = DEEP / ny;
  for (let j = 0, n = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, n++) {
    position[n * 3] = (i / nx - 0.5) * WIDE; position[n * 3 + 1] = heightAt(field, i / nx, j / ny); position[n * 3 + 2] = (j / ny - 0.5) * DEEP;
    uv[n * 2] = i / nx; uv[n * 2 + 1] = j / ny;
  }
  const y = (i, j) => position[(clamp(j, 0, ny) * row + clamp(i, 0, nx)) * 3 + 1];
  const index = new Uint32Array(nx * ny * 6);
  for (let j = 0, n = 0, t = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, n++) {
    const a = (y(i - 1, j) - y(i + 1, j)) / (2 * dx), b = (y(i, j - 1) - y(i, j + 1)) / (2 * dz), len = Math.hypot(a, 1, b);
    normal[n * 3] = a / len; normal[n * 3 + 1] = 1 / len; normal[n * 3 + 2] = b / len;
    if (i < nx && j < ny) { index.set([n, n + row, n + 1, n + row, n + row + 1, n + 1], t); t += 6; }
  }
  // Several blurs of the coastline make a cheap distance-to-shore field.
  let near = land;
  for (const r of [6, 10, 16]) near = blur(near, w, h, r);
  return { field, position, normal, uv, index, shore: Uint8Array.from(near, (v) => clamp(v * 1.9) * 255), stone: await marble(small ? 1024 : 2048) };
}
