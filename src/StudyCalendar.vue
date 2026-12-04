<script setup>
import { computed, ref } from 'vue'
import { slotLabel, timeLabel } from './study.js'

const props = defineProps({
  assignments: Array, sessions: Array, due: Function, showDeadlines: Boolean,
  showSessions: Boolean, today: Number
})
defineEmits(['edit'])
const month = ref(new Date(new Date(props.today).getFullYear(), new Date(props.today).getMonth(), 1))
const hover = ref(null)
const focus = ref(null)
const pinned = ref(null)
const monthName = computed(() => month.value.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))
const offset = computed(() => (month.value.getDay() + 6) % 7)
const days = computed(() => new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0).getDate())
const currentDay = computed(() => {
  const today = new Date(props.today)
  if (today.getFullYear() === month.value.getFullYear() && today.getMonth() === month.value.getMonth()) {
    return today.getDate()
  }
  return null
})
const entries = computed(() => {
  const result = {}
  function add(when, kind, label, id) {
    const date = new Date(when)
    if (date.getFullYear() !== month.value.getFullYear() || date.getMonth() !== month.value.getMonth()) return
    const day = date.getDate()
    ;(result[day] ||= []).push({ when, kind, label, id })
  }
  for (const task of props.assignments) {
    const deadline = props.due(task)
    if (props.showDeadlines) add(deadline, 'deadline', task.title + ' due at ' + timeLabel(deadline))
  }
  if (props.showSessions) {
    for (const session of props.sessions) {
      add(session.start, 'session', session.task.title + ' · ' + slotLabel(session.start), session.id)
    }
  }
  for (const items of Object.values(result)) items.sort((a, b) => a.when - b.when)
  return result
})
const activeDay = computed(() => hover.value ?? focus.value ?? pinned.value)
function move(delta) {
  month.value = new Date(month.value.getFullYear(), month.value.getMonth() + delta, 1)
  hover.value = focus.value = pinned.value = null
}
function dayLabel(day) {
  return day + ' ' + monthName.value + '. ' + entries.value[day].map(item => item.label).join('. ')
}
function previewDay(event, day) {
  if (event.pointerType === 'mouse') hover.value = day
}
</script>

<template>
  <section class="study-calendar" aria-label="Study calendar">
    <div class="month-head">
      <h3 aria-live="polite">{{ monthName }}</h3>
      <div><button aria-label="Previous month" @click="move(-1)">‹</button><button aria-label="Next month" @click="move(1)">›</button></div>
    </div>
    <div class="month-grid">
      <span v-for="weekday in ['Mo','Tu','We','Th','Fr','Sa','Su']" :key="weekday" class="weekday">{{ weekday }}</span>
      <span v-for="n in offset" :key="'blank' + n"></span>
      <template v-for="day in days" :key="day">
        <button v-if="entries[day]" class="event-day"
          :class="{ deadline: entries[day].some(e => e.kind === 'deadline'), session: entries[day].some(e => e.kind === 'session') }"
          :aria-label="dayLabel(day)" :aria-current="day === currentDay ? 'date' : undefined" :aria-pressed="pinned === day"
          @pointerenter="previewDay($event, day)" @pointerleave="hover = null"
          @focus="focus = $event.target.matches(':focus-visible') ? day : null" @blur="focus = null"
          @click="pinned = pinned === day ? null : day"
          @keydown.esc="hover = focus = pinned = null">{{ day }}</button>
        <span v-else :aria-current="day === currentDay ? 'date' : undefined">{{ day }}</span>
      </template>
    </div>
    <div class="calendar-key"><span v-if="showDeadlines" class="deadline">Deadline</span><span v-if="showSessions" class="session">Study session</span></div>
    <ul v-if="entries[activeDay]" class="calendar-details">
      <li v-for="entry in entries[activeDay]" :key="entry.label">
        <button v-if="entry.id" class="text-button" @click="$emit('edit', entry.id)">{{ entry.label }}</button>
        <span v-else>{{ entry.label }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.study-calendar { max-width: 21rem; margin: 1rem 0; font-size: .875rem; }
.month-head, .month-head div, .calendar-key { display: flex; align-items: center; }
.month-head { justify-content: space-between; margin-bottom: .4rem; }
.month-head h3 { margin: 0; font-size: .95rem; }
.month-head button { width: 2rem; height: 2rem; font-size: 1.35rem; }
.month-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: .15rem; text-align: center; }
.month-grid > * { display: grid; place-items: center; min-height: 1.85rem; }
.weekday { color: var(--muted); font-weight: 500; }
.event-day { font-weight: 600; }
.deadline { --mark: #f7dfbe; }
.session { --mark: var(--calendar-session); }
.event-day { background: var(--mark); }
.event-day.deadline.session { background: linear-gradient(135deg, #f7dfbe 50%, var(--calendar-session) 50%); }
.month-grid [aria-current="date"] { font-weight: 700; text-decoration: underline; text-underline-offset: .2em; }
.event-day[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--accent); }
.calendar-key { gap: 1rem; margin-top: .7rem; color: var(--muted); }
.calendar-key span::before { content: ''; display: inline-block; width: .7rem; height: .7rem; margin-right: .35rem; border-radius: var(--corner-radius); background: var(--mark); }
.calendar-details { margin-top: .65rem; padding: .6rem .75rem; border-radius: var(--corner-radius); background: var(--accent-soft); line-height: 1.5; }
@media (width < 72rem) {
  .month-head button { width: 2.75rem; height: 2.75rem; }
  .month-grid { grid-template-columns: repeat(7, minmax(0, 1fr)); }
  .month-grid > * { min-height: 2.75rem; }
  .month-grid .weekday { min-height: 1.75rem; }
  .calendar-details button { min-height: 2.75rem; }
}
</style>
