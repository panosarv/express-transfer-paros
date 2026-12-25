import { PAROS, onParos } from '../../src/booking/price.js';

const TOO_WIDE = ['postcode', 'county', 'state', 'country'];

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
      .map((x) => ({ name: x.name || x.address_line1, area: x.address_line2 || '', lat: x.lat, lng: x.lon }));
    return Response.json(found.slice(0, 5), { headers: { 'Cache-Control': 'private, max-age=3600' } });
  } catch (e) {
    console.error(e.message);
    return Response.json({ error: 'Search is unavailable.' }, { status: 502 });
  }
};
export const config = { path: '/api/places', method: 'GET', rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
