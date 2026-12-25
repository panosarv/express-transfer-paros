// Writes src/data/road-km.json: the driving distance between every two places in the booking form.
// Prices depend on it, so run it again after adding or moving a place in src/data/places.js.
// Usage: node scripts/build-distances.mjs https://expresstransferparos.com   (a deployed copy of this site; takes about 2 minutes)
import fs from 'node:fs';
import { PLACES } from '../src/data/places.js';

const site = process.argv[2];
const keys = Object.keys(PLACES).filter((k) => PLACES[k].booking);
const pin = (k) => `Map pin ${PLACES[k].lat.toFixed(5)}, ${PLACES[k].lng.toFixed(5)}`;
const out = {};
for (const [i, a] of keys.entries()) for (const b of keys.slice(i + 1)) {
  const r = await fetch(`${site}/api/quote?${new URLSearchParams({ from: pin(a), to: pin(b) })}`);
  const { km } = r.ok ? await r.json() : {};
  if (!Number.isFinite(km)) throw new Error(`${a} to ${b}: ${r.status}`);
  out[`${a}-${b}`] = km;
  await new Promise((done) => setTimeout(done, 1550)); // the site allows 40 a minute
}
fs.writeFileSync(new URL('../src/data/road-km.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(Object.keys(out).length, 'distances');
