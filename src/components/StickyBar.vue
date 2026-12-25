<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { openBooking } from '../booking/store';
import { PHONE_HREF, WHATSAPP } from '../data/site';
import { trackPhoneClick } from '../utils/analytics';

// Appears once the visitor is past the first screen, where the booking bar is.
const shown = ref(false);
const check = () => {
  const hero = document.getElementById('hero');
  shown.value = hero ? hero.getBoundingClientRect().bottom < innerHeight * 0.6 : scrollY > 200;
};
onMounted(() => { addEventListener('scroll', check, { passive: true }); check(); });
onUnmounted(() => removeEventListener('scroll', check));
</script>

<template>
  <div class="bar" :class="{ shown }" :inert="!shown">
    <button class="btn" @click="openBooking({}, 'sticky_bar')">Book a ride</button>
    <a :href="WHATSAPP" target="_blank" rel="noopener noreferrer" @click="trackPhoneClick('sticky_bar', 'whatsapp')">WhatsApp</a>
    <a :href="PHONE_HREF" @click="trackPhoneClick('sticky_bar', 'tel')">Call</a>
  </div>
</template>

<style scoped>
.bar { display: none; }
@media (max-width: 900px) {
  /* Leaves the bottom-right corner free for the chat button. */
  .bar {
    position: fixed; z-index: 30; left: 14px; right: 92px; bottom: max(14px, env(safe-area-inset-bottom)); display: flex; align-items: center;
    padding: 5px; gap: 2px; background: var(--leather); color: #fff; border-radius: 16px 14px 20px 24px;
    transform: translateY(160%); transition: transform .4s var(--ease);
  }
  .shown { transform: none; }
  .btn { flex: 1; min-height: 46px; padding: 6px 10px; font-size: var(--t-s); white-space: nowrap; }
  a { padding: 11px 10px; font-size: var(--t-s); font-weight: 600; text-decoration: none; }
}
</style>
