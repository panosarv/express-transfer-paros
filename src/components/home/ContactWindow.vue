<script setup>
import { openBooking } from '../../booking/store';
import { PHONE, PHONE_HREF, WHATSAPP } from '../../data/site';
import { trackPhoneClick } from '../../utils/analytics';
import Photo from '../Photo.vue';
</script>

<template>
  <section id="contact" class="contact">
    <div class="wrap">
      <div class="window"><Photo name="dusk" alt="Naoussa harbour at dusk" sizes="94vw" /></div>
      <div class="row">
        <h2>Ready when you land</h2>
        <div>
          <p>Send us your trip and we’ll confirm it, or message us on WhatsApp for a quick answer.</p>
          <div class="acts">
            <button class="btn" @click="openBooking({}, 'contact_cta')">Book a ride</button>
            <a class="btn line" :href="WHATSAPP" target="_blank" rel="noopener noreferrer" @click="trackPhoneClick('contact_cta', 'whatsapp')">Message on WhatsApp</a>
            <a class="btn line" :href="PHONE_HREF" @click="trackPhoneClick('contact_cta', 'tel')">Call {{ PHONE }}</a>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The page ends where it began: back in the van, looking out. */
.contact { background: var(--leather); color: #fff; padding-block: clamp(28px, 4vw, 60px) clamp(40px, 6vw, 90px); }
.window { aspect-ratio: 2.3; border-color: #2b3034; }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 28px clamp(28px, 6vw, 100px); margin-top: clamp(28px, 4vw, 60px); }
p { font-size: 1.1875rem; }
.acts { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 24px; }
@media (max-width: 900px) { .row { grid-template-columns: 1fr; } .window { aspect-ratio: 1.25; } }
</style>
