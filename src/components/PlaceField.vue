<script setup>
import { nextTick, onUnmounted, ref, watch } from 'vue';
import { labelOf, placeAt, positionOf } from '../booking/price';
import { PLACES } from '../data/places';

const props = defineProps({ modelValue: { type: String, default: '' }, id: { type: String, required: true }, label: { type: String, required: true }, error: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);

const LOCATIONS = Object.values(PLACES).map((p) => p.booking).filter(Boolean);
const TYPE = '__type', PIN = '__pin';
const modeOf = (v) => (!v || LOCATIONS.includes(v) ? v : v.startsWith('Map pin') ? PIN : TYPE);
const mode = ref(modeOf(props.modelValue));
const mapEl = ref(null), typed = ref(null), mapError = ref(false);
let map;

watch(() => props.modelValue, (v) => { if (v && modeOf(v) !== mode.value) mode.value = modeOf(v); });

// Suggestions while typing. Choosing one stores its position, which is what the price needs.
const found = ref([]), active = ref(-1), searched = ref(false);
let wait, asking;
const close = () => { found.value = []; active.value = -1; };
function type(text) {
  emit('update:modelValue', text);
  clearTimeout(wait); asking?.abort(); close(); searched.value = false;
  if (text.trim().length < 3) return;
  wait = setTimeout(async () => {
    asking = new AbortController();
    try {
      const r = await fetch(`/api/places?${new URLSearchParams({ q: text.trim() })}`, { signal: asking.signal });
      if (r.ok) { found.value = await r.json(); searched.value = true; }
    } catch { /* typing on, or no connection: the typed text still works */ }
  }, 300);
}
function pick(p) { clearTimeout(wait); asking?.abort(); emit('update:modelValue', placeAt(p.name, p.lat, p.lng)); searched.value = false; close(); }
function key(e) {
  if (!found.value.length) return;
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = found.value.length;
  if (step) { active.value = (active.value + step + n + (active.value < 0 && step < 0 ? 1 : 0)) % n; e.preventDefault(); }
  else if (e.key === 'Enter' && active.value >= 0) { pick(found.value[active.value]); e.preventDefault(); }
  else if (e.key === 'Escape') { close(); e.preventDefault(); e.stopPropagation(); }
}

async function change(e) {
  const v = e.target.value;
  mode.value = v;
  destroy();
  emit('update:modelValue', v === TYPE || v === PIN ? '' : v);
  await nextTick();
  if (v === TYPE) typed.value?.focus();
  if (v === PIN) openMap();
}

async function openMap() {
  mapError.value = false;
  try {
    const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
    if (!mapEl.value || map) return;
    const saved = props.modelValue.match(/(-?[\d.]+), (-?[\d.]+)/);
    const start = saved ? [+saved[1], +saved[2]] : [37.06, 25.19];
    map = L.map(mapEl.value).setView(start, saved ? 14 : 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
    const icon = L.divIcon({ className: 'pin', iconSize: [26, 26], iconAnchor: [13, 13] });
    let marker;
    const set = (p) => {
      if (marker) marker.setLatLng(p);
      else { marker = L.marker(p, { icon, draggable: true, keyboard: true, alt: 'Your location' }).addTo(map); marker.on('dragend', () => set(marker.getLatLng())); }
      emit('update:modelValue', `Map pin ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`);
    };
    if (saved) set(L.latLng(start));
    map.on('click', (e) => set(e.latlng));
  } catch { mapError.value = true; }
}
function destroy() { map?.remove(); map = null; }
if (mode.value === PIN) nextTick(openMap);
onUnmounted(() => { destroy(); clearTimeout(wait); asking?.abort(); });
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <select :id="id" :value="mode" :aria-invalid="!!error" :aria-describedby="error ? `${id}-e` : null" @change="change">
      <option value="">Choose a place</option>
      <option v-for="l in LOCATIONS" :key="l" :value="l">{{ l }}</option>
      <option :value="TYPE">Type an address or hotel</option>
      <option :value="PIN">Pin it on a map</option>
    </select>
    <div v-if="mode === TYPE" class="search">
      <input ref="typed" class="sub" :value="labelOf(modelValue)" :aria-label="`${label}: address or hotel`" placeholder="Hotel, villa or address" autocomplete="off" role="combobox" aria-autocomplete="list" :aria-expanded="!!found.length" :aria-controls="`${id}-list`" :aria-activedescendant="active >= 0 ? `${id}-o${active}` : null" @input="type($event.target.value)" @keydown="key" @blur="close" />
      <ul v-show="found.length" :id="`${id}-list`" role="listbox" :aria-label="`${label} suggestions`">
        <li v-for="(p, i) in found" :id="`${id}-o${i}`" :key="i" role="option" :aria-selected="i === active" @pointerdown.prevent @click="pick(p)">{{ p.name }}<small>{{ p.area }}</small></li>
      </ul>
      <p class="tip" role="status">{{ positionOf(modelValue) ? 'Found on the map.' : searched && !found.length ? 'No match on Paros. Keep typing, or choose “Pin it on a map”.' : '' }}</p>
      <p class="tip">Search by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a></p>
    </div>
    <template v-if="mode === PIN">
      <div v-show="!mapError" ref="mapEl" class="map" />
      <p class="tip">{{ mapError ? 'The map couldn’t load. Choose “Type an address or hotel” instead.' : modelValue || 'Tap the map to drop your pin.' }}</p>
    </template>
    <p v-if="error" :id="`${id}-e`" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.sub { margin-top: 10px; }
.search { position: relative; }
ul { position: absolute; z-index: 5; inset: 64px 0 auto; margin: 0; padding: 6px; list-style: none; background: #fff; border: 1.5px solid #7f98a9; border-radius: 10px; box-shadow: 0 12px 30px rgb(7 44 70 / .18); }
li { padding: 9px 10px; border-radius: 6px; cursor: pointer; font-weight: 600; }
li:is(:hover, [aria-selected='true']) { background: #dcebf2; }
li small { display: block; }
.tip:empty { display: none; }
.map { height: 260px; margin-top: 10px; border-radius: 10px; z-index: 0; }
.tip { margin-top: 6px; font-size: .9rem; color: var(--quiet); }
.map :deep(.pin) { border-radius: 50%; background: var(--gold); border: 5px solid var(--leather); }
</style>
