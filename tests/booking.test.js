import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyTrip, tripProblems, tripSummary, formspreePayload } from '../src/booking/trip.js';
import { calTarget, calConfig, once } from '../src/booking/cal.js';
import { routeBetween, routeThrough } from '../src/data/route.js';

const transfer = (over = {}) => ({
  ...emptyTrip(), type: 'transfer', pickup: 'Paros National Airport (PAS)', dropoff: 'Naoussa', arrival: 'A3 622',
  name: 'Ana', surname: 'Lee', email: 'ana@example.com', phone: '+30 694 000 0000', passengers: 3, luggage: 2, ...over,
});
const tour = (over = {}) => ({ ...transfer(), type: 'tour', tour: 'beach-tour', dropoff: '', arrival: '', ...over });

test('a complete transfer has no problems', () => assert.deepEqual(tripProblems(transfer()), {}));
test('missing fields are each named', () => {
  assert.deepEqual(Object.keys(tripProblems({ ...emptyTrip(), type: 'transfer' })).sort(),
    ['dropoff', 'email', 'name', 'phone', 'pickup', 'surname']);
});
test('pickup and drop-off cannot be the same', () => assert.match(tripProblems(transfer({ dropoff: 'Paros National Airport (PAS)' })).dropoff, /different/));
test('two different map pins are allowed', () => {
  const t = transfer({ pickup: 'Map pin 37.10000, 25.20000', dropoff: 'Map pin 37.00000, 25.10000' });
  assert.deepEqual(tripProblems(t), {});
});
test('phone needs a country code', () => {
  assert.ok(tripProblems(transfer({ phone: '6940000000' })).phone);
  assert.ok(!tripProblems(transfer({ phone: '+44 (0)20-7946-0000' })).phone);
});
test('email must look like an email', () => assert.ok(tripProblems(transfer({ email: 'ana@' })).email));
test('a tour needs a tour and a pickup, not a drop-off', () => {
  assert.deepEqual(tripProblems(tour()), {});
  assert.ok(tripProblems(tour({ tour: '' })).tour);
});
test('summary carries everything the driver needs', () => {
  const s = tripSummary(transfer({ notes: 'Child seat', occasion: 'Weddings & events' }));
  for (const part of ['Paros National Airport (PAS)', 'Naoussa', 'A3 622', '3', 'Luggage: 2', '+30 694 000 0000', 'Child seat', 'Weddings & events']) assert.ok(s.includes(part), part);
});
test('custom tour summary lists places and hours', () => {
  const s = tripSummary(tour({ tour: 'custom-tour', places: ['Lefkes', 'Naoussa'], hours: '5' }));
  assert.ok(s.includes('Lefkes, Naoussa') && s.includes('5 hours'));
});

test('Formspree keeps the field names the endpoint requires', () => {
  const p = formspreePayload(transfer({ date: '2027-06-01', time: '10:30' }));
  assert.equal(p.name, 'Ana'); assert.equal(p.surname, 'Lee');
  assert.equal(p.pickupLocation, 'Paros National Airport (PAS)'); assert.equal(p.dropoffLocation, 'Naoussa');
  assert.equal(p.bookingDate, '2027-06-01'); assert.equal(p.bookingTime, '10:30'); assert.equal(p.flightNumber, 'A3 622');
  assert.ok(p.dropoffLocation && formspreePayload(tour()).dropoffLocation, 'tours still send a drop-off value');
});

test('Cal is off without a username', () => assert.equal(calTarget(transfer(), ''), null));
test('Cal event depends on the trip', () => {
  assert.equal(calTarget(transfer(), 'etp'), 'etp/transfer');
  assert.equal(calTarget(tour(), 'etp'), 'etp/beach-tour');
});
test('Cal receives prefilled details and short metadata', () => {
  const c = calConfig(transfer({ notes: 'x'.repeat(900) }));
  assert.equal(c.name, 'Ana Lee'); assert.equal(c.email, 'ana@example.com');
  assert.ok(c.notes.includes('Naoussa'));
  assert.equal(c['metadata[pickup]'], 'Paros National Airport (PAS)');
  for (const [k, v] of Object.entries(c)) if (k.startsWith('metadata')) { assert.equal(typeof v, 'string'); assert.ok(v.length <= 500); }
});
test('a repeated booking event is counted once', () => {
  let n = 0; const f = once(() => n++); f({ uid: 'a' }); f({ uid: 'a' }); f({ uid: 'b' });
  assert.equal(n, 2);
});

test('a route reversed has the same length and opposite ends', () => {
  const a = routeBetween('airport', 'naoussa'), b = routeBetween('naoussa', 'airport');
  assert.equal(a.km, b.km); assert.deepEqual(a.points[0], b.points.at(-1));
});
test('a tour route joins legs and marks each stop', () => {
  const r = routeThrough(['alyki', 'golden', 'lefkes']);
  assert.equal(r.stops.length, 3); assert.equal(r.stops[0], 0); assert.equal(r.stops[2], 1);
  assert.ok(r.stops[1] > 0 && r.stops[1] < 1); assert.match(r.d, /^M/);
});
test('short or repeated lists do not break the route', () => {
  assert.equal(routeThrough([]).d, ''); assert.equal(routeThrough(['alyki']).d, '');
  assert.ok(routeThrough(['alyki', 'alyki']).stops.every(Number.isFinite));
});
