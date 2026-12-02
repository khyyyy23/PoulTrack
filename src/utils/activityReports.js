import { i18n } from '../i18n'
﻿export const sourceLabels = { iotReadings:'Device reading', automationLogs:'Automation', automation:'Mode settings', schedules:'Schedule', wasteLogs:'Fertilizer / waste', compostReadings:'Composting', pickups:'Pickup', batchReports:'Batch report' }
const stamp = data => data.updatedAt || data.timestamp || data.readAt || data.createdAt || ''
const metric = (data, keys) => { for(const key of keys) { const v=data[key]; if(v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) return Number(v) } return null }
export const feedKeys=['feedDispensedKg','feedDispensed','dispensedFeedKg']
export const waterKeys=['waterDispensedL','waterDispensed','dispensedWaterL']
export const buildActivities = (archive, sources) => {
  const events=archive.map(event=>({ ...event, data:event.previousData ? { ...(event.data || {}), previousData: event.previousData } : event.data || {}, createdAt:event.occurredAt || stamp(event.data || {}), archived:true }))
  for(const [source,records] of Object.entries(sources)) for(const record of records) {
    const recordId=record.id || record.deviceId || 'latest'
    const exists=events.some(event=>event.source===source && (source==='iotReadings' ? stamp(event.data)===stamp(record) && (event.data.deviceId || '')===(record.deviceId || '') : event.recordId===recordId))
    if(!exists) events.push({id:`${source}:${recordId}:${stamp(record)}`,recordId,source,operation:'saved',createdAt:source==='iotReadings'?stamp(record):record.createdAt || stamp(record),data:record,archived:false})
  }
  return events.sort((a,b)=>(new Date(b.createdAt).getTime()||0)-(new Date(a.createdAt).getTime()||0))
}
export const consumptionSummary = events => {
  let feed=0,water=0,readings=0;const counters=new Map()
  const sorted=[...events].filter(e=>e.source==='iotReadings' && e.operation!=='deleted').sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt))
  const unique=new Map()
  for(const event of sorted) unique.set(`${event.data.deviceId || event.recordId}:${stamp(event.data) || event.id}`,event)
  for(const event of unique.values()){const d=event.data;readings++
    for(const [name,keys] of [['feed',feedKeys],['water',waterKeys]]){let value=metric(d,keys);if(value===null)continue
      if(d.consumptionMode==='cumulative'){const k=`${d.deviceId || event.recordId}:${name}`;const before=counters.get(k);counters.set(k,value);value=before===undefined?0:value>=before?value-before:value}
      if(value<0)continue;if(name==='feed')feed+=value;else water+=value
    }
  }
  return {feed,water,readings}
}
export const activityCsv = events => {
  const rows=[['Timestamp (Asia/Singapore)','Source','Record','Event','Status','Feed dispensed (kg)','Water dispensed (L)','All reported data (JSON)'],...events.map(e=>[formatActivityTime(e.createdAt),sourceLabels[e.source]||e.source,e.recordId,e.operation,e.data.status || '',e.source==='iotReadings'?metric(e.data,feedKeys)??'':'',e.source==='iotReadings'?metric(e.data,waterKeys)??'':'',JSON.stringify(e.data)])]
  return '\uFEFF'+rows.map(row=>row.map(v=>{let t=String(v??'');if(/^\s*[=+@-]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'}).join(',')).join('\r\n')
}
export const formatActivityTime = value => {const d=new Date(value);return Number.isNaN(d.getTime())?'Timestamp unavailable':d.toLocaleString(i18n.dateLocale(),{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'medium'})}
export const reportLines = (events, period) => {
  const totals=consumptionSummary(events)
  const lines=['PoulTrack - Analytics & Activity Report',`Period: ${period} | Timezone: Asia/Singapore`,`Generated: ${formatActivityTime(new Date())}`,`Events: ${events.length} | Device readings: ${totals.readings}`,`Reported feed: ${totals.feed.toFixed(2)} kg | Reported water: ${totals.water.toFixed(2)} L`,'Consumption: interval readings summed; cumulative counters use observed deltas.','']
  for(const event of events){lines.push(`${formatActivityTime(event.createdAt)} | ${sourceLabels[event.source]||event.source} | ${event.operation}`);const text=JSON.stringify(event.data);lines.push(...(text.match(/.{1,80}/g)||['']), '')}
  return lines
}

export const reportedConsumption = data => ({ feed:metric(data,feedKeys), water:metric(data,waterKeys) })
