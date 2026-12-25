<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { PLACES, placeKeyFor } from '../../data/places';
import { knownKm } from '../../booking/price';
import { loadTerrain } from '../../hero/load-terrain';
import PlaceSign from '../PlaceSign.vue';
import { trip, openBooking } from '../../booking/store';

const root = ref(null);
const canvas = ref(null);
const live = ref(false);
const signs = ref([null, null]);
const LOCATIONS = Object.values(PLACES).map((p) => p.booking).filter(Boolean);
const withCurrent = (value) => computed(() => (value() && !LOCATIONS.includes(value()) ? [value(), ...LOCATIONS] : LOCATIONS));
const pickups = withCurrent(() => trip.pickup);
const dropoffs = withCurrent(() => trip.dropoff);

// The island shows the visitor's own route once both ends are known places.
const chosen = computed(() => {
  const [a, b] = [placeKeyFor(trip.pickup), placeKeyFor(trip.dropoff)];
  return a && b && a !== b ? [a, b] : null;
});
const route = computed(() => chosen.value || ['airport', 'naoussa']);
const km = computed(() => knownKm(...route.value.map((k) => PLACES[k].booking)));

let hero = null, cleanup = [], gone = false;

function measure() {
  const r = root.value.getBoundingClientRect();
  const nav = parseFloat(getComputedStyle(root.value).scrollMarginTop) || 0;
  return Math.min(1, Math.max(0, (nav - r.top) / Math.max(1, r.height - (innerHeight - nav))));
}

function onFrame({ p, marks }) {
  root.value?.style.setProperty('--p', p.toFixed(4));
  if (marks) signs.value.forEach((el, i) => {
    if (!el) return;
    el.style.left = `${marks[i][0] * 100}%`; el.style.top = `${marks[i][1] * 100}%`;
  });
}

const listen = (t, type, fn) => { t.addEventListener(type, fn, { passive: true }); cleanup.push(() => t.removeEventListener(type, fn)); };

async function start() {
  const small = innerWidth < 760;
  // Both downloads start together, ahead of the many van frames.
  const terrain = loadTerrain(small);
  terrain.catch(() => {}); // the scene deals with a failure when it gets there
  const { createHero } = await import('../../hero/scene.js');
  if (gone) return;
  const still = () => { live.value = false; root.value?.classList.add('still'); };
  try {
    hero = createHero(canvas.value, { small, terrain, onFrame, onReady: () => { live.value = true; }, onFail: still });
  } catch { return still(); } // no WebGL: keep the photo, headline and booking bar
  cleanup.push(() => hero.destroy());
  hero.setRoute(...route.value);
  hero.scroll(measure(), true);

  let lastY = scrollY, drip = 0;
  listen(window, 'scroll', () => {
    hero.scroll(measure());
    // Scrolling on a phone stirs the water too.
    const moved = Math.abs(scrollY - lastY); lastY = scrollY;
    if (small && (drip += moved) > 240) { drip = 0; hero.stir(0.15 + Math.random() * 0.7, 0.35 + Math.random() * 0.5, 0.28, true); }
  });
  const at = (e, f, fresh) => { const r = canvas.value.getBoundingClientRect(); hero.stir((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, f, fresh); };
  const view = canvas.value.parentElement;
  let inside = false;
  listen(view, 'pointermove', (e) => { if (e.pointerType === 'mouse') { at(e, 0.14, !inside); inside = true; } });
  listen(view, 'pointerleave', () => { inside = false; });
  listen(view, 'pointerdown', (e) => at(e, 0.7, true));
  listen(view, 'touchmove', (e) => at(e.touches[0], 0.16));

  const ro = new ResizeObserver(() => { hero.resize(); hero.scroll(measure()); });
  ro.observe(canvas.value);
  const io = new IntersectionObserver(([e]) => hero.show(e.isIntersecting));
  io.observe(root.value);
  cleanup.push(() => ro.disconnect(), () => io.disconnect());
}

watch(route, (r) => hero?.setRoute(...r));
onMounted(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || navigator.connection?.saveData) { root.value.classList.add('still'); return; }
  // Let the page itself finish first; the photo stands in until the scene is ready.
  if (document.readyState === 'complete') start();
  else listen(window, 'load', start);
});
onUnmounted(() => { gone = true; cleanup.forEach((f) => f()); });
</script>

<template>
  <section id="hero" ref="root" class="hero">
    <div class="stage">
      <div class="view">
        <picture>
          <source media="(max-width: 759px)" srcset="/hero/mobile/001.webp" />
          <img class="poster" src="/hero/desktop/001.webp" alt="Naoussa harbour seen through the side window of a van" fetchpriority="high" />
        </picture>
        <canvas ref="canvas" :class="{ live }" aria-hidden="true" />
        <div class="words">
          <h1>Paros, from the window seat</h1>
          <p>Private transfers and island tours with a local driver.</p>
        </div>
        <div class="later">
          <p class="display arrive">Arrive in style. Explore the Aegean.</p>
          <PlaceSign class="spot one" place="kolymbithres" />
          <PlaceSign class="spot two" place="santamaria" />
          <div class="isle">
            <p class="display">{{ chosen ? 'Your road across Paros' : 'We know every road' }}</p>
            <p>{{ PLACES[route[0]].name }} to {{ PLACES[route[1]].name }}, about {{ km }} km.</p>
          </div>
          <span v-for="(k, i) in route" :key="i" :ref="(el) => { signs[i] = el; }" class="mark" :class="{ last: i }"><PlaceSign :place="k" /></span>
        </div>
      </div>

      <form class="ask" @submit.prevent="openBooking({ type: 'transfer' }, 'hero')">
        <label>Where from?
          <select v-model="trip.pickup">
            <option value="">Choose a pickup</option>
            <option v-for="l in pickups" :key="l">{{ l }}</option>
          </select>
        </label>
        <label>Where to?
          <select v-model="trip.dropoff">
            <option value="">Choose a drop-off</option>
            <option v-for="l in dropoffs" :key="l">{{ l }}</option>
          </select>
        </label>
        <label class="pax">Passengers
          <select v-model.number="trip.passengers"><option v-for="n in 8" :key="n" :value="n">{{ n }}</option></select>
        </label>
        <button class="btn">Continue</button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.hero { --p: 0; height: 560vh; scroll-margin-top: var(--nav); background: var(--leather); }
.hero.still { height: auto; }
.stage { position: sticky; top: var(--nav); height: calc(100svh - var(--nav)); min-height: 520px; overflow: hidden; }
.view, .poster, canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.poster { object-fit: cover; }
canvas { opacity: 0; transition: opacity .4s; touch-action: pan-y; }
canvas.live { opacity: 1; }
.still canvas, .still .later { display: none; }
.view { overflow: hidden; }

.words {
  position: absolute; left: 21%; top: 19%; width: 60%;
  opacity: clamp(0, 1 - (var(--p) - .015) * 17, 1); translate: 0 calc(var(--p) * -240px);
}
h1 { font-size: var(--t-xl); max-width: 9.5em; }
.words p { margin-top: 20px; font-size: clamp(1.05rem, 1.5vw, 1.4rem); font-weight: 520; line-height: 1.4; }
.arrive {
  position: absolute; left: var(--gutter); top: 9%; font-size: var(--t-xl); max-width: 11em;
  opacity: clamp(0, min((var(--p) - .33) * 18, (.5 - var(--p)) * 28), 1);
}
.words, .later { pointer-events: none; }
.spot { position: absolute; left: var(--gutter); top: 9%; font-size: clamp(1.15rem, 2vw, 1.7rem); }
.one { opacity: clamp(0, min((var(--p) - .545) * 50, (.68 - var(--p)) * 40), 1); }
.two { opacity: clamp(0, min((var(--p) - .715) * 50, (.825 - var(--p)) * 40), 1); }
.isle { position: absolute; left: var(--gutter); top: 13%; width: min(30%, 440px); color: #fff; opacity: clamp(0, (var(--p) - .885) * 22, 1); }
.isle .display { font-size: var(--t-l); }
.isle p + p { margin-top: 18px; font-size: 1.1875rem; }
.mark { position: absolute; translate: 16px -125%; font-size: clamp(.85rem, 1.1vw, 1rem); opacity: clamp(0, (var(--p) - .885) * 40, 1); }
.mark:not(.last) { translate: 16px 25%; }
.mark.last { opacity: clamp(0, (var(--p) - .965) * 60, 1); }

.ask {
  position: absolute; left: 50%; bottom: clamp(20px, 4vh, 44px); translate: -50% 0; width: min(1080px, 100% - 2 * var(--gutter));
  display: grid; grid-template-columns: 1fr 1fr 120px auto; align-items: end; gap: 10px 22px;
  padding: 18px 20px 20px 28px; background: var(--lime); border-radius: 18px 16px 26px 34px;
}
label { font-size: .875rem; font-weight: 600; color: var(--quiet); min-width: 0; }
select {
  display: block; width: 100%; height: 44px; padding: 0 26px 0 0; border: 0; border-bottom: 2px solid var(--deep); border-radius: 0; appearance: none;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none' stroke='%23072c46' stroke-width='2'%3E%3Cpath d='m1 1 5 5 5-5'/%3E%3C/svg%3E") no-repeat right 4px center;
  color: var(--deep); font-size: 1.0625rem; font-weight: 600; text-overflow: ellipsis;
}

@media (max-width: 900px) {
  .stage { display: flex; flex-direction: column; min-height: 480px; }
  .view { position: relative; flex: 1; min-height: 0; }
  .poster { object-position: 21% 50%; }
  .words { left: 13%; right: 12px; width: auto; top: 17%; }
  h1 { font-size: clamp(2.2rem, 10.4vw, 4.4rem); }
  .words p { margin-top: 12px; }
  .arrive { font-size: clamp(2.2rem, 10.4vw, 4.4rem); left: 20px; right: 20px; top: 7%; }
  .spot { left: 20px; top: 6%; }
  .isle { left: 20px; right: 20px; top: 5%; width: auto; }
  .isle .display { font-size: clamp(1.7rem, 7.6vw, 3rem); }
  .isle p + p { margin-top: 6px; font-size: 1rem; }
  .mark { font-size: .8rem; }
  .mark.last { translate: -50% -135%; }
  .ask { position: static; translate: none; width: 100%; grid-template-columns: 1fr 104px; border-radius: 0; padding: 14px 20px 20px; }
  .ask label:nth-child(-n + 2) { grid-column: 1 / -1; }
  .pax { grid-column: 2; grid-row: 3; }
  .ask .btn { grid-column: 1; grid-row: 3; }
}
/* The smallest phones: keep the words clear of the island. */
@media (max-height: 640px) and (orientation: portrait) {
  .isle p + p { margin-top: 2px; font-size: .875rem; }
  .mark { font-size: .65rem; }
  .mark.last { translate: -85% -125%; }
}

/* A phone on its side: one slim booking row, the rest is picture. */
@media (max-height: 520px) and (orientation: landscape) {
  .stage { display: flex; flex-direction: column; min-height: 240px; }
  .view { position: relative; flex: 1; min-height: 0; }
  .words { left: 21%; top: 13%; width: 60%; }
  h1, .arrive { font-size: clamp(1.7rem, 10.5vh, 2.9rem); }
  .words p { margin-top: 8px; font-size: 1rem; }
  .arrive, .spot { left: 24px; top: 9%; }
  .isle { left: 24px; right: auto; top: 9%; width: 27%; }
  .isle .display { font-size: clamp(1.3rem, 7.5vh, 2rem); }
  .isle p + p { margin-top: 6px; font-size: .9375rem; }
  .mark { font-size: .7rem; }
  .mark.last { translate: 14px -40%; }
  .ask { position: static; translate: none; width: 100%; grid-template-columns: 1fr 1fr 84px auto; gap: 0 16px; border-radius: 0; padding: 8px 24px 10px; }
  .ask label:nth-child(-n + 2), .pax, .ask .btn { grid-column: auto; grid-row: auto; }
}
</style>
