// Transfer prices. Used by the booking form and by the server, so both always agree.
import { PLACES, placeKeyFor } from '../data/places.js';
import roadKm from '../data/road-km.json' with { type: 'json' };

export const BASE_PRICE = 36;    // euros, covers the first BASE_KM
export const BASE_KM = 8;
export const PER_KM = 2;         // euros for each km after that

/** Paros without Antiparos, as [west, south, east, north]. */
export const PAROS = [25.095, 36.955, 25.305, 37.172];

/** Price in whole euros for a road distance. Distances count to the nearest km. */
export const priceFor = (km) => BASE_PRICE + PER_KM * Math.max(0, Math.round(km) - BASE_KM);

/** A place found by search, stored with its position so the driver and the server can find it. */
export const placeAt = (name, lat, lng) => `${name.replace(/\s+/g, ' ').trim()} (${lat.toFixed(5)}, ${lng.toFixed(5)})`;

const AT = /(?:^Map pin | \()(-?\d+\.\d+), (-?\d+\.\d+)\)?$/;

/** [lat, lng] of a booking-form location, or null for a typed one with no position. */
export function positionOf(location = '') {
  const key = placeKeyFor(location);
  if (key) return [PLACES[key].lat, PLACES[key].lng];
  const m = location.match(AT);
  return m ? [+m[1], +m[2]] : null;
}

/** The location without its coordinates, for people to read. */
export const labelOf = (location = '') => (/^Map pin /.test(location) ? 'Map pin' : location.replace(AT, ''));

export const onParos = ([lat, lng]) => lng >= PAROS[0] && lat >= PAROS[1] && lng <= PAROS[2] && lat <= PAROS[3];

/** Road km between two places on our own list, or null when either is somewhere else. */
export function knownKm(from, to) {
  const [a, b] = [placeKeyFor(from), placeKeyFor(to)];
  return a && b ? roadKm[`${a}-${b}`] ?? roadKm[`${b}-${a}`] ?? null : null;
}

/** Weddings and hourly hire are priced by hand, and so are tours. */
export const hasFixedPrice = (t) => t.type === 'transfer' && !t.occasion;

/** Asks for the price of a transfer: { km, price }, or null when a person has to set it. */
export async function getQuote(from, to, signal) {
  const km = knownKm(from, to);
  if (km !== null) return { km, price: priceFor(km) };
  const [a, b] = [positionOf(from), positionOf(to)];
  if (!a || !b || !onParos(a) || !onParos(b)) return null;
  try {
    const r = await fetch(`/api/quote?${new URLSearchParams({ from, to })}`, { signal });
    const q = r.ok ? await r.json() : null;
    return q?.price ? q : null;
  } catch { return null; }
}
