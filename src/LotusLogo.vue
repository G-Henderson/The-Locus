<script setup>
defineProps({ size: { type: Number, default: 28 } })
</script>

<template>
  <svg
    class="lotus-mark"
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    fill="none"
    stroke="currentColor"
    stroke-width="1.9"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M16 25c-4.6-2.7-6.6-6.1-6.2-10.2.4-3.2 2.6-6.5 6.2-9.8 3.6 3.3 5.8 6.6 6.2 9.8.4 4.1-1.6 7.5-6.2 10.2Z"/>
    <path d="M16 25c-6 0-11.2-2.7-13.2-9.6 3 0 5.6.9 7.5 2.4m5.7 7.2c6 0 11.2-2.7 13.2-9.6-3 0-5.6.9-7.5 2.4"/>
    <path d="M6.3 8.8c2.1.6 3.3 1.2 4.7 2.7m14.7-2.7c-2.1.6-3.3 1.2-4.7 2.7"/>
  </svg>
</template>
