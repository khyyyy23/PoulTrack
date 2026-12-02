const { createHash } = require('node:crypto')
const FRESH_MS = 120000
const keys = ['feedLevel', 'feedPercent', 'feedPercentage', 'feedingLevel', 'feederFillPercent', 'feedRemainingPct', 'feedInFeederKg', 'feedRemainingKg', 'feedAmountKg', 'feederFeedKg', 'feedWeight']
const timestamp = reading => new Date(reading?.updatedAt || reading?.timestamp || reading?.readAt || reading?.createdAt || 0).getTime()
const latestReading = payload => {
  if (!payload || typeof payload !== 'object') return null
  const direct = keys.some(key => payload[key] !== undefined) || typeof payload.feederEmpty === 'boolean'
  return direct ? payload : Object.values(payload).filter(value => value && typeof value === 'object').sort((a,b) => timestamp(b)-timestamp(a))[0] || null
}
const feederEmpty = reading => {
  if (typeof reading?.feederEmpty === 'boolean') return reading.feederEmpty
  for (const key of keys) {
    const value = reading?.[key]
    if (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))) return Number(value) <= 0
  }
  return null
}
const dueOccurrence = (schedule, now) => {
  if (schedule.type !== 'feeding' || !/^\d{2}:\d{2}$/.test(schedule.time || '')) return null
  // Schedules in this single-house installation use Asia/Singapore (UTC+08:00).
  const localDay = new Date(now + 8*3600000).toISOString().slice(0,10)
  const day = schedule.recurrence === 'daily' ? localDay : schedule.date
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return null
  const due = new Date(`${day}T${schedule.time}:00+08:00`).getTime()
  return Number.isFinite(due) && now >= due && now-due < FRESH_MS ? `${day}-${schedule.time}` : null
}
// Pure transaction planner. Every invocation rechecks the authoritative enabled flag.
const planFeeding = (user, reason, now) => {
  if (!user || user.automation?.feeding?.enabled !== true) return undefined
  const reading = latestReading(user.iotReadings)
  if (!reading || !Number.isFinite(timestamp(reading)) || now-timestamp(reading) > FRESH_MS || timestamp(reading) > now) return undefined
  const empty = feederEmpty(reading)
  const state = user.automationState?.feeding || {}
  let occurrence = null
  if (reason === 'schedule') {
    const due = Object.entries(user.schedules || {}).find(([id, schedule]) => {
      const slot = dueOccurrence(schedule, now)
      return slot && !state.executions?.[createHash('sha256').update(`${id}:${slot}`).digest('hex')]
    })
    if (!due) return undefined
    occurrence = createHash('sha256').update(`${due[0]}:${dueOccurrence(due[1], now)}`).digest('hex')
  } else {
    if (empty === false && state.emptyLatched) {
      user.automationState.feeding.emptyLatched = false
      return user
    }
    if (empty !== true || state.emptyLatched) return undefined
  }
  const active = Object.values(user.automationLogs || {}).some(log => log.system === 'feeding' && ['pending','running'].includes(log.status) && (log.status === 'running' || !log.expiresAt || new Date(log.expiresAt).getTime() > now))
  if (active) return undefined
  const key = occurrence ? `scheduled_${occurrence}` : `empty_${createHash('sha256').update(String(timestamp(reading))).digest('hex')}`
  if (user.automationLogs?.[key]) return undefined
  user.automationLogs ||= {}
  user.automationState ||= {}
  user.automationState.feeding ||= {}
  const nextState = user.automationState.feeding
  if (occurrence) { nextState.executions ||= {}; nextState.executions[occurrence] = new Date(now).toISOString() }
  if (empty === true) nextState.emptyLatched = true
  user.automationLogs[key] = { system:'feeding', mode:'auto', action:'feed', trigger:reason === 'schedule' ? 'schedule' : 'empty', house:reading.house || 'Main poultry house', status:'pending', createdAt:new Date(now).toISOString(), updatedAt:new Date(now).toISOString(), expiresAt:new Date(now+FRESH_MS).toISOString() }
  return user
}
module.exports = { planFeeding, dueOccurrence, feederEmpty }
