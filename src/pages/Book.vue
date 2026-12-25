<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BookingFlow from '../components/BookingFlow.vue';
import BookingDone from '../components/BookingDone.vue';
import { lastBooking } from '../booking/send';

// Stripe sends people back here with ?payment=<session> after paying, or ?payment=none if they left.
const route = useRoute();
const payment = computed(() => String(route.query.payment || ''));
const booking = computed(() => (payment.value ? lastBooking() : null));
</script>

<template>
  <section class="wrap page"><BookingDone v-if="payment" heading="h1" :booking="booking" :payment="payment" /><BookingFlow v-else heading="h1" /></section>
</template>

<style scoped>
.page { max-width: 720px; padding-block: clamp(32px, 6vw, 80px); min-height: 80vh; }
</style>
