import { createHash } from 'node:crypto';
import { labelOf } from '../../src/booking/price.js';
import { bookingStatus, whenText } from '../../src/booking/when.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What is wrong with a payment request, or '' when it can be paid. */
export function refuse(b, now = Date.now()) {
  if (!b || !/^ETP-[A-Z0-9]{6,12}$/.test(b.reference)) return 'reference';
  if (![b.from, b.to].every((v) => typeof v === 'string' && v && v.length <= 300)) return 'places';
  if (typeof b.email !== 'string' || b.email.length > 200 || !EMAIL.test(b.email)) return 'email';
  if (bookingStatus(String(b.date), String(b.time), now) !== 'confirmed') return 'time';
  return '';
}

/** Fields for a Stripe Checkout Session. The amount comes from our own quote, never from the browser. */
export function checkoutParams(b, { km, price }, origin) {
  const route = `${labelOf(b.from)} to ${labelOf(b.to)}`, when = whenText(b.date, b.time);
  const meta = { reference: b.reference, from: b.from, to: b.to, km: String(km), pickup_time: `${when} (Paros time)` };
  return {
    mode: 'payment', submit_type: 'book', client_reference_id: b.reference, customer_email: b.email,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(price * 100),
    'line_items[0][price_data][product_data][name]': `Transfer: ${route}`.slice(0, 250),
    'line_items[0][price_data][product_data][description]': `${when}, ${km} km by road. Booking ${b.reference}`,
    'payment_intent_data[description]': `${b.reference}: ${route}, ${when}`.slice(0, 500),
    'payment_intent_data[receipt_email]': b.email,
    ...Object.fromEntries(Object.entries(meta).flatMap(([k, v]) => [[`metadata[${k}]`, v], [`payment_intent_data[metadata][${k}]`, v]])),
    success_url: `${origin}/booking?payment={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/booking?payment=none`,
  };
}

export async function stripe(path, key, params) {
  const headers = { Authorization: `Bearer ${key}` };
  const body = params && new URLSearchParams(params).toString();
  // Pressing pay twice for one booking opens the same payment, so it can't be paid twice.
  if (body) Object.assign(headers, { 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': createHash('sha256').update(body).digest('hex') });
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: body ? 'POST' : 'GET', headers, body, signal: AbortSignal.timeout(9000) });
  const data = await r.json();
  if (!r.ok) throw new Error(`Stripe: ${data.error?.message || r.status}`);
  return data;
}
