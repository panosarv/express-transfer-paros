import { quote } from '../lib/quote.mjs';

/** GET /api/quote?from=&to= gives { km, price }, or {} when the price has to be set by hand. */
export default async (req) => {
  const q = new URL(req.url).searchParams, from = q.get('from') || '', to = q.get('to') || '';
  if (!from || !to || from.length > 300 || to.length > 300) return Response.json({ error: 'Send from and to.' }, { status: 400 });
  try {
    return Response.json(await quote(from, to) || {}, { headers: { 'Cache-Control': 'private, max-age=3600' } });
  } catch (e) {
    console.error(e.message);
    return Response.json({ error: 'No price right now.' }, { status: 502 });
  }
};
export const config = { path: '/api/quote', method: 'GET', rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
