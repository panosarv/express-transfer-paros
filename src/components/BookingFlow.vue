<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { trip } from '../booking/store';
import { isAirport, isPort, tripProblems } from '../booking/trip';
import { getQuote, hasFixedPrice, labelOf, positionOf } from '../booking/price';
import { bookingStatus, parosToday, whenText } from '../booking/when';
import { keepBooking, newReference, paymentPage, sendBooking } from '../booking/send';
import { PHONE, PHONE_HREF, WHATSAPP } from '../data/site';
import { TOUR_NAMES, tourName } from '../data/tour-names';
import { trackBookingSubmission, trackGoogleAdsBookingConversion, trackPhoneClick } from '../utils/analytics';
import BookingDone from './BookingDone.vue';
import PlaceField from './PlaceField.vue';

defineProps({ heading: { type: String, default: 'h2' } });

const step = ref('trip');            // trip → time → done
const tried = ref(false), triedTime = ref(false);
const root = ref(null);
const place = ref('');
const pay = ref('after');            // online or after
const sending = ref(false), failed = ref(false);
const pricing = ref(false);
const done = ref(null);

const isTour = computed(() => trip.type === 'tour');
const problems = computed(() => (tried.value ? tripProblems(trip) : {}));
const arrivalLabel = computed(() => (isAirport(trip.pickup) ? 'Flight number' : isPort(trip.pickup) ? 'Ferry name or number' : ''));
const fixed = computed(() => hasFixedPrice(trip));
const unlocated = computed(() => [trip.pickup, trip.dropoff].some((l) => l && !positionOf(l)));

// The price follows the two places.
let asked = Promise.resolve(), stop;
watch(() => [trip.pickup, trip.dropoff, fixed.value], ([from, to, ok]) => {
  stop?.abort(); trip.quote = null; pricing.value = false;
  if (!ok || !from || !to || from === to) return;
  const { signal } = stop = new AbortController();
  pricing.value = true;
  asked = getQuote(from, to, signal).then((q) => { if (!signal.aborted) { trip.quote = q; pricing.value = false; } });
}, { immediate: true });

const today = parosToday();
const now = ref(Date.now());
const status = computed(() => bookingStatus(trip.date, trip.time, now.value));
const whenError = computed(() => (!triedTime.value ? '' : status.value === 'missing' ? 'Choose a date and a time.' : status.value === 'past' ? 'That time has passed. Choose a later one.' : ''));
const canPay = computed(() => status.value === 'confirmed' && !!trip.quote);
const paying = computed(() => canPay.value && pay.value === 'online');
watch(() => [trip.date, trip.time], () => { now.value = Date.now(); });
watch(arrivalLabel, (l) => { if (!l) trip.arrival = ''; });

function addPlace() {
  const v = place.value.trim();
  if (v && !trip.places.includes(v)) trip.places.push(v);
  place.value = '';
}

const top = () => { root.value.scrollIntoView({ block: 'start' }); root.value.querySelector('.title').focus({ preventScroll: true }); };
const firstError = async () => { await nextTick(); root.value.querySelector('[aria-invalid="true"]')?.focus(); };
async function go(to) { step.value = to; await nextTick(); top(); }

async function next() {
  tried.value = true;
  if (Object.keys(tripProblems(trip)).length) return firstError();
  await asked; // so the price is there before the payment choice
  go('time');
}

let reference = '', sent = '';
async function send() {
  if (sending.value) return;
  triedTime.value = true; now.value = Date.now(); failed.value = false;
  if (whenError.value) return firstError();
  sending.value = true;
  reference ||= newReference();
  const booking = {
    reference, status: status.value, quote: trip.quote, date: trip.date, time: trip.time, when: whenText(trip.date, trip.time), email: trip.email,
    from: trip.pickup, to: isTour.value ? '' : trip.dropoff, title: isTour.value ? tourName(trip.tour) : `${labelOf(trip.pickup)} to ${labelOf(trip.dropoff)}`,
    payment: paying.value ? 'online' : status.value === 'confirmed' ? 'after' : 'later',
  };
  // The team hears about the booking first, so leaving the payment page never loses it.
  const same = JSON.stringify([booking, trip]);
  if (sent !== same && !(await sendBooking(trip, booking))) { sending.value = false; failed.value = true; return; }
  if (!sent) {
    trackBookingSubmission({ type: trip.type, tourType: trip.tour, selectedTourLabel: tourName(trip.tour) });
    trackGoogleAdsBookingConversion();
  }
  sent = same;
  const url = booking.payment === 'online' ? await paymentPage(booking) : null;
  keepBooking(booking);
  if (url) { location.assign(url); return; }
  done.value = { booking, payment: booking.payment === 'online' ? 'off' : '' };
  sending.value = false;
  go('done');
}
// Coming back with the browser's back button must not leave the button stuck.
const shown = () => { sending.value = false; };
onMounted(() => addEventListener('pageshow', shown));
onUnmounted(() => { removeEventListener('pageshow', shown); stop?.abort(); });
</script>

<template>
  <div ref="root" class="flow">
    <form v-if="step === 'trip'" novalidate @submit.prevent="next">
      <component :is="heading" class="title" tabindex="-1">Your trip</component>

      <fieldset class="kind">
        <legend class="sr">What would you like to book?</legend>
        <label><input v-model="trip.type" type="radio" value="transfer" /><span>Transfer</span></label>
        <label><input v-model="trip.type" type="radio" value="tour" /><span>Island tour</span></label>
      </fieldset>
      <p v-if="trip.occasion" class="occasion">For: {{ trip.occasion }} <button type="button" class="link" @click="trip.occasion = ''">Remove</button></p>

      <div v-if="isTour" class="field">
        <label for="b-tour">Tour</label>
        <select id="b-tour" v-model="trip.tour" :aria-invalid="!!problems.tour" :aria-describedby="problems.tour ? 'b-tour-e' : null">
          <option value="">Choose a tour</option>
          <option v-for="(name, id) in TOUR_NAMES" :key="id" :value="id">{{ name }}</option>
        </select>
        <p v-if="problems.tour" id="b-tour-e" class="error">{{ problems.tour }}</p>
      </div>

      <template v-if="isTour && trip.tour === 'custom-tour'">
        <div class="field">
          <label for="b-hours">How long?</label>
          <select id="b-hours" v-model="trip.hours">
            <option value="">Suggest a length for me</option>
            <option v-for="h in 11" :key="h" :value="String(h + 1)">{{ h + 1 }} hours</option>
          </select>
        </div>
        <div class="field">
          <label for="b-place">Places you’d like to visit <small>optional</small></label>
          <div class="add">
            <input id="b-place" v-model="place" placeholder="Naoussa, Lefkes, Golden Beach" @keydown.enter.prevent="addPlace" @blur="addPlace" />
            <button type="button" class="btn line" @click="addPlace">Add</button>
          </div>
          <ul v-if="trip.places.length" class="places">
            <li v-for="(p, i) in trip.places" :key="p">{{ p }} <button type="button" :aria-label="`Remove ${p}`" @click="trip.places.splice(i, 1)">×</button></li>
          </ul>
        </div>
      </template>

      <PlaceField id="b-from" v-model="trip.pickup" label="Pickup" :error="problems.pickup" />
      <div v-if="arrivalLabel" class="field">
        <label for="b-arrival">{{ arrivalLabel }} <small>optional</small></label>
        <input id="b-arrival" v-model="trip.arrival" :placeholder="isAirport(trip.pickup) ? 'A3 622' : 'Blue Star Paros'" />
        <p class="tip">We track it and move your pickup if you’re delayed.</p>
      </div>
      <PlaceField v-if="!isTour" id="b-to" v-model="trip.dropoff" label="Drop-off" :error="problems.dropoff" />
      <div v-if="fixed && trip.pickup && trip.dropoff && trip.pickup !== trip.dropoff" class="price" role="status">
        <template v-if="trip.quote"><strong>€{{ trip.quote.price }}</strong> for {{ trip.quote.km }} km by road, for the whole car.</template>
        <template v-else-if="pricing">Working out your price…</template>
        <template v-else-if="unlocated">To see your price, pick your place from the suggestions or pin it on the map. You can also book now and we’ll send you the price.</template>
        <template v-else>We’ll send you the price for this trip.</template>
      </div>

      <div class="two">
        <div class="field"><label for="b-pax">Passengers</label><select id="b-pax" v-model.number="trip.passengers"><option v-for="n in 8" :key="n" :value="n">{{ n }}</option></select></div>
        <div v-if="!isTour" class="field"><label for="b-bags">Luggage</label><select id="b-bags" v-model.number="trip.luggage"><option v-for="n in 21" :key="n" :value="n - 1">{{ n - 1 }}</option></select></div>
      </div>

      <div class="two">
        <div class="field"><label for="b-name">First name</label><input id="b-name" v-model="trip.name" autocomplete="given-name" :aria-invalid="!!problems.name" :aria-describedby="problems.name ? 'b-name-e' : null" /><p v-if="problems.name" id="b-name-e" class="error">{{ problems.name }}</p></div>
        <div class="field"><label for="b-surname">Surname</label><input id="b-surname" v-model="trip.surname" autocomplete="family-name" :aria-invalid="!!problems.surname" :aria-describedby="problems.surname ? 'b-surname-e' : null" /><p v-if="problems.surname" id="b-surname-e" class="error">{{ problems.surname }}</p></div>
      </div>
      <div class="field"><label for="b-email">Email</label><input id="b-email" v-model="trip.email" type="email" autocomplete="email" :aria-invalid="!!problems.email" :aria-describedby="problems.email ? 'b-email-e' : null" /><p v-if="problems.email" id="b-email-e" class="error">{{ problems.email }}</p></div>
      <div class="field"><label for="b-phone">Phone or WhatsApp</label><input id="b-phone" v-model="trip.phone" type="tel" autocomplete="tel" placeholder="+30 694 000 0000" :aria-invalid="!!problems.phone" :aria-describedby="problems.phone ? 'b-phone-e' : null" /><p v-if="problems.phone" id="b-phone-e" class="error">{{ problems.phone }}</p></div>
      <div class="field"><label for="b-notes">Anything we should know? <small>optional</small></label><textarea id="b-notes" v-model="trip.notes" rows="3" maxlength="1000" placeholder="Child seat, accessibility, extra luggage" /></div>

      <button class="btn wide">Choose a time</button>
    </form>

    <BookingDone v-else-if="step === 'done'" :heading="heading" v-bind="done" />

    <form v-else novalidate @submit.prevent="send">
      <component :is="heading" class="title" tabindex="-1">When do you need us?</component>
      <p class="recap">
        <strong>{{ isTour ? tourName(trip.tour) : `${labelOf(trip.pickup)} to ${labelOf(trip.dropoff)}` }}</strong>
        <span v-if="trip.quote">€{{ trip.quote.price }}</span>
        <button type="button" class="link" @click="go('trip')">Edit trip</button>
      </p>

      <div>
        <div class="two when">
          <div class="field"><label for="b-date">Date</label><input id="b-date" v-model="trip.date" type="date" :min="today" :aria-invalid="!!whenError" aria-describedby="b-when" /></div>
          <div class="field"><label for="b-time">Pickup time on Paros</label><input id="b-time" v-model="trip.time" type="time" :aria-invalid="!!whenError" aria-describedby="b-when" /></div>
        </div>
        <p id="b-when" class="error" role="alert">{{ whenError }}</p>
      </div>

      <p v-if="status === 'request'" class="note" role="status"><strong>That’s less than 24 hours away.</strong> We’ll check that a car is free and answer you. Your ride isn’t confirmed until we do.</p>

      <fieldset v-if="canPay" class="pay">
        <legend>How would you like to pay?</legend>
        <label><input v-model="pay" type="radio" value="online" /><span>Pay €{{ trip.quote.price }} online now<small>By card, on Stripe’s secure page</small></span></label>
        <label><input v-model="pay" type="radio" value="after" /><span>Pay after the ride<small>€{{ trip.quote.price }}, to your driver</small></span></label>
      </fieldset>
      <p v-else-if="status === 'confirmed'">{{ isTour || !fixed ? 'We’ll agree the price with you before the day.' : 'We’ll send you the price before the ride.' }} You pay after the ride.</p>

      <button class="btn wide" :disabled="sending">{{ sending ? 'Sending…' : status === 'request' ? 'Send request' : paying ? `Book and pay €${trip.quote.price}` : 'Confirm booking' }}</button>
      <p v-if="failed" class="error" role="alert">Your booking didn’t go through. Try again, <a :href="WHATSAPP" target="_blank" rel="noopener noreferrer" @click="trackPhoneClick('booking', 'whatsapp')">message us on WhatsApp</a> or call <a :href="PHONE_HREF">{{ PHONE }}</a>.</p>
    </form>
  </div>
</template>

<style scoped>
.flow { scroll-margin-top: 100px; }
.title { font-size: clamp(2rem, 4vw, 3rem); outline: 0; padding-right: 70px; }
form, .flow > div { display: grid; gap: 20px; }
.kind { display: flex; gap: 24px; margin: 0; padding: 0; border: 0; }
.kind input { position: absolute; opacity: 0; }
.kind span { display: block; padding: 8px 0; font-size: 1.125rem; font-weight: 620; color: var(--quiet); border-bottom: 3px solid transparent; cursor: pointer; }
.kind input:checked + span { color: var(--deep); border-color: var(--gold); }
.kind input:focus-visible + span { outline: 3px solid var(--gold); outline-offset: 3px; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.when { align-items: end; }
.flow :deep(.field) { min-width: 0; }
.flow :deep(.field label) { display: block; margin-bottom: 6px; font-weight: 600; font-size: var(--t-s); }
.flow :deep(small) { font-size: .85em; font-weight: 400; color: var(--quiet); }
.flow :deep(.field :is(input, select, textarea)) {
  width: 100%; min-height: 50px; padding: 11px 14px; font-size: 1.0625rem; background: #fff; border: 1.5px solid #7f98a9; border-radius: 10px;
}
/* iOS gives native date and time boxes their own width, so they overlap in two columns. */
.flow :is(input[type='date'], input[type='time']) { display: block; min-width: 0; max-width: 100%; -webkit-appearance: none; appearance: none; }
.flow input::-webkit-date-and-time-value { text-align: left; }
.flow :deep([aria-invalid='true']) { border-color: #b3261e !important; }
.flow :deep(.error) { margin-top: 6px; font-size: .9375rem; font-weight: 560; color: #a3201a; }
.tip { margin-top: 6px; font-size: .9rem; color: var(--quiet); }
form > .tip { margin-top: -10px; }
.add { display: flex; gap: 10px; }
.places { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.places li { padding: 4px 4px 4px 12px; background: var(--sea); color: #fff; border-radius: 6px; }
.places button { background: none; border: 0; width: 32px; height: 32px; font-size: 1.2rem; }
.wide { width: 100%; }
.recap { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 18px; font-size: 1.1875rem; }
.price, .note { padding: 14px 18px; background: #fff; border-left: 5px solid var(--gold); border-radius: 4px 12px 12px 4px; }
.price strong { font-size: 1.5rem; }
.pay { display: grid; gap: 10px; margin: 0; padding: 0; border: 0; }
.pay legend { margin-bottom: 8px; font-weight: 600; }
.pay label { position: relative; display: block; cursor: pointer; }
.pay input { position: absolute; left: 18px; top: 50%; width: 20px; height: 20px; margin: -10px 0 0; accent-color: var(--sea); }
.pay span { display: block; padding: 13px 16px 13px 52px; font-weight: 600; background: #fff; border: 1.5px solid #7f98a9; border-radius: 10px; }
.pay input:checked + span { border-color: var(--sea); box-shadow: inset 0 0 0 1px var(--sea); }
.pay small { display: block; }
.error:empty { display: none; }
@media (max-width: 460px) { .two { gap: 14px; } }
@media (max-width: 350px) { .two { grid-template-columns: 1fr; } }
</style>
