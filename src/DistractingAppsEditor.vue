<script setup>
import { computed, nextTick, ref } from 'vue'
import Icon from './Icon.vue'
import { DEFAULT_BLOCKED_SITES, createDefaultBlockedSites, normalizeWebAddress } from './study.js'

defineProps({
  compact: { type: Boolean, default: false }
})

const sites = defineModel({ type: Array, required: true })

const newSiteAddress = ref('')
const editingId = ref('')
const editAddress = ref('')
const statusMessage = ref('')
const isError = ref(false)
const addInput = ref(null)
const renameInput = ref(null)
const editButtons = new Map()

const enabledCount = computed(() => sites.value.filter(site => site.enabled).length)
const summaryLabel = computed(() => {
  if (!sites.value.length) return 'No websites blacklisted'
  return `${enabledCount.value} of ${sites.value.length} enabled`
})
const isDefault = computed(() => (
  sites.value.length === DEFAULT_BLOCKED_SITES.length
  && sites.value.every((site, index) => (
    site.url === DEFAULT_BLOCKED_SITES[index].url && site.enabled === DEFAULT_BLOCKED_SITES[index].enabled
  ))
))

function setEditButtonRef(id, element) {
  if (element) editButtons.set(id, element)
  else editButtons.delete(id)
}

function makeUniqueId(url) {
  const base = url.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site'
  const used = new Set(sites.value.map(site => site.id))
  let id = base
  let suffix = 2
  while (used.has(id)) {
    id = `${base}-${suffix++}`
  }
  return id
}

function setStatus(message, error = false) {
  statusMessage.value = message
  isError.value = error
}

function toggleSite(id) {
  setStatus('')
  sites.value = sites.value.map(site => (site.id === id ? { ...site, enabled: !site.enabled } : site))
}

function addSite() {
  const raw = newSiteAddress.value.trim()
  if (!raw) return
  const normalized = normalizeWebAddress(raw)
  if (!normalized) {
    setStatus('Enter a valid web address (e.g. reddit.com or bbc.co.uk/news).', true)
    addInput.value?.focus()
    return
  }
  const existing = sites.value.find(site => site.url === normalized)
  if (existing) {
    setStatus(`${existing.url} is already in your blacklist.`, true)
    addInput.value?.focus()
    return
  }
  sites.value = [...sites.value, { id: makeUniqueId(normalized), url: normalized, enabled: true }]
  newSiteAddress.value = ''
  setStatus(`Added ${normalized}.`)
}

async function startRename(site) {
  setStatus('')
  editingId.value = site.id
  editAddress.value = site.url
  await nextTick()
  const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value
  input?.focus()
  input?.select()
}

async function cancelRename(id = editingId.value) {
  editingId.value = ''
  editAddress.value = ''
  setStatus('')
  await nextTick()
  editButtons.get(id)?.focus()
}

async function saveRename(id) {
  const normalized = normalizeWebAddress(editAddress.value)
  if (!normalized) {
    setStatus('Enter a valid web address (e.g. reddit.com or bbc.co.uk/news).', true)
    const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value
    input?.focus()
    return
  }
  const duplicate = sites.value.find(site => site.id !== id && site.url === normalized)
  if (duplicate) {
    setStatus(`${duplicate.url} is already in your blacklist.`, true)
    const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value
    input?.focus()
    return
  }
  sites.value = sites.value.map(site => (site.id === id ? { ...site, url: normalized } : site))
  editingId.value = ''
  editAddress.value = ''
  setStatus(`Updated to ${normalized}.`)
  await nextTick()
  editButtons.get(id)?.focus()
}

async function removeSite(site) {
  if (editingId.value === site.id) {
    editingId.value = ''
    editAddress.value = ''
  }
  sites.value = sites.value.filter(item => item.id !== site.id)
  setStatus(`Removed ${site.url}.`)
  await nextTick()
  addInput.value?.focus()
}

function resetDefaults() {
  editingId.value = ''
  editAddress.value = ''
  sites.value = createDefaultBlockedSites()
  setStatus('Default blacklisted websites restored.')
}
</script>

<template>
  <div class="distracting-editor" :class="{ compact }">
    <div class="editor-meta">
      <span class="detail">{{ summaryLabel }}</span>
      <button type="button" class="text-button" :disabled="isDefault" @click="resetDefaults">
        Reset defaults
      </button>
    </div>

    <ul v-if="sites.length" class="distracting-list" aria-label="Blacklisted websites">
      <li v-for="site in sites" :key="site.id" class="distracting-row">
        <template v-if="editingId === site.id">
          <div class="rename-row">
            <input
              ref="renameInput"
              v-model="editAddress"
              type="text"
              inputmode="url"
              autocapitalize="none"
              autocorrect="off"
              spellcheck="false"
              maxlength="120"
              :aria-label="'Edit web address ' + site.url"
              @keydown.enter.prevent.stop="saveRename(site.id)"
              @keydown.esc.prevent.stop="cancelRename(site.id)"
            >
            <div class="row-actions">
              <button type="button" class="outlined small" @click="saveRename(site.id)">Save</button>
              <button type="button" class="quiet small" @click="cancelRename(site.id)">Cancel</button>
            </div>
          </div>
        </template>
        <template v-else>
          <label class="app-toggle">
            <input
              class="switch-input"
              type="checkbox"
              role="switch"
              :checked="site.enabled"
              :aria-label="'Block ' + site.url + ' during focus'"
              @change="toggleSite(site.id)"
            >
            <span class="app-name site-url" :class="{ disabled: !site.enabled }">{{ site.url }}</span>
          </label>
          <div class="row-actions">
            <button
              :ref="el => setEditButtonRef(site.id, el)"
              type="button"
              class="text-button edit-btn"
              :aria-label="'Edit ' + site.url"
              @click="startRename(site)"
            >
              Edit
            </button>
            <button
              type="button"
              class="icon-button remove-btn"
              :aria-label="'Remove ' + site.url"
              @click="removeSite(site)"
            >
              <Icon name="close" :size="15" />
            </button>
          </div>
        </template>
      </li>
    </ul>
    <p v-else class="detail empty-list">No websites blacklisted. Add a web address below or reset defaults.</p>

    <div class="add-app-row">
      <input
        ref="addInput"
        v-model="newSiteAddress"
        type="text"
        inputmode="url"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        maxlength="120"
        placeholder="Add web address (e.g. reddit.com)"
        aria-label="Add web address to blacklist"
        @keydown.enter.prevent.stop="addSite"
      >
      <button type="button" class="outlined" :disabled="!newSiteAddress.trim()" @click="addSite">Add</button>
    </div>

    <p v-if="statusMessage" class="detail editor-status" :class="{ error: isError }" role="status" aria-live="polite">
      {{ statusMessage }}
    </p>
  </div>
</template>

<style scoped>
.distracting-editor { display: grid; gap: .6rem; }
.editor-meta { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.editor-meta .detail { margin: 0; }
.distracting-list {
  border: 1px solid var(--line);
  border-radius: var(--corner-radius);
  background: white;
  overflow: hidden;
}
.compact .distracting-list { max-height: clamp(8.5rem, 24dvh, 13.5rem); overflow-y: auto; overscroll-behavior: contain; }
.distracting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  min-height: 2.75rem;
  padding: .35rem .65rem;
}
.distracting-row + .distracting-row { border-top: 1px solid var(--line); }
.app-toggle {
  display: flex;
  align-items: center;
  gap: .65rem;
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.app-name {
  font-size: .9rem;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.site-url { font-variant-ligatures: none; }
.app-name.disabled { color: var(--muted); text-decoration: line-through; }
.row-actions { display: flex; align-items: center; gap: .2rem; flex-shrink: 0; }
.edit-btn { padding-inline: .4rem; font-size: .825rem; }
.remove-btn { color: var(--muted); }
.remove-btn:hover { color: var(--plum); }
.rename-row { display: flex; align-items: center; gap: .45rem; width: 100%; }
.rename-row input, .add-app-row input {
  flex: 1;
  min-width: 0;
  padding: .45rem .65rem;
  color: inherit;
  background: white;
  border: 1px solid var(--accent-line);
  border-radius: var(--corner-radius);
  font-size: .9rem;
}
.add-app-row { display: flex; align-items: center; gap: .5rem; }
.add-app-row button { flex-shrink: 0; min-height: 2.35rem; }
.empty-list { margin: 0; padding: .6rem .75rem; border: 1px dashed var(--accent-line); border-radius: var(--corner-radius); }
.editor-status { margin: 0; font-size: .825rem; }
.editor-status.error { color: #a63137; }
@media (width < 72rem) {
  .distracting-row { min-height: 3.25rem; padding-block: .45rem; }
  .rename-row input, .add-app-row input { min-height: 2.75rem; font-size: 1rem; }
  .edit-btn, .add-app-row button, .row-actions .small { min-height: 2.75rem; }
  .remove-btn { width: 2.75rem; height: 2.75rem; }
}
</style>
