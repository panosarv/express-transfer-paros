<script setup>
import { EMAIL, INSTAGRAM, PHONE, PHONE_HREF, WHATSAPP } from '../data/site';
import { TOUR_NAMES } from '../data/tour-names';
import { trackPhoneClick } from '../utils/analytics';
</script>

<template>
  <footer>
    <div class="wrap cols">
      <div>
        <p class="display name">Express Transfer Paros</p>
        <p>Arrive in style. Explore the Aegean.</p>
      </div>
      <ul>
        <li><router-link to="/services">Services</router-link></li>
        <li><router-link to="/vehicles">Fleet</router-link></li>
        <li><router-link to="/about">About</router-link></li>
        <li><router-link to="/reviews">Reviews</router-link></li>
        <li><router-link to="/booking">Book a ride</router-link></li>
      </ul>
      <ul>
        <li v-for="(name, id) in TOUR_NAMES" :key="id"><router-link :to="`/tours/${id}`">{{ name }}</router-link></li>
      </ul>
      <ul>
        <li><a :href="PHONE_HREF" @click="trackPhoneClick('footer', 'tel')">{{ PHONE }}</a></li>
        <li><a :href="WHATSAPP" target="_blank" rel="noopener noreferrer" @click="trackPhoneClick('footer', 'whatsapp')">WhatsApp</a></li>
        <li><a :href="`mailto:${EMAIL}`">{{ EMAIL }}</a></li>
        <li><a :href="INSTAGRAM" target="_blank" rel="noopener noreferrer">Instagram</a></li>
        <li>Paros Island, Greece</li>
      </ul>
    </div>
    <p class="wrap small">© {{ new Date().getFullYear() }} Express Transfer Paros. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>. Elevation: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Terrain Tiles</a>.</p>
  </footer>
</template>

<style scoped>
footer { background: var(--leather); color: #c9d2d8; padding-block: 56px 32px; font-size: var(--t-s); }
.cols { display: grid; grid-template-columns: 2fr 1fr 1.2fr 1.4fr; gap: 40px; }
.name { font-size: var(--t-m); color: #fff; margin-bottom: 10px; }
li a { display: inline-block; padding: 4px 0; text-decoration: none; }
a:hover { color: var(--sign); }
.small { margin-top: 48px; font-size: .84rem; color: #98a5ae; max-width: 1520px; }
@media (max-width: 900px) {
  footer { padding-bottom: 116px; }
  .cols { grid-template-columns: 1fr 1fr; }
  .cols > :first-child, .cols > :last-child { grid-column: 1 / -1; }
}
</style>
