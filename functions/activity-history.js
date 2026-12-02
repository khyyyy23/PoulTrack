const { createHash } = require('node:crypto')
const tracked = new Set(['automationLogs','automation','schedules','wasteLogs','compostReadings','pickups','batchReports'])
const historyKey = (eventId, recordId) => createHash('sha256').update(`${eventId}:${recordId}`).digest('hex')
const recordChange = (source, recordId, before, after, occurredAt) => {
  if (!tracked.has(source) || JSON.stringify(before) === JSON.stringify(after)) return null
  if ((after ?? before) === null || typeof (after ?? before) !== 'object') return null
  return {source,recordId,operation:after===null?'deleted':before===null?'created':'updated',occurredAt,data:after || before, ...(before && after ? {previousData:before}: {})}
}
const telemetryMap = payload => {
  if (!payload || typeof payload !== 'object') return {}
  const direct = ['temperature','temperatureC','tempC','humidity','feedLevel','feedDispensedKg','waterDispensedL','deviceId','updatedAt','timestamp','feederEmpty'].some(key=>payload[key]!==undefined)
  return direct ? { [payload.deviceId || 'latest']:payload } : Object.fromEntries(Object.entries(payload).filter(([,r])=>r && typeof r==='object').map(([key,r])=>[key,{deviceId:r.deviceId || key,...r}]))
}
const telemetryChanges = (before, after, occurredAt) => {
  const old=telemetryMap(before), next=telemetryMap(after)
  return Object.entries(next).filter(([key,reading])=>JSON.stringify(old[key])!==JSON.stringify(reading)).map(([recordId,data])=>({source:'iotReadings',recordId,operation:'reading',occurredAt,data}))
}
module.exports={historyKey,recordChange,telemetryChanges,telemetryMap}
