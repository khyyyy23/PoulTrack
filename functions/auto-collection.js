const { createHash } = require('node:crypto')
const { dueOccurrence } = require('./auto-feeding')
const stamp = record => new Date(record?.updatedAt || record?.timestamp || record?.readAt || record?.createdAt || 0).getTime()
const planCollection = (user, now) => {
  if (user?.automation?.wasteCollection?.enabled !== true) return undefined
  const telemetry = user.iotReadings || {}
  const reading = stamp(telemetry) > 0 ? telemetry : Object.values(telemetry).filter(value => value && typeof value === 'object').sort((a,b) => stamp(b)-stamp(a))[0]
  if (!reading || !Number.isFinite(stamp(reading)) || now-stamp(reading) > 120000 || stamp(reading) > now) return undefined
  const runs = user.automationLogs || {}
  if (Object.values(runs).some(run => run.system === 'wasteCollection' && (run.status === 'running' || run.status === 'pending' && (!run.expiresAt || new Date(run.expiresAt).getTime() > now)))) return undefined
  const schedule = Object.entries(user.schedules || {}).find(([id, item]) => {
    if (item.type !== 'wasteCollection') return false
    const occurrence = dueOccurrence({ ...item, type:'feeding' }, now)
    const key = occurrence && `collection_${createHash('sha256').update(`${id}:${occurrence}`).digest('hex')}`
    return key && !runs[key]
  })
  if (!schedule) return undefined
  const [id, item] = schedule
  const occurrence = dueOccurrence({ ...item, type:'feeding' }, now)
  const key = `collection_${createHash('sha256').update(`${id}:${occurrence}`).digest('hex')}`
  user.automationLogs ||= {}
  user.automationLogs[key] = { system:'wasteCollection', action:'collect', mode:'auto', trigger:'schedule', scheduleId:id, house:reading.house || 'Main poultry house', status:'pending', createdAt:new Date(now).toISOString(), updatedAt:new Date(now).toISOString(), expiresAt:new Date(now+120000).toISOString() }
  return user
}
const recordCollection = (user, id, uid) => {
  const run = user?.automationLogs?.[id]
  if (run?.system !== 'wasteCollection' || run.status !== 'completed') return undefined
  const rawWeight = run.wasteCollectedKg ?? run.collectedWasteKg ?? run.weightKg
  const weight = Number(rawWeight)
  if (rawWeight === null || rawWeight === undefined || rawWeight === '' || !Number.isFinite(weight) || weight <= 0) return undefined
  const key = `collection_${id}`
  if (user.wasteLogs?.[key]) return undefined
  user.wasteLogs ||= {}
  user.wasteLogs[key] = { ownerUid:uid, batchId:run.batchId || `AUTO-${id}`, weightKg:weight, source:'automatedCollection', collectionId:id, deviceId:run.deviceId || '', house:run.house || 'Main poultry house', photoUrl:'', createdAt:run.completedAt || run.updatedAt, updatedAt:run.updatedAt }
  return user
}
module.exports = { planCollection, recordCollection }
