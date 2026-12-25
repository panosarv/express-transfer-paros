<script setup>
import { onMounted, onUnmounted, ref } from 'vue';

const SCRIPT_ID = 'EmbedSocialHashtagScript';
const box = ref(null);
const failed = ref(false);
let io;

function load() {
  document.getElementById(SCRIPT_ID)?.remove();
  const s = document.createElement('script');
  s.id = SCRIPT_ID; s.async = true; s.src = 'https://embedsocial.com/cdn/ht.js';
  s.onerror = () => { failed.value = true; };
  document.head.appendChild(s);
}
onMounted(() => {
  io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '900px' });
  io.observe(box.value);
});
onUnmounted(() => { io?.disconnect(); document.getElementById(SCRIPT_ID)?.remove(); });
</script>

<template>
  <section id="reviews" class="section">
    <div class="wrap">
    <h2>What guests say on Google</h2>
    <div ref="box" class="box">
      <p v-if="failed">Reviews couldn’t load. <a href="https://www.google.com/search?q=Express+Transfer+Paros+reviews" target="_blank" rel="noopener noreferrer">Read them on Google</a>.</p>
      <div class="embedsocial-hashtag" data-ref="316ef2aa52350db680fdf9735b30182bf23401da" data-dynamicload="yes">
        <a class="feed-powered-by-es feed-powered-by-es-feed-img es-widget-branding" href="https://embedsocial.com/google-reviews-widget/" target="_blank" rel="noopener noreferrer">Google reviews by EmbedSocial</a>
      </div>
    </div>
    </div>
  </section>
</template>

<style scoped>
/* The widget has its own sand background, set in EmbedSocial. Match it so it blends in. */
section { background: #f5ede0; }
.box { min-height: 340px; margin-top: 40px; }
.box :deep(iframe) { width: 100% !important; max-width: 100% !important; }
</style>
