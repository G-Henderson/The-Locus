<script setup>
defineProps({ name: String, size: { type: Number, default: 18 } })
const paths = {
  expand: 'M14 3h7v7m0-7-8 8M10 21H3v-7m0 7 8-8',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8',
  muted: 'M3 3l18 18M9 9v3a3 3 0 0 0 4 3m2-5V6a3 3 0 0 0-5-2M5 11v1a7 7 0 0 0 11 6m3-6v-1M12 19v3m-4 0h8',
  camera: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z',
  share: 'M8 18H3V4h18v14h-5M12 22V10m-4 4 4-4 4 4',
  leave: 'M2 13q10-9 20 0v4h-5l-1-4q-4-2-8 0l-1 4H2z',
  home: 'm3 10 9-7 9 7v10H3zM9 20v-7h6v7',
  back: 'm12 5-7 7 7 7M5 12h14',
  settings: 'M9.7 3h4.6l.6 2.5 1.2.7 2.5-.7 2.3 4-1.9 1.8v1.4l1.9 1.8-2.3 4-2.5-.7-1.2.7-.6 2.5H9.7l-.6-2.5-1.2-.7-2.5.7-2.3-4L5 12.7v-1.4L3.1 9.5l2.3-4 2.5.7 1.2-.7zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  timer: 'M9 2h6m-3 6v5l3 2m4-10 2 2M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  calendar: 'M3 8h18M7 2v4m10-4v4M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2',
  check: 'm4 12 5 5L20 6', close: 'm6 6 12 12M18 6 6 18',
  down: 'm7 10 5 5 5-5', play: 'm7 4 13 8-13 8z',
  book: 'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15',
  people: 'M15 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 4a4 4 0 0 1 0 7m1 4a5 5 0 0 1 3 5'
}
</script>
<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name]" /></svg>
</template>
