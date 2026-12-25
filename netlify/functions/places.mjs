import { PAROS, onParos } from '../../src/booking/price.js';

const TOO_WIDE = ['postcode', 'county', 'state', 'country'];
const COMMON = /^(hotel|villas?|studios?|apartments?|rooms|suites?|resort|beach|house|village|residence|paros|the|of|and)$/;
const words = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\d]+/gu) || [];

/** How many letters differ between two words. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

/** The search guesses: "Parilio" (a hotel) brings up Parikia (a town). Keep names that share a word, give or take a letter. */
export function matches(text, name) {
  const asked = words(text).filter((w) => w.length > 2 && !COMMON.test(w));
  // Results come back in English, so a search in Greek letters can't be compared.
  if (!asked.length || /\p{Script=Greek}/u.test(text)) return true;
  return asked.some((w) => words(name).some((n) => n.startsWith(w) || (w.length > 5 && distance(w, n) < 2)));
}
// Some hotels are listed under their car charger, like "nrg - Summer Senses Resort".
const clean = (name) => name.replace(/^(nrg|DEI blue) - /i, '');

/** GET /api/places?q= suggests hotels and addresses on Paros. */
export default async (req) => {
  const text = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 100);
  if (text.length < 3) return Response.json([]);
  try {
    const q = new URLSearchParams({ text, filter: `rect:${PAROS.join(',')}`, lang: 'en', limit: '8', format: 'json', apiKey: process.env.GEOAPIFY_KEY || '' });
    const r = await fetch(`https://api.geoapify.com/v1/geocode/autocomplete?${q}`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`Geoapify search: ${r.status}`);
    const found = ((await r.json()).results || [])
      .filter((x) => onParos([x.lat, x.lon]) && !TOO_WIDE.includes(x.result_type))
      .map((x) => ({ name: clean(x.name || x.address_line1), area: x.address_line2 || '', lat: x.lat, lng: x.lon }))
      .filter((x, i, all) => matches(text, x.name) && all.findIndex((y) => y.name === x.name && Math.hypot(y.lat - x.lat, y.lng - x.lng) < 0.003) === i);
    return Response.json(found.slice(0, 5), { headers: { 'Cache-Control': 'private, max-age=3600' } });
  } catch (e) {
    console.error(e.message);
    return Response.json({ error: 'Search is unavailable.' }, { status: 502 });
  }
};
export const config = { path: '/api/places', method: 'GET', rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
