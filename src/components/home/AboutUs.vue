<script setup>
import Photo from '../Photo.vue';
const VALUES = ['Local expertise', 'Always on time', 'Transparent pricing', 'Fluent in English'];
</script>

<template>
  <section id="about" class="about section">
    <div class="wrap cols">
      <div class="window"><Photo name="chauffeur" alt="A driver opening the car door" sizes="(max-width: 900px) 90vw, 40vw" /></div>
      <div>
        <h2>3 years, 2,000 rides and 10,000 happy customers</h2>
        <p>We look after you from the moment you arrive. Airport and port pickups, full-day private drivers, island tours, weddings, bachelor parties: every ride is tailored to what you need.</p>
        <p>Our service reflects the warmth and hospitality of Paros itself. Professional, punctual and personal.</p>
        <ul><li v-for="v in VALUES" :key="v">{{ v }}</li></ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.about { background: var(--sky); }
.cols { display: grid; grid-template-columns: 5fr 6fr; gap: clamp(32px, 7vw, 120px); align-items: center; }
.window { aspect-ratio: 1.12; }
p { margin-top: 24px; font-size: 1.125rem; }
ul { display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; margin-top: 32px; font-weight: 650; }
li { padding: 12px 0; border-top: 2px solid var(--deep); }
@media (max-width: 900px) { .cols { grid-template-columns: 1fr; } }
</style>
