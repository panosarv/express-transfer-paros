<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { TOURS } from '../../data/tours';
import { PLACES } from '../../data/places';
import { openBooking } from '../../booking/store';
import RouteMap from '../RouteMap.vue';
import Photo from '../Photo.vue';

const id = ref(TOURS[0].id);
const tour = computed(() => TOURS.find((t) => t.id === id.value));
const custom = computed(() => id.value === 'custom-tour');
const picked = ref([]);
const stops = computed(() => (custom.value ? picked.value : tour.value.stops.map((s) => s.place)));
const active = ref(0);
const items = ref([]);
const CHOICES = Object.keys(PLACES).filter((k) => !['airport', 'port', 'pounta'].includes(k));

function toggle(k) {
  picked.value = picked.value.includes(k) ? picked.value.filter((p) => p !== k) : [...picked.value, k];
  active.value = Math.max(0, picked.value.length - 1);
}
function choose(next) { id.value = next; active.value = next === 'custom-tour' ? Math.max(0, picked.value.length - 1) : 0; }

// The stop nearest the reading line is where the van is.
let raf = 0;
function track() {
  raf = 0;
  if (custom.value || !items.value.length) return;
  const lineY = innerHeight * (innerWidth < 900 ? 0.72 : 0.5);
  let best = 0;
  items.value.forEach((el, i) => { if (el && el.getBoundingClientRect().top < lineY) best = i; });
  active.value = best;
}
const queue = () => { raf ||= requestAnimationFrame(track); };
onMounted(() => addEventListener('scroll', queue, { passive: true }));
onUnmounted(() => { removeEventListener('scroll', queue); cancelAnimationFrame(raf); });
watch(id, async () => { items.value = []; await nextTick(); track(); });

function book() {
  const places = custom.value ? picked.value.map((k) => PLACES[k].name) : [];
  openBooking({ type: 'tour', tour: id.value, places }, 'tours');
}
</script>

<template>
  <section id="tours" class="tours section">
    <div class="wrap">
      <h2>Pick a tour, follow the road</h2>
      <div class="tabs" role="group" aria-label="Tours">
        <button v-for="t in TOURS" :key="t.id" :aria-pressed="t.id === id" @click="choose(t.id)">{{ t.title }}</button>
      </div>
      <div class="cols">
        <div class="mapside"><RouteMap :stops="stops" :active="active" :pickable="custom ? CHOICES : null" @pick="toggle" /></div>
        <div class="detail">
          <p class="lead">{{ tour.line }}</p>
          <dl>
            <div><dt>Length</dt><dd>{{ tour.duration }}</dd></div>
            <div><dt>Price</dt><dd>{{ tour.price }}</dd></div>
          </dl>
          <div class="acts">
            <button class="btn" @click="book">Book this tour</button>
            <router-link class="btn line" :to="`/tours/${tour.id}`">{{ custom ? 'About custom tours' : 'See full itinerary' }}</router-link>
          </div>

          <template v-if="custom">
            <p class="hint">Add places here or on the map and we’ll draw your route.</p>
            <div class="choices">
              <button v-for="k in CHOICES" :key="k" :aria-pressed="picked.includes(k)" @click="toggle(k)">{{ PLACES[k].name }}</button>
            </div>
            <button v-if="picked.length" class="link" @click="picked = []; active = 0">Clear route</button>
          </template>
          <ol v-else>
            <li v-for="(s, i) in tour.stops" :key="tour.id + s.name" :ref="(el) => { items[i] = el; }" :class="{ on: i === active }">
              <div class="window"><Photo :name="s.photo" sizes="(max-width: 900px) 40vw, 300px" /></div>
              <div><h3>{{ i + 1 }}. {{ s.name }}</h3><p v-if="s.duration">{{ s.duration }}</p></div>
            </li>
          </ol>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tours { background: var(--sea); color: #fff; }
.tabs { display: flex; flex-wrap: wrap; gap: 4px 28px; margin: 32px 0 20px; }
.tabs button { background: none; border: 0; padding: 10px 0; font-size: 1.125rem; font-weight: 600; color: #d3e4ef; border-bottom: 3px solid transparent; }
.tabs button:hover { color: #fff; }
.tabs [aria-pressed='true'] { color: var(--sign); border-color: var(--sign); }
.cols { display: grid; grid-template-columns: 7fr 5fr; gap: clamp(28px, 5vw, 90px); }
.mapside { position: sticky; top: calc(var(--nav) + 20px); align-self: start; width: min(100%, calc(100svh - var(--nav) - 40px)); justify-self: center; }
.detail { padding-top: clamp(20px, 9vh, 90px); }
.lead { font-size: var(--t-m); font-weight: 560; line-height: 1.2; }
dl { display: flex; gap: 36px; margin: 24px 0; }
dt { font-size: .9rem; color: #d3e4ef; }
dd { font-weight: 650; font-size: 1.125rem; }
.acts { display: flex; flex-wrap: wrap; gap: 12px; }
ol { margin-top: 56px; padding-bottom: 12vh; }
li { display: grid; grid-template-columns: 46% 1fr; gap: 24px; align-items: center; padding-block: 18px; }
li .window { aspect-ratio: 1.4; transition: scale .5s var(--ease); scale: .9; transform-origin: left; }
li.on .window { scale: 1; }
li h3 { font-size: 1.3rem; }
li p { margin-top: 6px; color: #d3e4ef; }
.hint { margin-top: 48px; font-size: 1.125rem; }
.choices { display: flex; flex-wrap: wrap; gap: 10px; margin: 18px 0; }
.choices button { min-height: 44px; padding: 8px 16px; border: 1.5px solid #fff; border-radius: 6px; background: transparent; font-weight: 600; }
.choices button:hover { background: rgb(255 255 255 / .12); }
.choices [aria-pressed='true'] { background: var(--sign); color: var(--deep); border-color: var(--sign); }
@media (max-width: 900px) {
  .tabs { flex-wrap: nowrap; overflow-x: auto; margin-inline: calc(var(--gutter) * -1); padding-inline: var(--gutter); scrollbar-width: none; }
  .tabs button { white-space: nowrap; }
  .cols { grid-template-columns: 1fr; gap: 0; }
  .mapside { top: var(--nav); z-index: 2; width: 100%; background: var(--sea); padding-block: 14px; box-shadow: 0 14px 14px -4px var(--sea); }
  .mapside > * { width: min(100%, 42svh); margin-inline: auto; }
  .detail { padding-top: 28px; }
  ol { margin-top: 28px; }
  li { gap: 16px; padding-block: 12px; }
}
</style>
