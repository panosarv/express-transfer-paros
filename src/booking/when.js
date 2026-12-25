// Pickup times are always Paros time, wherever the visitor's own clock is.
export const NOTICE_HOURS = 24;
const ZONE = 'Europe/Athens';

const parts = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const wall = (ms) => Object.fromEntries(parts.formatToParts(ms).map((p) => [p.type, p.value]));
const asUtc = (ms) => { const w = wall(ms); return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute); };

/** The moment (ms) of a date and time on Paros. NaN when either is missing or malformed. */
export function parosTime(date, time) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time)) return NaN;
  const want = Date.parse(`${date}T${time}:00Z`);
  let ms = want;
  // Twice, so days when the clocks change come out right.
  for (let i = 0; i < 2; i++) ms += want - asUtc(ms);
  return ms;
}

export const parosToday = (now = Date.now()) => { const w = wall(now); return `${w.year}-${w.month}-${w.day}`; };

/** 'missing', 'past', 'request' (short notice, a person answers) or 'confirmed'. */
export function bookingStatus(date, time, now = Date.now()) {
  const at = parosTime(date, time);
  if (Number.isNaN(at)) return 'missing';
  if (at <= now) return 'past';
  return at - now < NOTICE_HOURS * 3600000 ? 'request' : 'confirmed';
}

export const whenText = (date, time) => new Date(parosTime(date, time)).toLocaleString('en-GB', { timeZone: ZONE, weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
