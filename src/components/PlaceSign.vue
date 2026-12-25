<script setup>
import { PLACES } from '../data/places';
defineProps({ place: { type: String, required: true } });
</script>

<template>
  <span class="sign">
    <span lang="el">{{ PLACES[place].greek }}</span>
    <span>{{ PLACES[place].name }}</span>
  </span>
</template>

<style scoped>
.sign {
  display: inline-grid; padding: 5px 12px 6px; border: 2px solid #fff; border-radius: 6px;
  background: var(--sea); color: #fff; font-weight: 620; line-height: 1.18; white-space: nowrap;
  box-shadow: 0 0 0 2px var(--sea);
}
.sign [lang] { color: var(--sign); }
</style>
