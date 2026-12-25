import { tourName } from '../data/tour-names.js';

export function emptyTrip() {
  return {
    type: 'transfer', tour: '', occasion: '',
    pickup: '', dropoff: '', arrival: '',
    passengers: 2, luggage: 0,
    places: [], hours: '',
    name: '', surname: '', email: '', phone: '', notes: '',
    date: '', time: '',
  };
}

export const isAirport = (place) => /airport/i.test(place);
export const isPort = (place) => /\bport\b|ferry/i.test(place);

const PHONE = /^\+[1-9]\d{6,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What still needs fixing, keyed by field. Empty when the trip is ready for a time. */
export function tripProblems(t) {
  const p = {};
  if (t.type === 'tour') {
    if (!t.tour) p.tour = 'Choose a tour.';
  } else if (!t.dropoff) {
    p.dropoff = 'Choose where you’re going.';
  } else if (t.dropoff === t.pickup) {
    p.dropoff = 'Choose a drop-off that’s different from the pickup.';
  }
  if (!t.pickup) p.pickup = 'Choose where we pick you up.';
  if (!t.name.trim()) p.name = 'Enter your first name.';
  if (!t.surname.trim()) p.surname = 'Enter your surname.';
  if (!EMAIL.test(t.email.trim())) p.email = 'Enter an email address, like name@example.com.';
  if (!PHONE.test(t.phone.replace(/\(0\)/g, '').replace(/[\s\-().]/g, ''))) {
    p.phone = 'Start with + and your country code, like +30 694 000 0000.';
  }
  return p;
}

const duration = (t) => (t.tour !== 'custom-tour' ? '' : t.hours ? `${t.hours} hours` : 'Let the team suggest the duration');

/** Plain-text trip, one line per detail, for the driver. */
export function tripSummary(t) {
  const isTour = t.type === 'tour';
  return [
    isTour ? `Tour: ${tourName(t.tour)}` : `Transfer: ${t.pickup} to ${t.dropoff}`,
    t.occasion && `For: ${t.occasion}`,
    isTour && `Pickup: ${t.pickup}`,
    duration(t) && isTour && `Length: ${duration(t)}`,
    isTour && t.tour === 'custom-tour' && t.places.length && `Places: ${t.places.join(', ')}`,
    t.arrival && `Flight or ferry: ${t.arrival}`,
    `Passengers: ${t.passengers}`,
    !isTour && `Luggage: ${t.luggage}`,
    `Phone: ${t.phone}`,
    t.notes && `Notes: ${t.notes}`,
  ].filter(Boolean).join('\n');
}

/** Fields for the Formspree request form. The endpoint requires the first six names. */
export function formspreePayload(t, now = new Date()) {
  const isTour = t.type === 'tour';
  const label = isTour ? tourName(t.tour) : '';
  return {
    name: t.name, surname: t.surname, email: t.email, phone: t.phone,
    pickupLocation: t.pickup,
    dropoffLocation: isTour ? `${label || 'Tour'} route / to be arranged` : t.dropoff,
    _subject: `New ${isTour ? 'Tour' : 'Transfer'} Booking — ${t.name} ${t.surname}`,
    _replyto: t.email,
    bookingReference: `ETP-${now.getTime().toString(36).toUpperCase()}`,
    submittedAt: now.toISOString(),
    source: 'Express Transfer Paros website',
    bookingSummary: tripSummary(t),
    bookingType: t.type,
    tourType: t.tour, tourLabel: label,
    occasion: t.occasion,
    bookingDate: t.date, bookingTime: t.time,
    passengers: t.passengers, luggage: t.luggage,
    flightNumber: t.arrival,
    customTourDuration: isTour ? duration(t) : '',
    customTourPlaces: isTour ? t.places.join(', ') : '',
    notes: t.notes,
  };
}
