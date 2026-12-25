<script setup>
import { nextTick, onUnmounted, ref, watch } from 'vue';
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
onUnmounted(destroy);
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
    <input v-if="mode === TYPE" ref="typed" class="sub" :value="modelValue" :aria-label="`${label}: address or hotel`" placeholder="Hotel, villa or address" @input="emit('update:modelValue', $event.target.value)" />
    <template v-if="mode === PIN">
      <div v-show="!mapError" ref="mapEl" class="map" />
      <p class="tip">{{ mapError ? 'The map couldn’t load. Choose “Type an address or hotel” instead.' : modelValue || 'Tap the map to drop your pin.' }}</p>
    </template>
    <p v-if="error" :id="`${id}-e`" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.sub { margin-top: 10px; }
.map { height: 260px; margin-top: 10px; border-radius: 10px; z-index: 0; }
.tip { margin-top: 6px; font-size: .9rem; color: var(--quiet); }
.map :deep(.pin) { border-radius: 50%; background: var(--gold); border: 5px solid var(--leather); }
</style>
