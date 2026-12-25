<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { trip } from '../booking/store';
import { formspreePayload, isAirport, isPort, tripProblems } from '../booking/trip';
import { calConfig, calTarget, mountCal } from '../booking/cal';
import { CAL_ORIGIN, CAL_USERNAME, FORMSPREE, WHATSAPP } from '../data/site';
import { TOUR_NAMES, tourName } from '../data/tour-names';
import { placeKeyFor } from '../data/places';
import { routeBetween } from '../data/route';
import { trackBookingSubmission, trackGoogleAdsBookingConversion, trackPhoneClick } from '../utils/analytics';
import PlaceField from './PlaceField.vue';

defineProps({ heading: { type: String, default: 'h2' } });
const emit = defineEmits(['step']);

const step = ref('trip');            // trip → time
const calState = ref('idle');        // idle, loading, ready, booked, failed
const tried = ref(false);
const root = ref(null), calBox = ref(null), form = ref(null);
const sending = ref(false), whenError = ref('');
const place = ref('');
let stopCal = () => {};

const isTour = computed(() => trip.type === 'tour');
const problems = computed(() => (tried.value ? tripProblems(trip) : {}));
const target = computed(() => calTarget(trip, CAL_USERNAME));
const usesCal = computed(() => target.value && calState.value !== 'failed');
const arrivalLabel = computed(() => (isAirport(trip.pickup) ? 'Flight number' : isPort(trip.pickup) ? 'Ferry name or number' : ''));
const km = computed(() => {
  const [a, b] = [placeKeyFor(trip.pickup), placeKeyFor(trip.dropoff)];
  return !isTour.value && a && b && a !== b ? routeBetween(a, b)?.km : 0;
});
const payload = computed(() => formspreePayload(trip));
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

watch(arrivalLabel, (l) => { if (!l) trip.arrival = ''; });
watch([step, usesCal], () => emit('step', step.value === 'time' && usesCal.value ? 'time' : 'trip'));
onMounted(() => emit('step', 'trip'));
onUnmounted(() => stopCal());

function addPlace() {
  const v = place.value.trim();
  if (v && !trip.places.includes(v)) trip.places.push(v);
  place.value = '';
}

const top = () => { root.value.scrollIntoView({ block: 'start' }); root.value.querySelector('.title').focus({ preventScroll: true }); };

async function next() {
  tried.value = true;
  await nextTick();
  if (Object.keys(tripProblems(trip)).length) { root.value.querySelector('[aria-invalid="true"]')?.focus(); return; }
  step.value = 'time';
  await nextTick();
  top();
  if (target.value) startCal(); 
}

async function startCal() {
  calState.value = 'loading';
  await nextTick();
  stopCal = mountCal(calBox.value, {
    origin: CAL_ORIGIN, calLink: target.value, config: calConfig(trip),
    onReady: () => { calState.value = 'ready'; },
    onFail: () => { calState.value = 'failed'; stopCal(); },
    onBooked: () => { calState.value = 'booked'; track(); trackGoogleAdsBookingConversion(); },
  });
}
function back() { stopCal(); calState.value = 'idle'; step.value = 'trip'; nextTick(top); }
function useForm() { stopCal(); calState.value = 'failed'; }

const track = () => trackBookingSubmission({ type: trip.type, tourType: trip.tour, selectedTourLabel: tourName(trip.tour) });

function send() {
  whenError.value = !trip.date || !trip.time ? 'Choose a date and a time.' : trip.date < today ? 'Choose a date from today onwards.' : '';
  if (whenError.value || sending.value) return;
  sending.value = true;
  track();
  // A native submit, so Formspree can show its own spam check if it needs one.
  trackGoogleAdsBookingConversion(() => form.value.submit());
}
// Coming back from Formspree with the browser's back button must not leave the button stuck.
const shown = () => { sending.value = false; };
onMounted(() => addEventListener('pageshow', shown));
onUnmounted(() => removeEventListener('pageshow', shown));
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
      <p v-if="km" class="tip">About {{ km }} km by road.</p>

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

    <div v-else>
      <component :is="heading" class="title" tabindex="-1">{{ calState === 'booked' ? 'Request sent' : 'Choose a time' }}</component>
      <p class="recap">
        <strong>{{ isTour ? tourName(trip.tour) : `${trip.pickup} to ${trip.dropoff}` }}</strong>
        <button v-if="calState !== 'booked'" class="link" @click="back">Edit trip</button>
      </p>
      <p role="status">{{ calState === 'booked' ? 'We’ll confirm your booking by email. Nothing more to do for now.' : 'Times are requests. We confirm each one by email.' }}</p>

      <template v-if="usesCal">
        <p v-if="calState === 'loading'" class="wait">Loading available times…</p>
        <div ref="calBox" class="cal" />
        <p v-if="calState !== 'booked'">No time that suits? <button class="link" @click="useForm">Ask for another time</button></p>
      </template>

      <form v-else ref="form" class="when" method="POST" :action="FORMSPREE" novalidate @submit.prevent="send">
        <input v-for="(v, k) in payload" :key="k" type="hidden" :name="k" :value="v" />
        <div class="two">
          <div class="field"><label for="b-date">Date</label><input id="b-date" v-model="trip.date" type="date" :min="today" :aria-invalid="!!whenError" aria-describedby="b-when" /></div>
          <div class="field"><label for="b-time">Time</label><input id="b-time" v-model="trip.time" type="time" :aria-invalid="!!whenError" aria-describedby="b-when" /></div>
        </div>
        <p id="b-when" class="error" role="alert">{{ whenError }}</p>
        <button class="btn wide" :disabled="sending">{{ sending ? 'Sending request…' : 'Send request' }}</button>
        <p>Need an answer fast? <a :href="WHATSAPP" target="_blank" rel="noopener noreferrer" @click="trackPhoneClick('booking', 'whatsapp')">Message us on WhatsApp</a>.</p>
      </form>
    </div>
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
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.flow :deep(.field) { min-width: 0; }
.flow :deep(.field label) { display: block; margin-bottom: 6px; font-weight: 600; font-size: var(--t-s); }
.flow :deep(small) { font-size: .85em; font-weight: 400; color: var(--quiet); }
.flow :deep(.field :is(input, select, textarea)) {
  width: 100%; min-height: 50px; padding: 11px 14px; font-size: 1.0625rem; background: #fff; border: 1.5px solid #7f98a9; border-radius: 10px;
}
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
.cal { min-height: 460px; overflow: auto; }
.when { max-width: 560px; margin-top: 8px; }
.error:empty { display: none; }
@media (max-width: 460px) { .two { gap: 14px; } }
</style>
