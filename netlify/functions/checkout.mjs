import { checkoutParams, refuse, stripe } from '../lib/checkout.mjs';
import { quote } from '../lib/quote.mjs';

/**
 * POST /api/checkout starts a payment and gives { url }.
 * GET /api/checkout?session= says whether one went through: { paid, reference }.
 */
export default async (req) => {
  const url = new URL(req.url), key = process.env.STRIPE_SECRET_KEY;
  const no = (status, error) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
  try {
    if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
    if (req.method === 'GET') {
      const id = url.searchParams.get('session') || '';
      if (!/^cs_(test|live)_\w{10,200}$/.test(id)) return no(400, 'session');
      const s = await stripe(`checkout/sessions/${id}`, key);
      return Response.json({ paid: s.payment_status === 'paid', reference: s.client_reference_id }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const b = await req.json().catch(() => null);
    const wrong = refuse(b);
    if (wrong) return no(400, wrong);
    const q = await quote(b.from, b.to);
    // Never charge an amount other than the one the visitor was shown.
    if (!q || q.price !== b.price) return no(409, 'price');
    const s = await stripe('checkout/sessions', key, checkoutParams(b, q, url.origin));
    return Response.json({ url: s.url });
  } catch (e) {
    console.error(e.message);
    return no(502, 'Online payment is unavailable.');
  }
};
export const config = { path: '/api/checkout', method: ['GET', 'POST'], rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
