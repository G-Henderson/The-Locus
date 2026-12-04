<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import Icon from './Icon.vue'
import LotusLogo from './LotusLogo.vue'
import DistractingAppsEditor from './DistractingAppsEditor.vue'
import SettingsPage from './SettingsPage.vue'
import StudyCalendar from './StudyCalendar.vue'
import googleLogo from './assets/shortcuts/google.png'
import canvasLogo from './assets/shortcuts/canvas.png'
import calendarLogo from './assets/shortcuts/calendar.png'
import driveLogo from './assets/shortcuts/drive.png'
import libraryLogo from './assets/shortcuts/library.png'
import scholarLogo from './assets/shortcuts/scholar.png'
import { availableTimes, buddies, dateAt, dateLabel, loadState, sessionIds, slotLabel, scheduleStudies, tasks, timeLabel, weeklyTime } from './study.js'
import { deriveThemePalette } from './theme.js'

const quickLinks = [
  { label: 'Canvas', href: 'https://canvas.bham.ac.uk/', logo: canvasLogo },
  { label: 'Calendar', href: 'https://calendar.google.com/', logo: calendarLogo },
  { label: 'Drive', href: 'https://drive.google.com/', logo: driveLogo },
  { label: 'Library', href: 'https://findit.bham.ac.uk/', logo: libraryLogo },
  { label: 'Scholar', href: 'https://scholar.google.com/', logo: scholarLogo }
]

const mobileLayout = window.matchMedia('(width < 72rem)')
const isMobile = ref(mobileLayout.matches)
const homeSectionOrder = computed(() => isMobile.value ? ['prompt', 'search'] : ['search', 'prompt'])
function updateMobileLayout(event) {
  isMobile.value = event.matches
}

const state = reactive(loadState())
const now = ref(Date.now())
const query = ref('')
const modal = ref(null)
const dialogHeading = ref(null)
const miniPlayer = ref(null)
const panel = ref('')
const notice = ref('')
const choice = ref('')
const favouritesOnly = ref(false)
const settingsOpen = ref(false)
const settingsPage = ref(null)
const showCalendarButton = ref(null)
const hideCalendarButton = ref(null)
let settingsTrigger
let settingsScroll = 0
const mobileViews = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'calls', label: 'Friends', icon: 'people' }
]
const activeView = ref('home')
const onlineCount = buddies.length
const focusMinutes = ref(state.focusMinutes)
const focusOpen = ref(false)
const focusNow = ref(now.value)
const enabledBlockedSites = computed(() => state.blockedSites.filter(site => site.enabled))
const showCustomBackground = computed(() => Boolean(state.theme.backgroundImage) && !state.focusSession)
const customBgStyle = computed(() => {
  if (!showCustomBackground.value) return null
  const dim = state.theme.backgroundDim / 100
  return {
    backgroundImage: `linear-gradient(rgb(14 10 22 / ${dim}), rgb(14 10 22 / ${dim})), url(${JSON.stringify(state.theme.backgroundImage)})`
  }
})
const focusTime = computed(() => {
  const seconds = Math.max(0, Math.ceil(((state.focusSession?.endsAt ?? focusNow.value) - focusNow.value) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
const isFocusCall = computed(() => Boolean(state.focusSession) && state.room?.focusEndsAt === state.focusSession.endsAt)
const selfName = computed(() => state.profile?.name || 'You')
const selfInitial = computed(() => Array.from(selfName.value)[0])
const showCalendar = computed(() => state.calendar || (state.canvas && !state.hidden))
const due = task => dateAt(state.anchor, task.days, task.hour)
const upcoming = computed(() => tasks.filter(task => due(task) > now.value).sort((a, b) => due(a) - due(b)))
const selected = computed(() => upcoming.value.find(task => task.id === choice.value)
  || upcoming.value.find(task => (state.progress[task.id] || 0) < task.steps.length)
  || upcoming.value[0])
const index = computed(() => state.progress[selected.value?.id] || 0)
const prompt = computed(() => selected.value?.steps[index.value])
const sessions = computed(() => tasks.flatMap(task => sessionIds(task)
  .filter(id => state.slots[id] && state.slots[id] + 30 * 60000 > now.value)
  .map(id => ({ id, task, start: state.slots[id] }))).sort((a, b) => a.start - b.start))
const saved = computed(() => sessions.value.find(session => session.task.id === selected.value?.id))
const editingId = ref('')
const editing = computed(() => sessions.value.find(session => session.id === editingId.value))
const replacement = ref('')
const alternatives = computed(() => editing.value
  ? availableTimes(now.value, due(editing.value.task), state.slots, state.avoided).sort((a, b) => a - b) : [])
const agendaPage = ref(0)
const lastPage = computed(() => Math.max(0, Math.ceil(sessions.value.length / 3) - 1))
watch(lastPage, last => { agendaPage.value = Math.min(agendaPage.value, last) })
function editSession(id) {
  editingId.value = id
  replacement.value = ''
  open('session')
}
function reschedule() {
  if (!alternatives.value.includes(replacement.value)) return
  state.slots[editingId.value] = replacement.value
  close()
  tell('Session rescheduled.')
}
function removeSession() {
  state.removed.push(editingId.value)
  delete state.slots[editingId.value]
  close()
  tell('Session removed.')
}
function avoidTime() {
  const startToAvoid = editing.value.start
  const blocked = weeklyTime(startToAvoid)
  state.avoided.push(blocked)
  for (const [id, start] of Object.entries(state.slots)) {
    if ((start >= now.value || start === startToAvoid) && weeklyTime(start) === blocked) delete state.slots[id]
  }
  plan()
  close()
  tell('Weekly time excluded from scheduling.')
}
const visibleBuddies = computed(() => buddies.filter(buddy => !favouritesOnly.value || state.favourites.includes(buddy.name)))

function toggleFavourite(name) {
  state.favourites = state.favourites.includes(name)
    ? state.favourites.filter(person => person !== name)
    : [...state.favourites, name]
}
let clock, focusClock, noticeTimer

watch(state, () => {
  try {
    const { progress, ...persistentState } = state
    localStorage.setItem('central-study-v1', JSON.stringify(persistentState))
  } catch {
    tell('Could not save settings to browser storage.')
  }
}, { deep: true })

function tell(message) {
  notice.value = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice.value = '' }, 4500)
}
function plan() {
  if (state.canvas && state.calendar) {
    scheduleStudies(upcoming.value, now.value, due, state.slots, state.progress, state.removed, state.avoided)
  }
}
watch([upcoming, () => state.canvas, () => state.calendar], plan, { immediate: true })
watch(() => state.theme.accent, accent => {
  const palette = deriveThemePalette(accent)
  for (const [token, value] of Object.entries(palette)) {
    document.documentElement.style.setProperty(token, value)
  }
}, { immediate: true })
watch(showCustomBackground, active => {
  document.body.classList.toggle('has-custom-bg', active)
}, { immediate: true })
watch(() => Boolean(state.focusSession), active => {
  document.body.classList.toggle('focus-mode', active)
}, { immediate: true })
watch(() => state.focusSession?.endsAt, (endsAt) => {
  clearInterval(focusClock)
  if (!endsAt) return
  tickFocus()
  if (state.focusSession) focusClock = setInterval(tickFocus, 1000)
}, { immediate: true })
onMounted(() => {
  clock = setInterval(() => { now.value = Date.now() }, 60000)
  document.addEventListener('visibilitychange', tickFocus)
  mobileLayout.addEventListener('change', updateMobileLayout)
})
onUnmounted(() => {
  clearInterval(clock)
  clearInterval(focusClock)
  clearTimeout(noticeTimer)
  document.removeEventListener('visibilitychange', tickFocus)
  mobileLayout.removeEventListener('change', updateMobileLayout)
  document.body.classList.remove('focus-mode', 'has-custom-bg')
})

async function open(name) {
  const switchingPanel = modal.value?.open && panel.value !== name
  panel.value = name
  await nextTick()
  if (panel.value !== name || !modal.value) return
  if (!modal.value.open) modal.value.showModal()
  else if (switchingPanel) dialogHeading.value?.focus()
}
function close() { modal.value.close() }
async function openSettings(event) {
  settingsTrigger = event.currentTarget
  settingsScroll = window.scrollY
  settingsOpen.value = true
  await nextTick()
  window.scrollTo(0, 0)
  settingsPage.value?.focusHeading()
}
async function closeSettings() {
  settingsOpen.value = false
  await nextTick()
  window.scrollTo(0, settingsScroll)
  settingsTrigger?.focus({ preventScroll: true })
}
async function showView(view) {
  if (!settingsOpen.value && activeView.value === view) return
  settingsOpen.value = false
  activeView.value = view
  await nextTick()
  window.scrollTo(0, 0)
}
async function setCalendarCollapsed(collapsed) {
  state.calendarCollapsed = collapsed
  await nextTick()
  const nextButton = collapsed ? showCalendarButton.value : hideCalendarButton.value
  nextButton?.focus()
}
async function onDialogClose() {
  const returningToCall = panel.value === 'room' && state.room
  panel.value = ''
  if (returningToCall) {
    await nextTick()
    miniPlayer.value?.focus()
  }
}
function search() {
  if (query.value.trim()) window.location.assign('https://www.google.com/search?q=' + encodeURIComponent(query.value.trim()))
}
function completeStep() {
  state.progress[selected.value.id] = index.value + 1
  tell('Step marked complete.')
}
function enterRoom({ name = '', topic, focusEndsAt = null }) {
  if (isFocusCall.value && name) return
  if (state.room?.buddy !== name) {
    state.room = {
      buddy: name, topic, focusEndsAt,
      mic: state.callPreferences.micOn, camera: state.callPreferences.cameraOn, screen: false
    }
  }
  open('room')
}
function openFocus() {
  tickFocus()
  focusMinutes.value = state.focusMinutes
  focusOpen.value = false
  open('focus')
}
function startFocus() {
  const minutes = focusMinutes.value
  if (state.focusSession || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) return
  if (focusOpen.value && state.room) return

  focusNow.value = Date.now()
  const endsAt = focusNow.value + minutes * 60000
  const blockedSites = enabledBlockedSites.value.map(site => site.url)
  state.focusMinutes = minutes
  state.focusSession = { endsAt, blockedSites }

  if (focusOpen.value) {
    openFocusRoom()
  } else {
    close()
    tell(blockedSites.length
      ? `Focus session started · ${blockedSites.length} ${blockedSites.length === 1 ? 'website' : 'websites'} blocked.`
      : 'Focus session started.')
  }
}
function openFocusRoom() {
  tickFocus()
  if (!state.focusSession || state.room) return
  enterRoom({ topic: 'Open focus session', focusEndsAt: state.focusSession.endsAt })
}
function endFocus(message = 'Focus session ended.') {
  const closesCall = isFocusCall.value
  state.focusSession = null
  if (closesCall) state.room = null
  if (panel.value === 'focus' || (closesCall && panel.value === 'room')) {
    if (modal.value?.open) close()
    else panel.value = ''
  }
  tell(message)
}
function tickFocus() {
  focusNow.value = Date.now()
  if (state.focusSession && state.focusSession.endsAt <= focusNow.value) endFocus('Focus session complete.')
}
function leaveRoom() {
  const closesFocusRoom = isFocusCall.value
  state.room = null
  if (closesFocusRoom) {
    open('focus')
    return
  }
  close()
  tell('You left the session.')
}
</script>

<template>
  <div v-if="showCustomBackground" class="custom-bg-layer" aria-hidden="true" :style="customBgStyle"></div>
  <header v-show="!settingsOpen" class="toolbar">
    <h1 class="brand-title mobile-title"><LotusLogo :size="28"/>The Locus</h1>
    <button v-if="showCalendar && state.calendarCollapsed" ref="showCalendarButton" type="button"
      class="outlined calendar-toggle show-calendar" aria-controls="calendar-view" aria-expanded="false"
      @click="setCalendarCollapsed(false)">
      <Icon name="calendar"/>Show calendar
    </button>
    <nav aria-label="Study tools">
      <button class="primary focus-button" :class="{ 'is-active': state.focusSession }" :aria-label="state.focusSession ? 'Focus session controls' : 'Focus'" @click="openFocus">
        <Icon name="timer" :size="20"/>{{ state.focusSession ? 'Focusing' : 'Focus' }}
      </button>
      <button class="quiet settings-button" title="Settings" aria-label="Settings" @click="openSettings"><Icon name="settings" :size="21"/></button>
    </nav>
  </header>

  <nav class="mobile-nav" aria-label="Main navigation">
    <button class="primary focus-button mobile-focus-button" :class="{ 'is-active': state.focusSession }" :aria-label="state.focusSession ? 'Focus session controls' : 'Focus'" @click="openFocus">
      <Icon name="timer" :size="20"/>{{ state.focusSession ? 'Focusing' : 'Focus' }}
    </button>
    <div class="mobile-nav-items">
      <button v-for="view in mobileViews" :key="view.id" type="button"
        :aria-current="!settingsOpen && activeView === view.id ? 'page' : undefined" :aria-controls="`${view.id}-view`"
        :aria-label="view.id === 'calls' ? (state.hideFriends ? view.label : `${view.label}, ${onlineCount} online`) : undefined"
        @click="showView(view.id)">
        <span class="mobile-nav-icon" aria-hidden="true">
          <Icon :name="view.icon" :size="21"/>
          <span v-if="view.id === 'calls' && !state.hideFriends" class="online-count">{{ onlineCount }}</span>
        </span>
        {{ view.label }}
      </button>
    </div>
  </nav>

  <SettingsPage v-if="settingsOpen" ref="settingsPage" :class="{ 'with-mini-player': state.room }"
    v-model:profile="state.profile" v-model:canvas="state.canvas" v-model:calendar="state.calendar"
    v-model:hide-deadlines="state.hidden" v-model:hide-friends="state.hideFriends"
    v-model:call-preferences="state.callPreferences" v-model:blocked-sites="state.blockedSites"
    v-model:theme="state.theme" :focus-active="Boolean(state.focusSession)" :sessions="sessions"
    @back="closeSettings" @edit-session="editSession"/>

  <main v-show="!settingsOpen" class="workspace"
    :class="{ 'with-calendar': showCalendar && !state.calendarCollapsed, 'with-mini-player': state.room }" :data-view="activeView">
    <aside id="calendar-view" class="calendar-rail"
      :class="{ 'calendar-unavailable': !showCalendar, 'calendar-collapsed': state.calendarCollapsed }" aria-label="Calendar and sessions">
      <div class="calendar-heading">
        <h2 class="calendar-title">Calendar</h2>
        <button ref="hideCalendarButton" type="button" class="quiet calendar-toggle"
          aria-label="Hide calendar" aria-controls="calendar-view" aria-expanded="true" @click="setCalendarCollapsed(true)">
          <Icon name="back" :size="16"/>Hide
        </button>
      </div>
      <StudyCalendar v-if="showCalendar" :assignments="tasks" :sessions="sessions" :due="due" :today="now"
        :show-deadlines="state.canvas && !state.hidden" :show-sessions="state.calendar" @edit="editSession"/>
      <template v-if="state.calendar">
        <div class="section-head"><h2>Study sessions</h2>
          <div v-if="lastPage" class="agenda-controls">
            <button aria-label="Previous sessions" :disabled="!agendaPage" @click="agendaPage--">‹</button>
            <button aria-label="Next sessions" :disabled="agendaPage >= lastPage" @click="agendaPage++">›</button>
          </div>
        </div>
        <button v-for="session in sessions.slice(agendaPage * 3, agendaPage * 3 + 3)" :key="session.id" class="agenda-entry" @click="editSession(session.id)">
          <strong>{{ session.task.title }}</strong><span>{{ slotLabel(session.start) }}</span>
        </button>
        <p v-if="!sessions.length" class="detail">No upcoming sessions.</p>
      </template>
      <div v-else class="calendar-setup">
        <p>{{ showCalendar ? 'Connect a calendar to schedule study sessions.' : 'Connect a calendar to see your study schedule.' }}</p>
        <button class="outlined" @click="openSettings">Open settings</button>
      </div>
    </aside>

    <div class="study-home">
      <div id="home-view" class="home-view">
        <template v-for="section in homeSectionOrder" :key="section">
          <section v-if="section === 'search'" class="search-area" aria-label="Search and shortcuts">
            <h1 class="brand-title desktop-title"><LotusLogo :size="42"/>The Locus</h1>
            <form class="search-box" role="search" @submit.prevent="search">
              <button type="submit" aria-label="Search Google"><img :src="googleLogo" width="21" height="21" alt=""></button>
              <input v-model="query" aria-label="Search Google" placeholder="Search Google" type="search" enterkeyhint="search" required>
            </form>
            <nav v-if="!state.focusSession" class="quick-links" aria-label="Study shortcuts">
              <a v-for="link in quickLinks" :key="link.href" :href="link.href">
                <img :src="link.logo" width="20" height="20" alt="">
                {{ link.label }}
              </a>
            </nav>
          </section>

          <template v-else>
            <div v-if="state.focusSession" class="focus-status-pill" role="status">
              <span class="focus-status-text">
                <span class="focus-dot" aria-hidden="true"></span>
                <strong>Focus mode active</strong>
                <span class="detail">
                  {{ state.focusSession.blockedSites?.length
                    ? `${state.focusSession.blockedSites.length} ${state.focusSession.blockedSites.length === 1 ? 'site' : 'sites'} blocked`
                    : 'No sites blocked' }}
                </span>
              </span>
              <button type="button" class="text-button" @click="openFocus">Session controls</button>
            </div>
            <section class="next-card" aria-labelledby="next-title">
            <div class="card-head">
              <h2 id="next-title">Next step</h2>
              <span v-if="state.canvas && prompt" class="step-count">Step {{ index + 1 }} of {{ selected.steps.length }}</span>
              <label v-if="state.canvas && selected" class="select-wrap">
                <select :value="selected.id" @change="choice = $event.target.value" aria-label="Choose assignment">
                  <option v-for="task in upcoming" :key="task.id" :value="task.id">{{ task.title }}</option>
                </select>
                <Icon name="down" :size="15"/>
              </label>
            </div>
            <template v-if="state.canvas && selected">
              <div class="prompt-row">
                <p class="prompt" aria-live="polite">{{ prompt || 'All steps complete.' }}</p>
                <button v-if="prompt" class="outlined" @click="completeStep"><Icon name="check" :size="16"/>Mark done</button>
              </div>
              <div v-if="state.calendar && saved" class="schedule">
                <Icon name="calendar"/>
                <button class="text-button" @click="editSession(saved.id)"><span class="schedule-label">Scheduled study</span><span>{{ slotLabel(saved.start) }}</span></button>
              </div>
            </template>
            <div v-else-if="!state.canvas" class="empty"><p>Connect Canvas to see your next step.</p><button class="outlined" @click="openSettings">Open settings</button></div>
            <p v-else class="empty">No upcoming assignments.</p>
          </section>
          </template>
        </template>

        <section class="deadlines-view" :class="{ collapsed: state.hidden }" aria-labelledby="deadlines-title">
          <div class="section-head">
            <h2 id="deadlines-title">Upcoming deadlines</h2>
            <button class="text-button muted" :aria-expanded="!state.hidden" aria-controls="deadline-list"
              :aria-label="state.hidden ? 'Show deadlines' : 'Hide deadlines'"
              @click="state.hidden = !state.hidden">{{ state.hidden ? 'Show' : 'Hide' }}</button>
          </div>
          <div v-show="!state.hidden" id="deadline-list">
            <ul v-if="state.canvas && upcoming.length">
              <li v-for="task in upcoming" :key="task.id" class="list-row">
                <div><span class="row-title">{{ task.title }}</span><span class="detail">{{ task.course }}</span></div>
                <div class="due"><span>{{ dateLabel(due(task)) }}</span><span class="detail">{{ timeLabel(due(task)) }}</span></div>
              </li>
            </ul>
            <p v-else class="detail list-empty">{{ state.canvas ? 'No upcoming deadlines.' : 'Canvas is disconnected.' }}</p>
          </div>
        </section>
      </div>

      <section id="calls-view" class="calls-view" :class="{ collapsed: state.hideFriends }" aria-labelledby="buddy-title">
        <div class="section-head">
          <h2 id="buddy-title">Friends</h2>
          <div class="section-head-actions">
            <button v-if="state.room" class="text-button" @click="open('room')">Open call</button>
            <button class="text-button muted" :aria-expanded="!state.hideFriends" aria-controls="friends-list"
              :aria-label="state.hideFriends ? 'Show friends' : 'Hide friends'"
              @click="state.hideFriends = !state.hideFriends">{{ state.hideFriends ? 'Show' : 'Hide' }}</button>
          </div>
        </div>
        <div v-show="!state.hideFriends" id="friends-list">
          <label class="buddy-filter"><input v-model="favouritesOnly" type="checkbox"> Favourites only</label>
          <p v-if="!visibleBuddies.length" class="detail">No favourites currently studying.</p>
          <ul aria-label="Currently studying">
            <li v-for="buddy in visibleBuddies" :key="buddy.name" class="list-row">
              <div class="person"><span class="avatar" aria-hidden="true">{{ buddy.name[0] }}</span><div><span class="row-title">{{ buddy.name }}</span><span class="detail">Studying · {{ buddy.topic }}</span></div></div>
              <div class="buddy-actions">
                <button class="star" :aria-label="(state.favourites.includes(buddy.name) ? 'Remove from favourites: ' : 'Add to favourites: ') + buddy.name" :aria-pressed="state.favourites.includes(buddy.name)" @click="toggleFavourite(buddy.name)">{{ state.favourites.includes(buddy.name) ? '★' : '☆' }}</button>
                <button class="outlined small" :disabled="isFocusCall" :aria-label="'Open study session with ' + buddy.name" @click="enterRoom(buddy)">{{ state.room?.buddy === buddy.name ? 'Open' : 'Join' }}</button>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </div>
  </main>

  <button v-if="state.room && !panel" ref="miniPlayer" class="mini-player" :aria-label="'Expand call: ' + state.room.topic" @click="open('room')">
    <span class="mini-avatar" aria-hidden="true">{{ state.room.buddy?.[0] || selfInitial }}</span>
    <span class="mini-info"><strong>{{ state.room.topic }}</strong><small>{{ state.room.buddy ? 'With ' + state.room.buddy : 'Hosting' }} · {{ state.room.screen ? 'Sharing screen' : (state.room.mic ? 'Mic on' : 'Mic off') }}</small></span>
    <Icon name="expand"/>
  </button>

  <dialog ref="modal" :class="{ 'call-window': panel === 'room', 'focus-dialog': panel === 'focus' }" aria-labelledby="dialog-title" @close="onDialogClose" @click="event => { if (event.target === modal && (event.offsetX < 0 || event.offsetX > modal.clientWidth || event.offsetY < 0 || event.offsetY > modal.clientHeight)) close() }">
    <div class="dialog-head">
      <button v-if="panel === 'room'" class="outlined" @click="close">Back to The Locus</button>
      <h2 id="dialog-title" ref="dialogHeading" tabindex="-1">{{ panel === 'room' ? state.room?.topic : panel === 'session' ? 'Study session' : 'Focus session' }}</h2>
      <button v-if="panel !== 'room'" class="icon-button" aria-label="Close dialog" @click="close"><Icon name="close"/></button>
    </div>
    <template v-if="panel === 'focus'">
      <div v-if="state.focusSession" class="focus-summary">
        <p class="detail">{{ isFocusCall ? 'Room open to friends' : 'Room closed' }}</p>
        <p class="countdown" role="timer" aria-label="Time remaining">{{ focusTime }}</p>
        <div class="focus-actions">
          <button v-if="isFocusCall" class="text-button" @click="open('room')">Return to call</button>
          <button class="outlined" :disabled="Boolean(state.room) && !isFocusCall"
            @click="isFocusCall ? leaveRoom() : openFocusRoom()">{{ isFocusCall ? 'Close room' : 'Open room' }}</button>
          <button class="primary" @click="endFocus()">End session</button>
        </div>
        <p v-if="state.room && !isFocusCall" class="detail">Leave your current call to open a room.</p>
        <div class="blocked-summary">
          <template v-if="state.focusSession.blockedSites?.length">
            <p class="detail">Blocked during this session (simulated)</p>
            <ul class="blocked-chips" aria-label="Blacklisted websites">
              <li v-for="site in state.focusSession.blockedSites" :key="site">{{ site }}</li>
            </ul>
          </template>
          <p v-else class="detail">No websites blocked for this session.</p>
        </div>
      </div>
      <form v-else class="focus-form" @submit.prevent="startFocus">
        <label class="field duration-field">Duration (minutes)
          <input v-model.number="focusMinutes" type="number" inputmode="numeric" min="1" max="180" step="1" required>
        </label>
        <div class="focus-distractions">
          <div class="focus-distractions-head">
            <strong>Blacklisted websites</strong>
            <span class="detail">Selected web addresses are marked blocked when you start. Simulated in this prototype.</span>
          </div>
          <DistractingAppsEditor v-model="state.blockedSites" compact />
        </div>
        <label class="switch-row">
          <span><strong>Open to friends</strong><span class="detail" id="focus-open-help">{{ state.room ? 'Leave the current call to host an open session.' : 'Starts a study call that friends can join.' }}</span></span>
          <input v-model="focusOpen" class="switch-input" type="checkbox" role="switch" aria-describedby="focus-open-help" :disabled="Boolean(state.room)">
        </label>
        <button class="primary" type="submit">Start focus</button>
      </form>
    </template>
    <template v-if="panel === 'session' && editing">
      <h3>{{ editing.task.title }}</h3>
      <p class="dialog-note">{{ slotLabel(editing.start) }}</p>
      <form @submit.prevent="reschedule">
        <label class="field">Reschedule to
          <select v-model="replacement" :disabled="!alternatives.length">
            <option disabled value="">{{ alternatives.length ? 'Choose an available time' : 'No free times before the deadline' }}</option>
            <option v-for="time in alternatives" :key="time" :value="time">{{ slotLabel(time) }}</option>
          </select>
        </label>
        <button class="primary" :disabled="!replacement">Reschedule</button>
      </form>
      <div class="session-actions">
        <button class="text-button" @click="removeSession">Remove this session</button>
        <button class="text-button" @click="avoidTime">Avoid {{ new Date(editing.start).toLocaleDateString('en-GB', { weekday: 'long' }) }}s at {{ timeLabel(editing.start) }} in future</button>
      </div>
    </template>
    <template v-if="panel === 'room' && state.room">
      <p class="call-meta">{{ state.room.buddy ? '2 participants' : '1 participant' }}</p>
      <div v-if="state.room.screen" class="shared-stage">
        <Icon name="share" :size="30"/><span>Your shared screen</span>
      </div>
      <div class="call-gallery" :class="{ sharing: state.room.screen }">
        <div v-if="state.room.buddy" class="call-tile">
          <span aria-hidden="true" class="call-avatar">{{ state.room.buddy[0] }}</span>
          <span class="tile-name">{{ state.room.buddy }} · Host</span>
        </div>
        <div class="call-tile self">
          <Icon v-if="state.room.camera" name="camera" :size="38"/>
          <span v-else aria-hidden="true" class="call-avatar">{{ selfInitial }}</span>
          <span class="tile-name"><Icon :name="state.room.mic ? 'mic' : 'muted'" :size="15"/>{{ selfName }}{{ state.room.buddy ? '' : ' · Host' }}{{ state.room.camera ? ' · Camera on' : '' }}</span>
        </div>
      </div>
      <div class="call-controls" role="group" aria-label="Call controls">
        <button :aria-pressed="state.room.mic" aria-label="Microphone" @click="state.room.mic = !state.room.mic"><Icon :name="state.room.mic ? 'mic' : 'muted'"/>Mic {{ state.room.mic ? 'on' : 'off' }}</button>
        <button :aria-pressed="state.room.camera" aria-label="Camera" @click="state.room.camera = !state.room.camera"><Icon name="camera"/>Camera {{ state.room.camera ? 'on' : 'off' }}</button>
        <button :aria-pressed="state.room.screen" aria-label="Share screen" @click="state.room.screen = !state.room.screen"><Icon name="share"/>{{ state.room.screen ? 'Stop sharing' : 'Share screen' }}</button>
        <button class="hang-up" @click="leaveRoom"><Icon name="leave"/>{{ isFocusCall ? 'Close room' : 'Leave' }}</button>
      </div>
    </template>
  </dialog>
  <div role="status" aria-live="polite" class="toast" :class="{ visible: notice }">{{ notice }}</div>
</template>


