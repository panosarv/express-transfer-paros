import { FORMSPREE } from '../data/site.js';
import { formspreePayload } from './trip.js';

export const newReference = (now = Date.now()) => `ETP-${now.toString(36).toUpperCase()}`;

/** Emails the booking to the team. True only when it was accepted for delivery. */
export async function sendBooking(trip, info) {
  try {
    const r = await fetch(FORMSPREE, {
      // Form encoding needs no CORS preflight, which Formspree doesn't answer for JSON.
      method: 'POST', headers: { Accept: 'application/json' },
      body: new URLSearchParams(formspreePayload(trip, info)), signal: AbortSignal.timeout(20000),
    });
    return r.ok;
  } catch { return false; }
}

/** The Stripe page for this booking, or null when online payment isn't available. */
export async function paymentPage(b) {
  try {
    const r = await fetch('/api/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ reference: b.reference, from: b.from, to: b.to, date: b.date, time: b.time, email: b.email, price: b.quote.price }),
    });
    const { url } = r.ok ? await r.json() : {};
    return url?.startsWith('https://checkout.stripe.com/') ? url : null;
  } catch { return null; }
}

/** Asks our server, which asks Stripe, whether a payment went through. */
export async function paymentDone(session) {
  try {
    const r = await fetch(`/api/checkout?${new URLSearchParams({ session })}`, { signal: AbortSignal.timeout(15000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

// The last booking, so its details are still here after a visit to Stripe.
const KEY = 'etp-booking';
export function keepBooking(b) { try { sessionStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode */ } }
export function lastBooking() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }
