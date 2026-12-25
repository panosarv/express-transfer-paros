<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import map from '../data/map.json';
import { routeThrough } from '../data/route';
import PlaceSign from './PlaceSign.vue';

const props = defineProps({
  stops: { type: Array, required: true },   // place keys, in driving order
  active: { type: Number, default: 0 },
  pickable: { type: Array, default: null }, // place keys the visitor can add
});
const emit = defineEmits(['pick']);

const HUBS = ['port', 'naoussa', 'airport', 'golden'];
const roads = Object.entries(map.routes).filter(([k]) => HUBS.some((h) => k.split('-').includes(h)))
  .map(([, r]) => `M${r.d}`).join('');

const route = computed(() => routeThrough(props.stops));
const line = ref(null), van = ref(null);
let raf = 0, at = 0;

function place(t) {
  at = t;
  if (!line.value || !van.value || !route.value.d) return;
  const len = line.value.getTotalLength();
  const p = line.value.getPointAtLength(len * t);
  line.value.style.strokeDasharray = `${len * t} ${len}`;
  van.value.setAttribute('transform', `translate(${p.x} ${p.y})`);
}
function drive() {
  cancelAnimationFrame(raf);
  const from = at, to = route.value.stops[Math.min(props.active, props.stops.length - 1)] ?? 0;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return place(to);
  const time = 500 + Math.abs(to - from) * 2600, start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / time);
    place(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
onMounted(drive);
watch(() => props.active, drive, { flush: 'post' });
watch(() => props.stops.join(), () => { if (!props.pickable) at = 0; place(at); drive(); }, { flush: 'post' });
onUnmounted(() => cancelAnimationFrame(raf));

const shown = computed(() => props.stops[props.active]);
const pos = (k) => map.points[k];
</script>

<template>
  <div class="map">
    <svg :viewBox="`0 0 ${map.width} ${map.height}`" role="img" :aria-label="stops.length ? 'Map of Paros with the tour route' : 'Map of Paros'">
      <path v-for="(d, k) in map.coast" :key="k" class="coast" :d="d" />
      <path class="roads" :d="roads" />
      <path v-if="route.d" class="ahead" :d="route.d" />
      <path v-if="route.d" ref="line" class="line" :d="route.d" />
      <g v-for="k in pickable?.filter((p) => !stops.includes(p))" :key="k" class="pick" @click="emit('pick', k)">
        <circle :cx="pos(k)[0]" :cy="pos(k)[1]" r="30" fill="transparent" />
        <circle :cx="pos(k)[0]" :cy="pos(k)[1]" r="11" />
      </g>
      <g v-for="(k, i) in stops" :key="k + i" class="stop" :class="{ past: i <= active }">
        <circle :cx="pos(k)[0]" :cy="pos(k)[1]" r="20" />
        <text :x="pos(k)[0]" :y="pos(k)[1] + 8">{{ i + 1 }}</text>
      </g>
      <g v-show="route.d" ref="van"><circle class="van" r="11" /></g>
    </svg>
    <PlaceSign v-if="shown" :key="shown" :place="shown" class="label"
      :class="{ left: pos(shown)[0] > 640 }" :style="{ left: `${pos(shown)[0] / map.width * 100}%`, top: `${pos(shown)[1] / map.height * 100}%` }" />
  </div>
</template>

<style scoped>
.map { position: relative; }
svg { width: 100%; height: auto; overflow: visible; }
.coast { fill: var(--lime); }
.roads { fill: none; stroke: #c3d3dd; stroke-width: 3; stroke-linejoin: round; }
.ahead { fill: none; stroke: var(--sea); stroke-width: 4; stroke-dasharray: 2 12; stroke-linecap: round; opacity: .7; }
.line { fill: none; stroke: #c98f2e; stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 0 99999; }
.stop circle { fill: #fff; stroke: var(--sea); stroke-width: 4; transition: fill .3s; }
.stop text { text-anchor: middle; font-size: 23px; font-weight: 700; fill: var(--deep); }
.stop.past circle { fill: var(--sign); }
.van { fill: var(--leather); stroke: #fff; stroke-width: 4; }
.pick { cursor: pointer; }
.pick circle:last-child { fill: var(--sea); transition: r .2s; }
.pick:hover circle:last-child { r: 16px; }
.label { position: absolute; translate: 24px -130%; animation: sign .3s var(--ease); font-size: clamp(.85rem, 1.2vw, 1.05rem); pointer-events: none; }
.label.left { translate: calc(-100% - 24px) -130%; }
@media (max-width: 900px) {
  .stop circle { r: 31px; }
  .stop text { font-size: 38px; transform: translateY(5px); }
  .van { r: 17px; }
}
@keyframes sign { from { opacity: 0; scale: .92; } }
</style>
