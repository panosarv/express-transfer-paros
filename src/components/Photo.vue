<script>
const files = import.meta.glob('../assets/photos/*.webp', { eager: true, import: 'default', query: '?url' });
export const photoUrl = (name) => files[`../assets/photos/${name}.webp`];
</script>
<script setup>
defineProps({ name: { type: String, required: true }, alt: { type: String, default: '' }, sizes: { type: String, default: '100vw' }, eager: Boolean });
</script>

<template>
  <img :src="photoUrl(`${name}-640`)" :srcset="`${photoUrl(`${name}-640`)} 640w, ${photoUrl(`${name}-1280`)} 1280w`"
    :sizes="sizes" :alt="alt" :loading="eager ? 'eager' : 'lazy'" decoding="async" />
</template>
