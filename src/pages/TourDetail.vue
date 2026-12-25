<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { TOURS, tourById } from '../data/tours';
import { openBooking } from '../booking/store';
import Photo from '../components/Photo.vue';
import RouteMap from '../components/RouteMap.vue';

const route = useRoute();
const tour = computed(() => tourById(route.params.id));
const others = computed(() => TOURS.filter((t) => t.id !== tour.value?.id));
const places = computed(() => tour.value?.stops.map((s) => s.place) || []);
const active = ref(0), items = ref([]);
let raf = 0;
const track = () => {
  raf = 0;
  const y = innerHeight * (innerWidth < 900 ? 0.68 : 0.55);
  let best = 0;
  items.value.forEach((el, i) => { if (el && el.getBoundingClientRect().top < y) best = i; });
  active.value = best;
};
const queue = () => { raf ||= requestAnimationFrame(track); };
onMounted(() => addEventListener('scroll', queue, { passive: true }));
onUnmounted(() => { removeEventListener('scroll', queue); cancelAnimationFrame(raf); });
watch(() => route.params.id, () => { items.value = []; active.value = 0; });
</script>

<template>
  <article v-if="tour" :key="tour.id">
    <header class="wrap head">
      <div>
        <router-link class="link" to="/tours">All tours</router-link>
        <h1>{{ tour.title }}</h1>
        <p class="lead">{{ tour.line }}</p>
        <dl>
          <div><dt>Length</dt><dd>{{ tour.duration }}</dd></div>
          <div><dt>Price</dt><dd>{{ tour.price }}</dd></div>
        </dl>
        <button class="btn" @click="openBooking({ type: 'tour', tour: tour.id }, 'tour_page')">Book this tour</button>
      </div>
      <div class="window"><Photo :name="tour.photo" eager sizes="(max-width: 900px) 92vw, 55vw" /></div>
    </header>

    <section class="wrap about">
      <p>{{ tour.description }}</p>
      <div>
        <h2>What’s included</h2>
        <ul><li v-for="f in tour.features" :key="f">{{ f }}</li></ul>
      </div>
    </section>

    <section v-if="tour.stops.length" class="trip section">
      <div class="wrap cols">
        <div class="mapside"><RouteMap :stops="places" :active="active" /></div>
        <ol>
          <li v-for="(s, i) in tour.stops" :key="s.name" :ref="(el) => { items[i] = el; }">
            <div class="window"><Photo :name="s.photo" sizes="(max-width: 900px) 90vw, 38vw" /></div>
            <h3>{{ i + 1 }}. {{ s.name }}</h3>
            <p v-if="s.duration" class="time">{{ s.duration }}</p>
            <p>{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="wrap section more">
      <h2>More ways to see Paros</h2>
      <ul>
        <li v-for="t in others" :key="t.id"><router-link :to="`/tours/${t.id}`"><strong>{{ t.title }}</strong><span>{{ t.line }}</span><span>{{ t.duration }}</span></router-link></li>
      </ul>
    </section>
  </article>
  <section v-else class="wrap section">
    <h1>We don’t run that tour</h1>
    <p class="lead">It may have been renamed. <router-link to="/tours">See all tours</router-link>.</p>
  </section>
</template>

<style scoped>
.head { display: grid; grid-template-columns: 5fr 7fr; gap: clamp(28px, 5vw, 90px); align-items: center; padding-block: clamp(28px, 4vw, 64px); }
h1 { font-size: var(--t-xl); margin: 14px 0 18px; }
.lead { font-size: var(--t-m); line-height: 1.25; }
.head .window { aspect-ratio: 1.4; }
dl { display: flex; gap: 36px; margin: 28px 0; }
dt { font-size: .9rem; color: var(--quiet); }
dd { font-weight: 650; font-size: 1.125rem; }
.about { display: grid; grid-template-columns: 7fr 5fr; gap: clamp(28px, 6vw, 110px); padding-block: clamp(20px, 4vw, 60px) var(--gap); }
.about > p { font-size: 1.1875rem; line-height: 1.65; }
.about h2 { font-size: var(--t-m); margin-bottom: 14px; }
.about li { padding: 8px 0; border-top: 1px solid rgb(7 44 70 / .16); }
.trip { background: var(--sea); color: #fff; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(28px, 6vw, 110px); }
.mapside { position: sticky; top: calc(var(--nav) + 20px); align-self: start; width: min(100%, calc(100svh - var(--nav) - 40px)); }
ol { display: grid; gap: clamp(48px, 7vw, 96px); padding-bottom: 14vh; }
ol .window { aspect-ratio: 1.5; margin-bottom: 20px; }
ol p { margin-top: 10px; }
.time { color: var(--sign); font-weight: 650; }
.more ul { margin-top: 32px; }
.more a { display: grid; grid-template-columns: 1.2fr 2fr auto; gap: 4px 24px; padding: 20px 0; border-top: 2px solid rgb(7 44 70 / .14); text-decoration: none; }
.more a:hover { border-color: var(--gold); }
.more strong { font-size: 1.25rem; font-weight: 650; }
.more span { color: var(--quiet); }
@media (max-width: 900px) {
  .head, .about, .cols, .more a { grid-template-columns: 1fr; }
  .head .window { order: -1; }
  .mapside { top: var(--nav); z-index: 2; width: 100%; background: var(--sea); padding-block: 14px; box-shadow: 0 14px 14px -4px var(--sea); }
  .mapside > * { width: min(100%, 38svh); margin-inline: auto; }
}
</style>
