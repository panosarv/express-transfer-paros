import { reactive, ref } from 'vue';
import { emptyTrip } from './trip.js';
import { trackEvent } from '../utils/analytics';

export const trip = reactive(emptyTrip());
export const bookingOpen = ref(false);

/** Opens the booking dialog, filling in whatever the visitor already chose. */
export function openBooking(prefill = {}, source = 'site') {
  Object.assign(trip, { occasion: '' }, prefill);
  trackEvent('book_button_click', { source });
  bookingOpen.value = true;
}
