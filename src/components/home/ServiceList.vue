<script setup>
import { ref } from 'vue';
import { SERVICES } from '../../data/site';
import { openBooking } from '../../booking/store';
import Photo from '../Photo.vue';

const active = ref(0);
</script>

<template>
  <section id="services" class="section wrap services">
    <div class="side">
      <h2>Wherever you’re headed on the island</h2>
      <div class="window" aria-hidden="true">
        <Photo v-for="(s, i) in SERVICES" :key="s.id" :name="s.photo" :class="{ on: i === active }" sizes="(max-width: 900px) 1px, 42vw" />
      </div>
    </div>
    <ul>
      <li v-for="(s, i) in SERVICES" :key="s.id" :class="{ on: i === active }" @pointerenter="active = i" @focusin="active = i">
        <div class="window thumb" aria-hidden="true"><Photo :name="s.photo" sizes="110px" /></div>
        <div>
          <h3>{{ s.name }}</h3>
          <p>{{ s.text }}</p>
          <button class="link" @click="openBooking({ tour: '', ...s.trip }, `service_${s.id}`)">Book<span class="sr"> {{ s.name.toLowerCase() }}</span></button>
        </div>
        <p class="price"><strong>{{ s.price }}</strong>{{ s.time }}</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.services { display: grid; grid-template-columns: 5fr 6fr; gap: clamp(32px, 6vw, 110px); }
.side { position: sticky; top: calc(var(--nav) + 40px); align-self: start; }
.side .window { position: relative; aspect-ratio: 1.45; margin-top: 44px; }
.side img { position: absolute; inset: 0; opacity: 0; scale: 1.06; transition: opacity .5s, scale 1.2s var(--ease); }
.side img.on { opacity: 1; scale: 1; }
li { display: grid; grid-template-columns: 1fr auto; gap: 8px 28px; padding-block: 28px; border-top: 2px solid rgb(7 44 70 / .14); transition: border-color .3s; }
li.on { border-color: var(--gold); }
li p { margin-top: 8px; color: var(--quiet); }
.price { text-align: right; margin: 0; white-space: nowrap; }
.price strong { display: block; font-size: 1.25rem; color: var(--deep); font-weight: 650; }
.thumb { display: none; }
.link { margin-top: 8px; }
@media (max-width: 900px) {
  .services { grid-template-columns: 1fr; }
  .side { position: static; }
  .side .window { display: none; }
  .thumb { display: block; width: 104px; aspect-ratio: 1.3; border-width: 5px; }
  li { grid-template-columns: 104px 1fr; padding-block: 22px; border-color: rgb(7 44 70 / .14) !important; }
  .price { grid-column: 2; text-align: left; }
  .price strong { display: inline; margin-right: 10px; }
}
</style>
