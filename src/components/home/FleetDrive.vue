<script setup>
import { VEHICLES } from '../../data/site';
import { photoUrl } from '../Photo.vue';
defineProps({ heading: { type: String, default: 'h2' } });
</script>

<template>
  <section id="fleet" class="section fleet">
    <div class="wrap top">
      <component :is="heading" class="title">Two cars, kept immaculate</component>
      <p>Every vehicle is clean, air-conditioned and driven by a professional local chauffeur.</p>
    </div>
    <article v-for="v in VEHICLES" :key="v.id" :class="v.id">
      <div class="wrap row">
        <div class="text">
          <h3>{{ v.name }}</h3>
          <p class="seats">{{ v.seats }}</p>
          <p>Best for {{ v.ideal.toLowerCase() }}.</p>
          <ul><li v-for="f in v.features" :key="f">{{ f }}</li></ul>
        </div>
        <div class="car"><img :src="photoUrl(v.cutout)" :alt="`${v.name}, side view`" loading="lazy" /></div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.fleet { overflow-x: clip; }
.title { font-size: var(--t-l); }
.top p { margin-top: 20px; font-size: 1.1875rem; color: var(--quiet); }
article { margin-top: clamp(40px, 6vw, 90px); }
.row { display: grid; grid-template-columns: 1fr 2fr; gap: clamp(28px, 5vw, 90px); align-items: end; }
.scala .car { padding-left: 18%; }
/* The road the cars arrive on runs off the right edge of the page. */
.car { position: relative; }
.car::after { content: ''; position: absolute; z-index: -1; left: 0; right: -100vw; bottom: 3px; height: 5px; border-radius: 3px; background: var(--gold); }
.car img { width: 100%; height: auto; }
.seats { font-size: 1.25rem; font-weight: 650; margin-top: 10px; }
.text p:not(.seats) { color: var(--quiet); }
ul { margin-top: 16px; }
li { padding: 7px 0; border-top: 1px solid rgb(7 44 70 / .16); }
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .car img { animation: arrive linear both; animation-timeline: view(); animation-range: entry 0% cover 34%; }
  }
}
@keyframes arrive { from { transform: translateX(80vw); } }
@media (max-width: 900px) {
  .row { grid-template-columns: 1fr; }
  .car { order: -1; }
  .scala .car { padding-left: 0; }
}
</style>
