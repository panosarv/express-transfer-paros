<script setup>
import BookingFlow from '../components/BookingFlow.vue';
</script>

<template>
  <section class="wrap page"><BookingFlow heading="h1" /></section>
</template>

<style scoped>
.page { max-width: 1040px; padding-block: clamp(32px, 6vw, 80px); min-height: 80vh; }
</style>
