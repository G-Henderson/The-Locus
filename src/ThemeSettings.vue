<script setup>
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import {
  DEFAULT_BACKGROUND_DIM,
  DEFAULT_THEME_ACCENT,
  THEME_PRESETS,
  compressBackgroundFile,
  deriveThemePalette,
  normalizeAccent,
  normalizeBackgroundDim,
  normalizeBackgroundImage
} from './theme.js'

defineProps({
  focusActive: { type: Boolean, default: false }
})

const theme = defineModel({ type: Object, required: true })

const imageUrlInput = ref('')
const fileInput = ref(null)
const busy = ref(false)
const statusMessage = ref('')
const isError = ref(false)

const activePreset = computed(() => THEME_PRESETS.find(preset => preset.accent === theme.value.accent))
const contrastAdjusted = computed(() => deriveThemePalette(theme.value.accent)['--accent'] !== theme.value.accent)
const previewStyle = computed(() => {
  if (!theme.value.backgroundImage) return null
  const dim = theme.value.backgroundDim / 100
  return {
    backgroundImage: `linear-gradient(rgb(14 10 22 / ${dim}), rgb(14 10 22 / ${dim})), url(${JSON.stringify(theme.value.backgroundImage)})`
  }
})

function setStatus(message, error = false) {
  statusMessage.value = message
  isError.value = error
}

function setAccent(accent) {
  const normalized = normalizeAccent(accent)
  theme.value = { ...theme.value, accent: normalized }
  setStatus('')
}

function resetAccent() {
  setAccent(DEFAULT_THEME_ACCENT)
  setStatus('Theme colour reset to default Lotus Purple.')
}

function setDim(value) {
  theme.value = { ...theme.value, backgroundDim: normalizeBackgroundDim(value) }
}

function removeBackground() {
  theme.value = { ...theme.value, backgroundImage: '', backgroundDim: DEFAULT_BACKGROUND_DIM }
  imageUrlInput.value = ''
  setStatus('Custom background removed.')
}

async function onFileSelected(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  busy.value = true
  setStatus('Optimising image…')
  try {
    const dataUrl = await compressBackgroundFile(file)
    theme.value = { ...theme.value, backgroundImage: dataUrl }
    imageUrlInput.value = ''
    setStatus('Custom background updated.')
  } catch (error) {
    setStatus(error?.message || 'Could not load that image file.', true)
  } finally {
    busy.value = false
  }
}

async function applyImageUrl() {
  const raw = imageUrlInput.value.trim()
  if (!raw) return
  const normalized = normalizeBackgroundImage(raw)
  if (!normalized || !/^https?:\/\//i.test(normalized)) {
    setStatus('Enter a valid image URL starting with https:// or http://.', true)
    return
  }
  busy.value = true
  setStatus('Checking image URL…')
  try {
    await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = resolve
      img.onerror = () => reject(new Error('Could not load that image URL. Check the link or upload an image file instead.'))
      img.src = normalized
    })
    theme.value = { ...theme.value, backgroundImage: normalized }
    imageUrlInput.value = ''
    setStatus('Custom background updated.')
  } catch (error) {
    setStatus(error?.message || 'Could not load that image URL.', true)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="theme-settings">
    <div class="theme-block">
      <div class="theme-block-head">
        <div>
          <strong>Colour theme</strong>
          <span class="detail">{{ activePreset ? activePreset.name : `Custom (${theme.accent.toUpperCase()})` }}</span>
        </div>
        <button
          type="button"
          class="text-button"
          :disabled="theme.accent === DEFAULT_THEME_ACCENT"
          @click="resetAccent"
        >
          Reset to default
        </button>
      </div>

      <div class="swatch-row" role="group" aria-label="Colour theme presets">
        <button
          v-for="preset in THEME_PRESETS"
          :key="preset.id"
          type="button"
          class="swatch"
          :style="{ '--swatch': preset.accent }"
          :aria-label="preset.name"
          :aria-pressed="theme.accent === preset.accent"
          :title="preset.name"
          @click="setAccent(preset.accent)"
        >
          <Icon v-if="theme.accent === preset.accent" name="check" :size="16" />
        </button>
        <label class="custom-colour-picker">
          <input
            type="color"
            :value="theme.accent"
            aria-label="Custom theme colour"
            @input="setAccent($event.target.value)"
          >
          <span>Custom</span>
        </label>
      </div>
      <p v-if="contrastAdjusted" class="detail">Darkened slightly on buttons and links to keep text readable.</p>
    </div>

    <div class="theme-block">
      <div class="theme-block-head">
        <div>
          <strong>Custom background</strong>
          <span class="detail">Automatically darkened for contrast and hidden during Focus mode.</span>
        </div>
        <button
          v-if="theme.backgroundImage"
          type="button"
          class="text-button"
          @click="removeBackground"
        >
          Remove background
        </button>
      </div>

      <p v-if="focusActive && theme.backgroundImage" class="detail focus-pause-note">
        Focus mode is active — your custom background is paused until the session ends.
      </p>

      <div class="bg-controls">
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          hidden
          @change="onFileSelected"
        >
        <button type="button" class="outlined" :disabled="busy" @click="fileInput?.click()">
          Upload image
        </button>
        <div class="bg-url-row">
          <input
            v-model.trim="imageUrlInput"
            type="text"
            inputmode="url"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            placeholder="Or paste image URL (https://...)"
            aria-label="Custom background image URL"
            @keydown.enter.prevent="applyImageUrl"
          >
          <button type="button" class="outlined" :disabled="!imageUrlInput || busy" @click="applyImageUrl">
            Apply
          </button>
        </div>
      </div>

      <div v-if="theme.backgroundImage" class="bg-preview-wrap">
        <div class="bg-preview" :style="previewStyle">
          <strong>The Locus</strong>
          <span>Darkened {{ theme.backgroundDim }}% for readability</span>
        </div>
        <label class="dim-slider-row">
          <span>Darken overlay <strong>{{ theme.backgroundDim }}%</strong></span>
          <input
            type="range"
            min="30"
            max="85"
            step="5"
            :value="theme.backgroundDim"
            aria-label="Background darkness percentage"
            @input="setDim($event.target.value)"
          >
        </label>
      </div>

      <p v-if="statusMessage" class="detail theme-status" :class="{ error: isError }" role="status" aria-live="polite">
        {{ statusMessage }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.theme-settings { display: grid; gap: 1rem; }
.theme-block { display: grid; gap: .65rem; }
.theme-block + .theme-block { padding-top: .95rem; border-top: 1px solid var(--line); }
.theme-block-head { display: flex; align-items: flex-start; justify-content: space-between; gap: .75rem; }
.theme-block-head strong { font-size: .925rem; font-weight: 600; }
.theme-block-head button { flex-shrink: 0; }
.swatch-row { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem; }
.swatch {
  width: 2.35rem;
  height: 2.35rem;
  padding: 0;
  border-radius: 50%;
  background: var(--swatch);
  color: white;
  border: 2px solid white;
  box-shadow: 0 0 0 1px var(--line);
}
.swatch[aria-pressed="true"] {
  box-shadow: 0 0 0 2px var(--accent);
}
.custom-colour-picker {
  display: inline-flex;
  align-items: center;
  gap: .45rem;
  min-height: 2.35rem;
  padding: .2rem .65rem .2rem .3rem;
  border: 1px solid var(--accent-line);
  border-radius: var(--corner-radius);
  background: white;
  font-size: .875rem;
  font-weight: 500;
  cursor: pointer;
}
.custom-colour-picker input[type="color"] {
  width: 1.65rem;
  height: 1.65rem;
  padding: 0;
  border: 0;
  border-radius: .4rem;
  background: transparent;
  cursor: pointer;
}
.bg-controls { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem; }
.bg-controls > button { flex-shrink: 0; min-height: 2.5rem; }
.bg-url-row { display: flex; flex: 1 1 15rem; align-items: center; gap: .45rem; min-width: 0; }
.bg-url-row input {
  flex: 1;
  min-width: 0;
  padding: .5rem .65rem;
  color: inherit;
  background: white;
  border: 1px solid var(--accent-line);
  border-radius: var(--corner-radius);
  font-size: .9rem;
}
.bg-url-row button { flex-shrink: 0; min-height: 2.5rem; }
.bg-preview-wrap { display: grid; gap: .6rem; }
.bg-preview {
  display: grid;
  gap: .2rem;
  align-content: end;
  min-height: 6.5rem;
  padding: .85rem 1rem;
  border-radius: var(--corner-radius);
  border: 1px solid var(--line);
  background-size: cover;
  background-position: center;
  color: white;
  text-shadow: 0 1px 8px rgb(0 0 0 / 45%);
}
.bg-preview strong { font-size: 1.15rem; }
.bg-preview span { font-size: .85rem; opacity: .92; }
.dim-slider-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  font-size: .875rem;
}
.dim-slider-row input[type="range"] {
  flex: 1;
  max-width: 14rem;
  accent-color: var(--accent);
}
.focus-pause-note {
  margin: 0;
  padding: .55rem .75rem;
  border: 1px solid var(--accent-line);
  border-radius: var(--corner-radius);
  background: var(--accent-soft);
  color: var(--accent-hover);
}
.theme-status { margin: 0; font-size: .825rem; }
.theme-status.error { color: #a63137; }
@media (width < 72rem) {
  .swatch { width: 2.75rem; height: 2.75rem; }
  .custom-colour-picker, .bg-controls > button, .bg-url-row button { min-height: 2.75rem; }
  .bg-url-row input { min-height: 2.75rem; font-size: 1rem; }
  .dim-slider-row { flex-direction: column; align-items: stretch; gap: .35rem; }
  .dim-slider-row input[type="range"] { max-width: none; }
}
</style>
