<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { bookingOpen } from '../booking/store';
import BookingFlow from './BookingFlow.vue';

const dialog = ref(null);
const step = ref('trip');
const sync = () => { if (bookingOpen.value && !dialog.value.open) dialog.value.showModal(); else if (!bookingOpen.value) dialog.value.close(); };
onMounted(sync);
watch(bookingOpen, sync);
const route = useRoute();
watch(() => route.fullPath, () => { bookingOpen.value = false; });
</script>

<template>
  <dialog ref="dialog" :class="step" aria-label="Book a ride" @close="bookingOpen = false" @click.self="bookingOpen = false">
    <div class="sheet">
      <button class="close link" @click="bookingOpen = false">Close</button>
      <!-- Kept while open only, so Cal reloads fresh times on the next visit. -->
      <BookingFlow v-if="bookingOpen" @step="step = $event" />
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  margin: 0 0 0 auto; padding: 0; border: 0; width: min(620px, 100%); max-width: none; height: 100dvh; max-height: none;
  background: var(--lime); color: var(--deep); border-radius: 28px 0 0 44px; overflow: auto; overscroll-behavior: contain;
  transition: width .4s var(--ease);
}
dialog.time { width: min(1040px, 100%); }
dialog[open] { animation: slide .4s var(--ease); }
dialog::backdrop { background: rgb(7 28 44 / .62); }
.sheet { position: relative; padding: clamp(22px, 4vw, 44px); min-height: 100%; }
.close { position: absolute; z-index: 1; right: clamp(22px, 4vw, 44px); top: clamp(20px, 3.4vw, 36px); }
@keyframes slide { from { transform: translateX(60px); opacity: 0; } }
@media (max-width: 640px) { dialog { border-radius: 0; } }
</style>
