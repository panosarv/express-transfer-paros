// Turns OpenStreetMap data into src/data/map.json: the coastline plus the road
// path between every pair of places. Map data © OpenStreetMap contributors (ODbL).
// Usage: node scripts/build-map.mjs <folder with paros.json and roads.json from Overpass>
import fs from 'node:fs';
import path from 'node:path';
import { PLACES } from '../src/data/places.js';

const dir = process.argv[2];
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).elements;
const W = 1000;
const BOX = { n: 37.172, s: 36.955, w: 25.03, e: 25.305 };
const kx = Math.cos((37.06 * Math.PI) / 180);
const scale = W / ((BOX.e - BOX.w) * kx);
const H = Math.round((BOX.n - BOX.s) * scale);
const pt = ({ lat, lon }) => [(lon - BOX.w) * kx * scale, (BOX.n - lat) * scale];

function simplify(p, tol) {
  if (p.length < 3) return p;
  let far = 0, idx = 0;
  const [a, b] = [p[0], p.at(-1)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i < p.length - 1; i++) {
    const d = len ? Math.abs((b[0]-a[0])*(a[1]-p[i][1]) - (a[0]-p[i][0])*(b[1]-a[1])) / len : Math.hypot(p[i][0]-a[0], p[i][1]-a[1]);
    if (d > far) { far = d; idx = i; }
  }
  return far <= tol ? [a, b] : [...simplify(p.slice(0, idx + 1), tol).slice(0, -1), ...simplify(p.slice(idx), tol)];
}
const flat = (p) => p.map((q) => q.map((v) => Math.round(v)).join(' ')).join(' ');

// Coastline: join the relation's outer ways into rings.
function rings(rel) {
  const ways = rel.members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry);
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  const out = [];
  while (ways.length) {
    let ring = [...ways.shift()];
    for (let hit = true; hit && !same(ring[0], ring.at(-1));) {
      hit = false;
      for (let i = 0; i < ways.length; i++) {
        const g = ways[i];
        if (same(ring.at(-1), g[0])) ring.push(...g.slice(1));
        else if (same(ring.at(-1), g.at(-1))) ring.push(...[...g].reverse().slice(1));
        else continue;
        ways.splice(i, 1); hit = true; break;
      }
    }
    out.push(ring);
  }
  return out;
}
const coast = {};
for (const rel of read('paros.json')) {
  const ring = rings(rel).sort((a, b) => b.length - a.length)[0].map(pt);
  // Split the closed ring in two so the end points of the simplifier differ.
  const mid = ring.length >> 1;
  const p = [...simplify(ring.slice(0, mid + 1), 1.4).slice(0, -1), ...simplify(ring.slice(mid), 1.4)];
  coast[rel.tags['name:en'].toLowerCase()] = `M${flat(p)}Z`;
}

// Road graph and shortest paths.
const nodes = new Map();
const id = (g) => `${g.lat},${g.lon}`;
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.2 * kx);
const COST = { primary: 1, secondary: 1, tertiary: 1.1, unclassified: 1.35 };
for (const way of read('roads.json')) {
  const g = way.geometry;
  g.forEach((p) => nodes.has(id(p)) || nodes.set(id(p), { ...p, to: [] }));
  for (let i = 1; i < g.length; i++) {
    const [a, b] = [nodes.get(id(g[i - 1])), nodes.get(id(g[i]))];
    const d = km(a, b), c = d * COST[way.tags.highway];
    a.to.push([b, c, d]); b.to.push([a, c, d]);
  }
}
// Keep the largest connected component.
let main = new Set();
const seen = new Set();
for (const n of nodes.values()) {
  if (seen.has(n)) continue;
  const comp = new Set([n]), q = [n]; seen.add(n);
  while (q.length) for (const [m] of q.pop().to) if (!seen.has(m)) { seen.add(m); comp.add(m); q.push(m); }
  if (comp.size > main.size) main = comp;
}
const list = [...main];
const keys = Object.keys(PLACES);
const snap = {}, points = {};
for (const k of keys) {
  const p = { lat: PLACES[k].lat, lon: PLACES[k].lng };
  points[k] = pt(p).map(Math.round);
  snap[k] = list.reduce((best, n) => (km(n, p) < km(best, p) ? n : best));
  console.log(k.padEnd(13), 'nearest road', km(snap[k], p).toFixed(2), 'km');
}
function dijkstra(start) {
  const dist = new Map([[start, 0]]), prev = new Map(), heap = [[0, start]], done = new Set();
  const push = (x) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const c of [2*i+1, 2*i+2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, n] = pop();
    if (done.has(n)) continue;
    done.add(n);
    for (const [m, c, real] of n.to) if (d + c < (dist.get(m) ?? Infinity)) { dist.set(m, d + c); prev.set(m, [n, real]); push([d + c, m]); }
  }
  return prev;
}
const routes = {};
keys.forEach((a, i) => {
  const prev = dijkstra(snap[a]);
  keys.slice(i + 1).forEach((b) => {
    const p = [snap[b]]; let dist = 0;
    while (p.at(-1) !== snap[a]) { const [n, d] = prev.get(p.at(-1)); dist += d; p.push(n); }
    const line = [points[a], ...p.reverse().map(pt), points[b]];
    routes[`${a}-${b}`] = { km: Math.max(1, Math.round(dist)), d: flat(simplify(line, 1.6)) };
  });
});
fs.writeFileSync(new URL('../src/data/map.json', import.meta.url), JSON.stringify({ width: W, height: H, coast, points, routes }));
console.log('size', W, H, fs.statSync(new URL('../src/data/map.json', import.meta.url)).size, 'bytes');
for (const r of ['airport-naoussa', 'port-naoussa', 'airport-port', 'faragas-golden']) console.log(r, (routes[r] || routes[r.split('-').reverse().join('-')]).km, 'km');
