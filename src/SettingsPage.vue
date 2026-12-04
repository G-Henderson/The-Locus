<script setup>
import { computed, onMounted, ref } from 'vue'
import Icon from './Icon.vue'
import DistractingAppsEditor from './DistractingAppsEditor.vue'
import ThemeSettings from './ThemeSettings.vue'
import { slotLabel } from './study.js'

defineProps({
  sessions: { type: Array, required: true },
  focusActive: { type: Boolean, default: false }
})
defineEmits(['back', 'edit-session'])

const profile = defineModel('profile', { type: Object })
const canvas = defineModel('canvas', { type: Boolean })
const calendar = defineModel('calendar', { type: Boolean })
const hideDeadlines = defineModel('hideDeadlines', { type: Boolean })
const hideFriends = defineModel('hideFriends', { type: Boolean })
const callPreferences = defineModel('callPreferences', { type: Object, required: true })
const blockedSites = defineModel('blockedSites', { type: Array, required: true })
const theme = defineModel('theme', { type: Object, required: true })

const heading = ref(null)
const displayName = ref('')
const devices = ref([])
const deviceStatus = ref('')
const checkingDevices = ref(false)
const canListDevices = typeof navigator.mediaDevices?.enumerateDevices === 'function'
const deviceFields = [
  { key: 'microphoneId', kind: 'audioinput', label: 'Microphone' },
  { key: 'speakerId', kind: 'audiooutput', label: 'Speakers' },
  { key: 'cameraId', kind: 'videoinput', label: 'Camera' }
]
const deviceChoices = computed(() => deviceFields.map(field => ({
  ...field,
  options: devices.value.filter(device => device.kind === field.kind).map((device, index) => ({
    id: device.deviceId,
    label: device.label || `${field.label} ${index + 1}`
  }))
})))

function focusHeading() {
  heading.value?.focus({ preventScroll: true })
}
defineExpose({ focusHeading })

function signIn() {
  if (!displayName.value) return
  profile.value = { name: displayName.value }
  displayName.value = ''
}
function setCallPreference(key, value) {
  callPreferences.value = { ...callPreferences.value, [key]: value }
}
async function refreshDevices() {
  if (!canListDevices) {
    deviceStatus.value = 'Device lists are unavailable here. You can use your system defaults.'
    return
  }
  checkingDevices.value = true
  try {
    const available = await navigator.mediaDevices.enumerateDevices()
    devices.value = available.filter(device => device.deviceId && !['default', 'communications'].includes(device.deviceId))
    deviceStatus.value = devices.value.length ? '' : 'Only system defaults are available.'
  } catch {
    deviceStatus.value = 'The browser could not refresh the device list.'
  } finally {
    checkingDevices.value = false
  }
}
onMounted(refreshDevices)
</script>

<template>
  <main class="settings-page" aria-labelledby="settings-title">
    <header class="settings-header">
      <button class="quiet settings-back" @click="$emit('back')" aria-label="Back to The Locus"><Icon name="back"/></button>
      <h1 id="settings-title" ref="heading" tabindex="-1">Settings</h1>
    </header>

    <section class="settings-group" aria-labelledby="account-title">
      <h2 id="account-title">Account</h2>
      <div v-if="profile" class="account-row">
        <div><strong>{{ profile.name }}</strong><p class="detail">Signed in on this device</p></div>
        <button class="outlined" @click="profile = null">Sign out</button>
      </div>
      <form v-else class="account-form" @submit.prevent="signIn">
        <p class="detail">Use a display name for your local prototype profile.</p>
        <div class="account-row">
          <label class="field">Display name
            <input v-model.trim="displayName" type="text" autocomplete="nickname" maxlength="60" required>
          </label>
          <button class="primary" type="submit" :disabled="!displayName">Sign in</button>
        </div>
      </form>
    </section>

    <section class="settings-group" aria-labelledby="sources-title">
      <div>
        <h2 id="sources-title">Data sources</h2>
        <p class="detail">Canvas and calendar use sample data in this prototype.</p>
      </div>
      <div>
        <label class="switch-row">
          <span><strong>Canvas</strong><span class="detail">Course assignments and deadlines</span></span>
          <input v-model="canvas" class="switch-input" type="checkbox" role="switch">
        </label>
        <label class="switch-row">
          <span><strong>Calendar</strong><span class="detail">Availability and scheduled study sessions</span></span>
          <input v-model="calendar" class="switch-input" type="checkbox" role="switch">
        </label>
        <details v-if="calendar" class="calendar-sample">
          <summary>Sample calendar</summary>
          <p class="detail">Weekday lectures 09:00–11:00, seminars 14:00–15:00, and Tuesday and Thursday tutorials 12:00–13:00.</p>
          <button v-for="session in sessions" :key="session.id" class="agenda-entry" @click="$emit('edit-session', session.id)">
            {{ session.task.title }}<span>{{ slotLabel(session.start) }}</span>
          </button>
        </details>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="call-settings-title">
      <div class="settings-section-head">
        <h2 id="call-settings-title">Call preferences</h2>
        <button v-if="canListDevices" class="text-button" :disabled="checkingDevices" @click="refreshDevices">{{ checkingDevices ? 'Checking devices…' : 'Refresh devices' }}</button>
      </div>
      <p class="detail">Device choices are saved on this device. Study calls are simulated.</p>
      <div class="device-fields">
        <label v-for="field in deviceChoices" :key="field.key" class="field">
          {{ field.label }}
          <select :value="callPreferences[field.key]" @change="setCallPreference(field.key, $event.target.value)">
            <option value="">System default</option>
            <option v-if="callPreferences[field.key] && !field.options.some(device => device.id === callPreferences[field.key])" :value="callPreferences[field.key]">
              Saved device (unavailable)
            </option>
            <option v-for="device in field.options" :key="device.id" :value="device.id">{{ device.label }}</option>
          </select>
        </label>
      </div>
      <p v-if="deviceStatus" class="detail" role="status">{{ deviceStatus }}</p>
      <div>
        <label class="switch-row">
          <strong>Start calls with microphone on</strong>
          <input class="switch-input" type="checkbox" role="switch" :checked="callPreferences.micOn" @change="setCallPreference('micOn', $event.target.checked)">
        </label>
        <label class="switch-row">
          <strong>Start calls with camera on</strong>
          <input class="switch-input" type="checkbox" role="switch" :checked="callPreferences.cameraOn" @change="setCallPreference('cameraOn', $event.target.checked)">
        </label>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="study-settings-title">
      <h2 id="study-settings-title">Study preferences</h2>
      <label class="switch-row">
        <span><strong>Hide deadlines</strong><span class="detail">Hide the deadline list and calendar markers</span></span>
        <input v-model="hideDeadlines" class="switch-input" type="checkbox" role="switch">
      </label>
      <label class="switch-row">
        <span><strong>Hide friends</strong><span class="detail">Hide the friends list on the homepage</span></span>
        <input v-model="hideFriends" class="switch-input" type="checkbox" role="switch">
      </label>
    </section>

    <section class="settings-group" aria-labelledby="appearance-title">
      <h2 id="appearance-title">Appearance</h2>
      <ThemeSettings v-model="theme" :focus-active="focusActive" />
    </section>

    <section class="settings-group" aria-labelledby="blocked-sites-title">
      <div>
        <h2 id="blocked-sites-title">Blacklisted websites</h2>
        <p class="detail">Web addresses listed here are marked as blocked during focus sessions. Blocking is simulated in this prototype.</p>
      </div>
      <DistractingAppsEditor v-model="blockedSites" />
    </section>
  </main>
</template>

<style scoped>
.settings-page { max-width: 43rem; }
.settings-header, .settings-section-head, .account-row { display: flex; align-items: center; gap: .75rem; }
.settings-header { margin: 1.6rem 0 1.2rem; }
.settings-header h1 { font-size: clamp(1.7rem, 4vw, 2.4rem); font-weight: 600; }
.settings-header h1:focus-visible { outline-offset: .3rem; }
.settings-back { width: 2.75rem; min-height: 2.75rem; padding: 0; color: var(--accent); background: var(--accent-soft); }
.settings-group {
  display: grid; gap: .7rem; padding: 1rem 1.15rem; margin-bottom: .75rem;
  border: 1px solid var(--line); border-radius: var(--corner-radius); background: white;
}
.settings-group h2 { color: var(--accent-hover); }
.settings-section-head, .account-row { justify-content: space-between; }
.settings-section-head button, .account-row button { min-height: 2.75rem; flex-shrink: 0; }
.account-row > :first-child { min-width: 0; overflow-wrap: anywhere; }
.account-form .account-row { margin-top: .6rem; align-items: flex-end; }
.account-form .field { flex: 1; }
.settings-group .field { min-width: 0; margin: 0; }
.settings-group :is(input[type="text"], select) { width: 100%; min-height: 2.75rem; font-size: 1rem; }
.settings-group select { text-overflow: ellipsis; }
.settings-group .switch-row { min-height: 3.2rem; padding: .5rem 0; }
.settings-group .switch-row + .switch-row, .calendar-sample { border-top: 1px solid var(--line); }
.device-fields { display: grid; gap: .65rem; }
.calendar-sample summary { padding-block: .7rem; color: var(--link); cursor: pointer; font-size: .875rem; }
@media (min-width: 40rem) {
  .device-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (width < 72rem) {
  .settings-page { padding: 0 var(--mobile-gutter-right) calc(var(--mobile-nav-offset) + 1.25rem) var(--mobile-gutter-left); }
  .settings-page.with-mini-player { padding-bottom: calc(var(--mobile-nav-offset) + 5.5rem); }
  .settings-header { margin-top: max(1rem, env(safe-area-inset-top)); }
}
</style>
