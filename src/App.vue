<script setup>
import { defineAsyncComponent, ref, watch } from 'vue';
import SiteNav from './components/SiteNav.vue';
import SiteFooter from './components/SiteFooter.vue';
import StickyBar from './components/StickyBar.vue';
import { bookingOpen } from './booking/store';

const BookingDialog = defineAsyncComponent(() => import('./components/BookingDialog.vue'));
const wanted = ref(false);
watch(bookingOpen, (open) => { if (open) wanted.value = true; });
</script>

<template>
  <a class="skip" href="#main">Skip to content</a>
  <SiteNav />
  <main id="main" tabindex="-1"><router-view /></main>
  <SiteFooter />
  <StickyBar v-if="!$route.meta.bare" />
  <BookingDialog v-if="wanted" />
</template>

<style>
.skip { position: fixed; z-index: 60; top: 8px; left: 8px; padding: 10px 16px; background: var(--gold); transform: translateY(-200%); }
.skip:focus { transform: none; }
main { outline: 0; }
</style>
