const { setGlobalOptions } = require('firebase-functions/v2')

setGlobalOptions({
  region: 'asia-southeast1'
})
const { onSchedule } = require('firebase-functions/v2/scheduler')
const { onValueWritten } = require('firebase-functions/v2/database')
const { logger } = require('firebase-functions')
const admin = require('firebase-admin')

admin.initializeApp()
const db = admin.database()
const messaging = admin.messaging()

const {planSensorAlerts,completionAlert,makeNotification,invalidTokenCode}=require('./notification-rules')
const {createHash}=require('node:crypto')
const evaluateSensorAlerts=async uid=>{
 const now=Date.now()
 await db.ref('users/'+uid).transaction(user=>planSensorAlerts(user,uid,now))
}
exports.checkFeederOnTelemetry=onValueWritten('users/{uid}/iotReadings',async event=>{
 if(event.data.after.exists())await evaluateSensorAlerts(event.params.uid)
})
exports.checkDevicesOffline=onSchedule('every 1 minutes',async()=>{
 const snapshot=await db.ref('users').once('value')
 for(const uid of Object.keys(snapshot.val()||{}))await evaluateSensorAlerts(uid)
})
exports.notifyProcessCompleted=onValueWritten({ref:'users/{uid}/{source}/{recordId}',retry:true},async event=>{
 const alert=completionAlert(event.params.source,event.data.before.val(),event.data.after.val())
 if(!alert)return
 const id='completed_'+createHash('sha256').update(event.params.source+':'+event.params.recordId).digest('hex')
 await db.ref('users/'+event.params.uid+'/notifications/'+id).transaction(existing=>existing?undefined:makeNotification(alert,event.params.uid,Date.now()))
})
const deliverNotification=async(uid,id)=>{
 const ref=db.ref('users/'+uid+'/notifications/'+id)
 const now=Date.now()
 const claim=await ref.transaction(n=>{
  if(!n||['sent','no-subscribers'].includes(n.deliveryStatus)||n.deliveryStatus==='sending'&&n.leaseUntil>now)return
  return {...n,deliveryStatus:'sending',leaseUntil:now+120000}
 })
 if(!claim.committed)return
 const n=claim.snapshot.val()
 try{
  const snapshot=await db.ref('users/'+uid+'/notificationTokens').once('value')
  const entries=Object.entries(snapshot.val()||{}).filter(([key,entry])=>entry?.token&&!n.deliveredTokens?.[key])
  if(!entries.length){await ref.update({deliveryStatus:Object.keys(n.deliveredTokens||{}).length?'sent':'no-subscribers',leaseUntil:null});return}
  let transient=false
  for(let offset=0;offset<entries.length;offset+=500){const batch=entries.slice(offset,offset+500)
   for(const locale of ['en','tl']){const selected=batch.filter(([,entry])=>(entry.locale==='tl'?'tl':'en')===locale);if(!selected.length)continue
    const response=await messaging.sendEachForMulticast({tokens:selected.map(([,entry])=>entry.token),notification:{title:'PoulTrack: '+(locale==='tl'?n.titleTl:n.title),body:locale==='tl'?n.bodyTl:n.body},data:{notificationId:id,alertType:n.type},webpush:{headers:{TTL:'86400',Urgency:'high'},notification:{icon:'/logoo.png',tag:'poultrack-'+id},fcmOptions:{link:'https://poultryloop.web.app/'}}})
    const updates={}
    for(let i=0;i<response.responses.length;i++){const result=response.responses[i],key=selected[i][0];if(result.success)updates['deliveredTokens/'+key]=true;else if(invalidTokenCode(result.error?.code))await db.ref('users/'+uid+'/notificationTokens/'+key).remove();else transient=true}
    if(Object.keys(updates).length)await ref.update(updates)
   }
  }
  await ref.update({deliveryStatus:transient?'retry':'sent',leaseUntil:null,deliveredAt:transient?null:new Date().toISOString()})
 }catch(error){await ref.update({deliveryStatus:'retry',leaseUntil:null});logger.error('Push delivery failed',{uid,notificationId:id,code:error.code||'unknown'})}
}
exports.sendUserNotification=onValueWritten('users/{uid}/notifications/{notificationId}',async event=>{
 if(!event.data.before.exists()&&event.data.after.exists())await deliverNotification(event.params.uid,event.params.notificationId)
})
exports.retryUserNotifications=onSchedule('every 1 minutes',async()=>{
 const snapshot=await db.ref('users').once('value'),now=Date.now()
 for(const [uid,user]of Object.entries(snapshot.val()||{}))for(const [id,n]of Object.entries(user.notifications||{})){
  if(now-new Date(n.createdAt).getTime()>86400000)continue
  if(['pending','retry'].includes(n.deliveryStatus)||n.deliveryStatus==='sending'&&n.leaseUntil<=now)await deliverNotification(uid,id)
 }
})

exports.healthCheck = onSchedule('every 24 hours', async () => {
  logger.info('PoulTrack notification functions are running.')
})

// Automatic feeding is evaluated in the backend, independently of an open dashboard.
const { planFeeding } = require('./auto-feeding')
const queueAutomaticFeeding = async (uid, reason) => {
  const now = Date.now()
  await db.ref(`users/${uid}`).transaction(user => {
    const next = planFeeding(user, reason, now)
    if (next) {
      Object.values(next.automationLogs || {}).forEach(command => {
        if (command.mode === 'auto' && !command.ownerUid) command.ownerUid = uid
      })
    }
    return next
  })
}
exports.autoFeedOnEmpty = onValueWritten('users/{uid}/iotReadings/{readingId}', async event => {
  if (event.data.after.exists()) await queueAutomaticFeeding(event.params.uid, 'empty')
})
exports.autoFeedOnEnabled = onValueWritten('users/{uid}/automation/feeding/enabled', async event => {
  if (event.data.after.val() === true && event.data.before.val() !== true) await queueAutomaticFeeding(event.params.uid, 'empty')
})
exports.autoFeedOnSchedule = onSchedule({ schedule:'every 1 minutes', timeZone:'Asia/Singapore' }, async () => {
  const snapshot = await db.ref('users').once('value')
  for (const [uid, user] of Object.entries(snapshot.val() || {})) {
    if (user.automation?.feeding?.enabled === true) await queueAutomaticFeeding(uid, 'schedule')
  }
})

const { planCollection, recordCollection } = require('./auto-collection')
exports.collectWasteOnSchedule = onSchedule({ schedule:'every 1 minutes', timeZone:'Asia/Singapore' }, async () => {
  const snapshot = await db.ref('users').once('value')
  for (const [uid, user] of Object.entries(snapshot.val() || {})) {
    if (user.automation?.wasteCollection?.enabled !== true) continue
    const now = Date.now()
    await db.ref(`users/${uid}`).transaction(current => {
      const next = planCollection(current, now)
      if (next) Object.values(next.automationLogs || {}).forEach(run => {
        if (run.system === 'wasteCollection' && !run.ownerUid) run.ownerUid = uid
      })
      return next
    })
  }
})
exports.logCompletedWasteCollection = onValueWritten('users/{uid}/automationLogs/{commandId}', async event => {
  const command = event.data.after.val()
  if (command?.system !== 'wasteCollection' || command.status !== 'completed') return
  await db.ref(`users/${event.params.uid}`).transaction(user => recordCollection(user, event.params.commandId, event.params.uid))
})

const { historyKey, recordChange, telemetryChanges } = require('./activity-history')
exports.archiveFarmActivity = onValueWritten('users/{uid}/{source}/{recordId}', async event => {
  const entry = recordChange(event.params.source, event.params.recordId, event.data.before.val(), event.data.after.val(), event.time)
  if (!entry) return
  await db.ref(`users/${event.params.uid}/activityHistory/${historyKey(event.id, event.params.recordId)}`).set(entry)
})
exports.archiveDeviceReadings = onValueWritten('users/{uid}/iotReadings', async event => {
  const entries=telemetryChanges(event.data.before.val(), event.data.after.val(), event.time)
  if (!entries.length) return
  const updates={}
  for (const entry of entries) updates[historyKey(event.id, entry.recordId)]=entry
  await db.ref(`users/${event.params.uid}/activityHistory`).update(updates)
})

exports.poultrackAdmin = require('./admin-console').poultrackAdmin

if (process.env.FUNCTIONS_EMULATOR === 'true' && process.env.GCLOUD_PROJECT === 'demo-poultrack') {
  // The admin demo uses seeded data and never starts scheduled jobs or messaging.
  for (const name of Object.keys(exports)) {
    if (name !== 'poultrackAdmin') delete exports[name]
  }
} else {
  exports.createServoSession = require('./servo-controller').createServoSession
}
