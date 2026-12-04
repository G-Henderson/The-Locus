import { normalizeTheme } from './theme.js'

export const tasks = [
  { id: 'hci', title: 'HCI design report', course: 'Human–Computer Interaction', days: 2, hour: 17,
    steps: ['Write the first heading in your report.', 'Add one observation from a student interview.', 'Describe the design decision that observation informed.'] },
  { id: 'algorithms', title: 'Algorithms problem sheet', course: 'Algorithms and Data Structures', days: 4, hour: 12,
    steps: ['Read the first problem and underline its inputs.', 'Work through one example by hand.', 'Write down the steps your example followed.'] },
  { id: 'database', title: 'Database schema draft', course: 'Database Systems', days: 6, hour: 16,
    steps: ['List three things your database needs to store.', 'Sketch the links between those three entities.', 'Give each entity a primary key.'] }
]

export const buddies = [
  { name: 'Maya', topic: 'Interaction design' },
  { name: 'Leo', topic: 'Database revision' }
]

export function dateAt(day, offset, hour, minute = 0) {
  const date = new Date(day)
  date.setDate(date.getDate() + offset)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

export const timeLabel = value => new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const dateLabel = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const slotLabel = start => dateLabel(start) + ', ' + timeLabel(start) + '–' + timeLabel(start + 30 * 60000)

// Sample calendar contains recurring teaching events in local time.
const teaching = [
  { days: [1, 2, 3, 4, 5], start: 9, end: 11 },
  { days: [1, 2, 3, 4, 5], start: 14, end: 15 },
  { days: [2, 4], start: 12, end: 13 }
]
const halfHour = 30 * 60000

function freeStudyTimes(day) {
  const weekday = new Date(day).getDay()
  const weekend = weekday === 0 || weekday === 6
  const times = []
  for (let hour = weekend ? 11 : 9; hour < (weekend ? 15 : 17); hour += 0.5) {
    if (!teaching.some(event => event.days.includes(weekday) && event.start < hour + 0.5 && hour < event.end)) {
      times.push(hour)
    }
  }
  return times
}

export const sessionIds = task => [task.id, task.id + '-2']
export function weeklyTime(start) {
  return new Date(start).getDay() + '/' + timeLabel(start)
}

export function availableTimes(now, deadline, slots, avoided) {
  // Count how often each free time recurs in the previous teaching week.
  const frequency = new Map()
  for (let offset = -7; offset < 0; offset++) {
    for (const hour of freeStudyTimes(dateAt(now, offset, 0))) {
      frequency.set(hour, (frequency.get(hour) || 0) + 1)
    }
  }
  const reserved = new Set(Object.values(slots))
    const candidates = []
    for (let day = now; dateAt(day, 0, 0) < deadline; day = dateAt(day, 1, 0)) {
      for (const hour of freeStudyTimes(day)) {
        const start = dateAt(day, 0, Math.floor(hour), (hour % 1) * 60)
        if (start > now && start + halfHour <= deadline && !reserved.has(start) && !avoided.includes(weeklyTime(start))) {
          candidates.push({ start, repeats: frequency.get(hour) || 0 })
        }
      }
    }
    candidates.sort((a, b) => b.repeats - a.repeats || a.start - b.start)
    return candidates.map(candidate => candidate.start)
}

export function scheduleStudies(upcoming, now, due, slots, progress, removed, avoided) {
  for (const task of upcoming) {
    if (progress[task.id] >= task.steps.length) continue
    for (const id of sessionIds(task)) {
      if (slots[id] || removed.includes(id)) continue
      const choices = availableTimes(now, due(task), slots, avoided)
      // Space the two sessions across days when the deadline allows it.
      const first = slots[task.id]
      const next = first && choices.find(start => start >= dateAt(first, 1, 0))
      if (choices.length) slots[id] = next || choices[0]
    }
  }
}

const LEGACY_APP_URLS = {
  instagram: 'instagram.com',
  youtube: 'youtube.com',
  facebook: 'facebook.com',
  amazon: 'amazon.co.uk',
  netflix: 'netflix.com',
  'bbc news': 'bbc.co.uk/news',
  bbc: 'bbc.co.uk/news'
}

const DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/

export const DEFAULT_BLOCKED_SITES = [
  { id: 'instagram-com', url: 'instagram.com', enabled: true },
  { id: 'youtube-com', url: 'youtube.com', enabled: true },
  { id: 'facebook-com', url: 'facebook.com', enabled: true },
  { id: 'amazon-co-uk', url: 'amazon.co.uk', enabled: true },
  { id: 'netflix-com', url: 'netflix.com', enabled: true },
  { id: 'bbc-co-uk-news', url: 'bbc.co.uk/news', enabled: true }
]

export function createDefaultBlockedSites() {
  return DEFAULT_BLOCKED_SITES.map(site => ({ ...site }))
}

export function normalizeWebAddress(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) return null

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    return null
  }

  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) return null

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
  if (!DOMAIN_PATTERN.test(host)) return null

  const path = parsed.pathname.replace(/\/+/g, '/').replace(/\/+$/, '')
  const normalized = `${host}${path}`
  return normalized.length <= 120 ? normalized : null
}

function makeSiteId(url, usedIds) {
  const base = url.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site'
  let id = base
  let suffix = 2
  while (usedIds.has(id)) {
    id = `${base}-${suffix++}`
  }
  usedIds.add(id)
  return id
}

function migrateSiteValue(raw) {
  if (typeof raw !== 'string') return null
  const mapped = LEGACY_APP_URLS[raw.trim().toLowerCase()] || raw
  return normalizeWebAddress(mapped)
}

export function normalizeBlockedSites(list) {
  if (!Array.isArray(list)) return createDefaultBlockedSites()
  const seenUrls = new Set()
  const usedIds = new Set()
  const normalized = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const url = migrateSiteValue(typeof item.url === 'string' ? item.url : item.name)
    if (!url || seenUrls.has(url)) continue
    seenUrls.add(url)
    const rawId = typeof item.id === 'string' ? item.id.trim() : ''
    const id = rawId && !usedIds.has(rawId) ? (usedIds.add(rawId), rawId) : makeSiteId(url, usedIds)
    normalized.push({
      id,
      url,
      enabled: item.enabled !== false
    })
  }
  return normalized
}

export function loadState() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem('central-study-v1') || '{}') || {} } catch {}
  const fresh = !saved.anchor || dateAt(saved.anchor, 6, 16) <= Date.now()
  const rawSessionSites = saved.focusSession?.blockedSites ?? saved.focusSession?.blockedApps
  return {
    anchor: fresh ? Date.now() : saved.anchor,
    progress: {},
    slots: fresh ? {} : saved.slots || {},
    removed: fresh ? [] : saved.removed || [],
    avoided: saved.avoided || [],
    calendar: saved.calendar ?? true, canvas: saved.canvas ?? true,
    calendarCollapsed: saved.calendarCollapsed ?? false,
    hidden: saved.hidden ?? false, hideFriends: saved.hideFriends ?? false,
    favourites: saved.favourites || [], room: saved.room || null,
    theme: normalizeTheme(saved.theme),
    profile: saved.profile || null,
    callPreferences: {
      microphoneId: '', speakerId: '', cameraId: '', micOn: false, cameraOn: false,
      ...saved.callPreferences
    },
    focusMinutes: saved.focusMinutes ?? 25,
    focusSession: saved.focusSession && typeof saved.focusSession.endsAt === 'number'
      ? {
          endsAt: saved.focusSession.endsAt,
          blockedSites: Array.isArray(rawSessionSites)
            ? rawSessionSites.map(migrateSiteValue).filter(Boolean)
            : []
        }
      : null,
    blockedSites: normalizeBlockedSites(saved.blockedSites ?? saved.distractingApps)
  }
}

