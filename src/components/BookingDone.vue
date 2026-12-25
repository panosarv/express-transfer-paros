<script setup>
import { computed, onMounted, ref } from 'vue';
import { paymentDone, paymentPage } from '../booking/send';
import { WHATSAPP } from '../data/site';

// payment: '' (nothing to pay online), 'off' (Stripe unavailable), 'none' (left Stripe) or a Stripe session id.
const props = defineProps({ booking: { type: Object, default: null }, payment: { type: String, default: '' }, heading: { type: String, default: 'h2' } });

const paid = ref(/^cs_/.test(props.payment) ? 'checking' : 'no');   // checking, yes, no, unknown
const opening = ref(false), noPage = ref(false);
const request = computed(() => props.booking?.status === 'request');
const title = computed(() => (request.value ? 'Request sent' : paid.value === 'yes' ? 'Booked and paid' : props.booking || paid.value !== 'no' ? 'You’re booked' : 'Your booking'));

onMounted(async () => {
  if (paid.value !== 'checking') return;
  const r = await paymentDone(props.payment);
  paid.value = r ? (r.paid ? 'yes' : 'no') : 'unknown';
});
async function payNow() {
  opening.value = true; noPage.value = false;
  const url = await paymentPage(props.booking);
  if (url) location.assign(url); else { noPage.value = true; opening.value = false; }
}
</script>

<template>
  <div class="done">
    <component :is="heading" class="title" tabindex="-1">{{ title }}</component>
    <dl v-if="booking">
      <div><dt>Trip</dt><dd>{{ booking.title }}</dd></div>
      <div><dt>Pickup time</dt><dd>{{ booking.when }}, Paros time</dd></div>
      <div v-if="booking.quote"><dt>Price</dt><dd>€{{ booking.quote.price }}, {{ booking.quote.km }} km by road</dd></div>
      <div><dt>Reference</dt><dd>{{ booking.reference }}</dd></div>
    </dl>

    <div role="status">
      <p v-if="request">We’ll check that a car is free and answer you by email or phone. Your ride isn’t confirmed until then.</p>
      <p v-else-if="paid === 'checking'">Checking your payment…</p>
      <p v-else-if="paid === 'yes'">Thank you, your payment went through. There’s nothing more to do.</p>
      <p v-else-if="paid === 'unknown'">We couldn’t check your payment just now. If Stripe showed it as complete, it is.</p>
      <template v-else-if="booking">
        <p v-if="payment === 'off'">Online payment isn’t available right now, so you can pay after the ride. Your booking is confirmed.</p>
        <p v-else-if="payment">You haven’t paid online, and that’s fine. Your booking is confirmed and you can pay after the ride.</p>
        <p v-else>{{ booking.quote ? `Pay your driver €${booking.quote.price} after the ride.` : 'We’ll send you the price before the day. You pay after the ride.' }}</p>
      </template>
      <p v-else>If you sent a booking, it reached us. You can pay after the ride.</p>
    </div>
    <button v-if="booking && payment && payment !== 'off' && paid === 'no' && !request" class="btn" :disabled="opening" @click="payNow">{{ opening ? 'Opening Stripe…' : `Pay €${booking.quote.price} online instead` }}</button>
    <p v-if="noPage" role="alert">Online payment isn’t available right now. You can pay after the ride.</p>
    <p>{{ request ? 'Need an answer fast?' : 'Save a screenshot of this page. To change or cancel,' }} <a :href="WHATSAPP" target="_blank" rel="noopener noreferrer">{{ request ? 'Message us on WhatsApp' : 'message us on WhatsApp' }}</a>{{ request ? '.' : ' with your reference.' }}</p>
  </div>
</template>

<style scoped>
.done { display: grid; gap: 20px; }
.title { font-size: clamp(2rem, 4vw, 3rem); outline: 0; padding-right: 70px; }
dl { margin: 0; padding: 6px 20px; background: #fff; border-radius: 12px; }
dl div { display: grid; grid-template-columns: 110px 1fr; gap: 12px; padding: 12px 0; }
dl div + div { border-top: 1px solid #d5e0e6; }
dt { color: var(--quiet); }
dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.btn { justify-self: start; }
</style>
