import test from 'node:test';
import assert from 'node:assert/strict';
import { getQuote, hasFixedPrice, knownKm, labelOf, placeAt, positionOf, priceFor } from '../src/booking/price.js';
import { PLACES } from '../src/data/places.js';
import { bookingStatus, parosTime, parosToday } from '../src/booking/when.js';
import { emptyTrip, formspreePayload, tripSummary } from '../src/booking/trip.js';
import { checkoutParams, refuse } from '../netlify/lib/checkout.mjs';
import { quote } from '../netlify/lib/quote.mjs';
import checkout from '../netlify/functions/checkout.mjs';
import places, { matches } from '../netlify/functions/places.mjs';

const AIRPORT = 'Paros National Airport (PAS)', HOTEL = placeAt('Hotel  Senia', 37.1251, 25.2412);
const now = Date.parse('2027-06-01T09:00:00Z'); // noon on Paros
const booking = (over = {}) => ({ reference: 'ETP-ABC12345', from: AIRPORT, to: 'Naoussa', date: '2027-06-10', time: '10:30', email: 'ana@example.com', price: 60, ...over });

/** Runs fn with fetch replaced, and returns the requests it made. */
async function withFetch(reply, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), ...init }); const [status, body] = reply(String(url)); return new Response(JSON.stringify(body), { status }); };
  try { await fn(); } finally { globalThis.fetch = real; }
  return calls;
}

test('36 euros covers 8 km, then 2 euros per km', () => {
  assert.deepEqual([0, 3, 8, 9, 10, 11, 20].map(priceFor), [36, 36, 36, 38, 40, 42, 60]);
  assert.deepEqual([8.4, 8.5, 12.6].map(priceFor), [36, 38, 46]);
});
test('listed places use their stored road distance', () => { assert.equal(knownKm(AIRPORT, 'Naoussa'), 20); assert.equal(knownKm(AIRPORT, HOTEL), null); });
test('a found place keeps its position and reads cleanly', () => {
  assert.deepEqual(positionOf(HOTEL), [37.1251, 25.2412]); assert.equal(labelOf(HOTEL), 'Hotel Senia');
  assert.deepEqual(positionOf('Map pin 37.10000, 25.20000'), [37.1, 25.2]); assert.equal(labelOf('Map pin 37.10000, 25.20000'), 'Map pin');
  assert.equal(positionOf('Some villa'), null); assert.equal(labelOf(AIRPORT), AIRPORT);
});
test('tours, weddings and hourly hire have no automatic price', () => {
  assert.ok(hasFixedPrice({ type: 'transfer', occasion: '' })); assert.ok(!hasFixedPrice({ type: 'tour' })); assert.ok(!hasFixedPrice({ type: 'transfer', occasion: 'VIP or hourly hire' }));
});

test('custom places are priced on the driving distance', async () => {
  const calls = await withFetch(() => [200, { results: [{ distance: 12640 }] }], async () => assert.deepEqual(await quote(AIRPORT, HOTEL, 'k'), { km: 13, price: 46 }));
  assert.match(calls[0].url, /mode=drive/); assert.match(decodeURIComponent(calls[0].url), /waypoints=37\.0211,25\.1144\|37\.1251,25\.2412/);
});
test('no automatic price off Paros, without a position, or without a road', async () => {
  const calls = await withFetch(() => [500, {}], async () => {
    assert.equal(await quote(AIRPORT, 'Antiparos villa (37.04000, 25.08000)', 'k'), null);
    assert.equal(await quote(AIRPORT, 'Some villa', 'k'), null);
    assert.equal(await getQuote(AIRPORT, 'Some villa'), null);
  });
  assert.equal(calls.length, 0);
  await withFetch(() => [400, {}], async () => assert.equal(await quote(AIRPORT, HOTEL, 'k'), null));
});

test('times are Paros times, in summer and winter and when the clocks change', () => {
  assert.equal(new Date(parosTime('2027-06-01', '12:00')).toISOString(), '2027-06-01T09:00:00.000Z');
  assert.equal(new Date(parosTime('2027-01-01', '12:00')).toISOString(), '2027-01-01T10:00:00.000Z');
  assert.equal(new Date(parosTime('2027-03-28', '12:00')).toISOString(), '2027-03-28T09:00:00.000Z');
  assert.equal(new Date(parosTime('2027-10-31', '12:00')).toISOString(), '2027-10-31T10:00:00.000Z');
  assert.equal(parosToday(Date.parse('2027-06-01T22:30:00Z')), '2027-06-02');
});
test('under 24 hours is a request, from 24 hours on it is confirmed', () => {
  assert.equal(bookingStatus('2027-06-02', '11:59', now), 'request'); assert.equal(bookingStatus('2027-06-02', '12:00', now), 'confirmed');
  assert.equal(bookingStatus('2027-06-01', '12:00', now), 'past'); assert.equal(bookingStatus('', '12:00', now), 'missing');
});

test('the email says whether the team must answer, and how it is paid', () => {
  const t = { ...emptyTrip(), pickup: AIRPORT, dropoff: 'Naoussa', quote: { km: 20, price: 60 }, date: '2027-06-10', time: '10:30', name: 'Ana', surname: 'Lee' };
  const a = formspreePayload(t, { reference: 'ETP-1', status: 'confirmed', payment: 'after' }), b = formspreePayload(t, { reference: 'ETP-2', status: 'request', payment: 'later' });
  assert.match(a._subject, /^Confirmed/); assert.match(b._subject, /^PLEASE REPLY/); assert.equal(a.payment, 'After the ride'); assert.equal(a.bookingReference, 'ETP-1');
  assert.match(tripSummary(t), /Price: €60 for 20 km/); assert.match(tripSummary({ ...t, quote: null }), /Price: to be confirmed/); assert.ok(!/Price/.test(tripSummary({ ...t, type: 'tour' })));
});

test('payment is refused for bad input and for trips within 24 hours', () => {
  assert.equal(refuse(booking(), now), ''); assert.equal(refuse(null, now), 'reference'); assert.equal(refuse(booking({ email: 'x' }), now), 'email');
  assert.equal(refuse(booking({ date: '2027-06-02', time: '09:00' }), now), 'time'); assert.equal(refuse(booking({ from: {} }), now), 'places');
});
test('Stripe gets the amount in cents and a way back', () => {
  const p = checkoutParams(booking({ to: HOTEL }), { km: 13, price: 46 }, 'https://x.gr');
  assert.equal(p['line_items[0][price_data][unit_amount]'], '4600'); assert.equal(p['line_items[0][price_data][currency]'], 'eur');
  assert.equal(p['line_items[0][price_data][product_data][name]'], `Transfer: ${AIRPORT} to Hotel Senia`); assert.equal(p.success_url, 'https://x.gr/booking?payment={CHECKOUT_SESSION_ID}');
});
test('the server sets the price: a changed amount never reaches Stripe', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_x';
  const post = (b) => checkout(new Request('https://x.gr/api/checkout', { method: 'POST', body: JSON.stringify(b) }));
  const late = { date: '2099-06-10' };
  const bad = await withFetch(() => [200, {}], async () => assert.equal((await post(booking({ ...late, price: 1 }))).status, 409));
  assert.equal(bad.length, 0);
  const good = await withFetch(() => [200, { url: 'https://checkout.stripe.com/c/1' }], async () => {
    assert.equal((await (await post(booking(late))).json()).url, 'https://checkout.stripe.com/c/1'); await post(booking(late));
  });
  assert.equal(new URLSearchParams(good[0].body).get('line_items[0][price_data][unit_amount]'), '6000');
  assert.equal(good[0].headers['Idempotency-Key'], good[1].headers['Idempotency-Key']);
  await withFetch(() => [401, { error: { message: 'bad key' } }], async () => { const r = await post(booking(late)); assert.equal(r.status, 502); assert.ok(!(await r.text()).includes('bad key')); });
});
test('every pair of places in the form has a driving distance', () => {
  const all = Object.values(PLACES).map((p) => p.booking).filter(Boolean);
  for (const a of all) for (const b of all) if (a !== b) { assert.ok(knownKm(a, b) > 0, `${a} to ${b}`); assert.equal(knownKm(a, b), knownKm(b, a)); }
  assert.equal(knownKm(AIRPORT, 'Lefkes Village'), 21);
});
test('search drops names that only look similar', () => {
  assert.ok(!matches('Parilio', 'Parikia')); assert.ok(!matches('Hotel Dina', 'Hotel Stella'));
  assert.ok(matches('Naousa', 'Naoussa')); assert.ok(matches('hotel sen', 'Hotel Senia')); assert.ok(matches('Παροικιά', 'Parikia')); assert.ok(matches('hotel', 'Hotel Senia'));
});
test('search keeps only real places on Paros', async () => {
  const x = (name, lat, lon, result_type = 'amenity') => ({ name, lat, lon, result_type, address_line2: 'Naoussa' });
  await withFetch(() => [200, { results: [x('Hotel Senia', 37.125, 25.241), x('Antiparos bar', 37.04, 25.08), x('84401', 37.12, 25.24, 'postcode')] }], async () => {
    const r = await (await places(new Request('https://x.gr/api/places?q=senia'))).json();
    assert.deepEqual(r.map((p) => p.name), ['Hotel Senia']);
  });
});
