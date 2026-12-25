import { tripSummary } from './trip.js';


const READY_TIMEOUT = 12000;

/** Cal event for a trip, like "username/beach-tour". Null when Cal isn't set up. */
export function calTarget(trip, username) {
  if (!username) return null;
  return `${username}/${trip.type === 'tour' ? trip.tour : 'transfer'}`;
}

/** Prefill for the Cal form. The summary goes in the notes so the owner sees it. */
export function calConfig(t) {
  const meta = {
    type: t.type, tour: t.tour, pickup: t.pickup, dropoff: t.type === 'tour' ? '' : t.dropoff,
    arrival: t.arrival, passengers: t.passengers, luggage: t.luggage, phone: t.phone,
  };
  const config = {
    name: `${t.name} ${t.surname}`.trim(),
    email: t.email,
    notes: tripSummary(t),
    attendeePhoneNumber: t.phone.replace(/\(0\)/g, '').replace(/[\s\-().]/g, ''),
    theme: 'light',
    layout: 'month_view',
  };
  for (const [k, v] of Object.entries(meta)) if (v !== '') config[`metadata[${k}]`] = String(v).slice(0, 500);
  return config;
}

/** Runs `fn` once per booking, because an embed can report the same one twice. */
export function once(fn) {
  const seen = new Set();
  return (data = {}) => {
    const key = data.uid || 'no-uid';
    if (seen.has(key)) return;
    seen.add(key);
    fn(data);
  };
}

function loadCal(origin) {
  if (window.Cal) return window.Cal;
  // Cal's queueing stub: calls made before embed.js arrives are replayed by it.
  const push = (target, args) => target.q.push(args);
  const Cal = function (...args) {
    if (!Cal.loaded) {
      Cal.ns = {};
      Cal.q = Cal.q || [];
      const script = document.createElement('script');
      script.src = `${origin}/embed/embed.js`;
      script.onerror = () => { script.remove(); delete window.Cal; };
      document.head.appendChild(script);
      Cal.loaded = true;
    }
    if (args[0] === 'init' && typeof args[1] === 'string') {
      const namespace = args[1];
      const api = (...a) => push(api, a);
      api.q = api.q || [];
      Cal.ns[namespace] = Cal.ns[namespace] || api;
      push(Cal.ns[namespace], args);
      push(Cal, ['initNamespace', namespace]);
      return;
    }
    push(Cal, args);
  };
  Cal.q = [];
  window.Cal = Cal;
  return Cal;
}

let count = 0;

/** Shows Cal inside `element`. Returns a function that stops listening. */
export function mountCal(element, { origin = 'https://app.cal.com', calLink, config, onReady, onBooked, onFail }) {
  let settled = false, stopped = false;
  const finish = (fn) => (...a) => { if (stopped || settled) return; settled = true; clearTimeout(timer); fn?.(...a); };
  const ready = finish(onReady), fail = finish(onFail);
  const timer = setTimeout(fail, READY_TIMEOUT);
  const ns = `trip${++count}`;
  const Cal = loadCal(origin);
  Cal('init', ns, { origin });
  const api = (...a) => window.Cal?.ns[ns]?.(...a);
  api('on', { action: 'linkReady', callback: ready });
  api('on', { action: 'linkFailed', callback: fail });
  const booked = once((d) => { if (!stopped) onBooked?.(d); });
  api('on', { action: 'bookingSuccessfulV2', callback: (e) => booked(e.detail?.data) });
  api('ui', { theme: 'light', hideEventTypeDetails: false, cssVarsPerTheme: { light: { 'cal-brand': '#0b4f7d' } } });
  api('inline', { elementOrSelector: element, calLink, config });
  return () => { stopped = true; clearTimeout(timer); };
}
