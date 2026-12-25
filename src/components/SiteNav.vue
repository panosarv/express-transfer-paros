<script setup>
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { openBooking } from '../booking/store';
import { PHONE, PHONE_HREF } from '../data/site';
import { trackPhoneClick } from '../utils/analytics';
import { photoUrl } from './Photo.vue';

const LINKS = [['/tours', 'Tours'], ['/services', 'Services'], ['/fleet', 'Fleet'], ['/about', 'About'], ['/reviews', 'Reviews']];
const open = ref(false);
const route = useRoute();
watch(() => route.fullPath, () => { open.value = false; });
</script>

<template>
  <header class="nav" @keydown.esc="open = false">
    <router-link to="/" class="logo"><img :src="photoUrl('logo')" alt="Express Transfer Paros, home" width="203" height="120" /></router-link>
    <nav id="menu" :class="{ open }" aria-label="Main">
      <router-link v-for="[to, label] in LINKS" :key="to" :to="to" @click="open = false">{{ label }}</router-link>
      <a class="tel" :href="PHONE_HREF" @click="trackPhoneClick('navbar', 'tel')">{{ PHONE }}</a>
    </nav>
    <button v-if="!route.meta.bare" class="btn book" @click="openBooking({}, 'navbar')">Book a ride</button>
    <button class="toggle" :aria-expanded="open" aria-controls="menu" @click="open = !open">{{ open ? 'Close' : 'Menu' }}</button>
  </header>
</template>

<style scoped>
.nav {
  position: sticky; top: 0; z-index: 40; height: var(--nav); padding-inline: var(--gutter);
  display: flex; align-items: center; gap: 28px; background: var(--leather); color: #fff;
}
.logo img { height: calc(var(--nav) - 14px); width: auto; }
nav { display: flex; align-items: center; gap: clamp(16px, 2.2vw, 34px); margin-left: auto; font-size: var(--t-s); }
nav a { text-decoration: none; padding: 10px 0; }
nav a:hover, nav a.router-link-active { color: var(--sign); }
.tel { font-weight: 600; white-space: nowrap; }
.book { min-height: 42px; padding: 8px 20px; font-size: var(--t-s); white-space: nowrap; }
.toggle { display: none; background: none; border: 0; padding: 10px 0; font-weight: 600; }
@media (max-width: 900px) {
  .nav { gap: 18px; }
  .book { display: none; } /* the bar at the bottom of the screen has it */
  .toggle { display: block; margin-left: auto; min-width: 48px; }
  nav {
    position: fixed; inset: var(--nav) 0 0; margin: 0; padding: 24px var(--gutter) 110px; background: var(--leather);
    flex-direction: column; align-items: flex-start; justify-content: center; gap: 4px; overflow: auto;
    font-size: clamp(2rem, 10vw, 3rem); font-weight: 640; letter-spacing: -.02em; line-height: 1.1;
    visibility: hidden; clip-path: inset(0 0 100% 0); transition: clip-path .45s var(--ease), visibility 0s .45s;
  }
  nav.open { visibility: visible; clip-path: inset(0); transition: clip-path .45s var(--ease); }
  .tel { font-size: 1.25rem; margin-top: 20px; color: var(--sign); letter-spacing: 0; }
}
</style>
