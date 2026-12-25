import { knownKm, onParos, positionOf, priceFor } from '../../src/booking/price.js';

/** Driving distance and price between two booking-form locations. Null when there is no road route on Paros. */
export async function quote(from, to, key = process.env.GEOAPIFY_KEY) {
  let km = knownKm(from, to);
  if (km === null) {
    const [a, b] = [positionOf(from), positionOf(to)];
    if (!a || !b || !onParos(a) || !onParos(b)) return null;
    if (!key) throw new Error('GEOAPIFY_KEY is not set');
    const q = new URLSearchParams({ waypoints: `${a.join(',')}|${b.join(',')}`, mode: 'drive', avoid: 'ferries', format: 'json', apiKey: key });
    const r = await fetch(`https://api.geoapify.com/v1/routing?${q}`, { signal: AbortSignal.timeout(8000) });
    if (r.status === 400) return null; // no road between the two points
    if (!r.ok) throw new Error(`Geoapify routing: ${r.status}`);
    const metres = (await r.json()).results?.[0]?.distance;
    if (!Number.isFinite(metres)) return null;
    km = Math.round(metres / 1000);
  }
  return { km, price: priceFor(km) };
}
