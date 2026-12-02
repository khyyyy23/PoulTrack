const OFFLINE_MS=120000
const timestamp=r=>new Date(r?.updatedAt||r?.timestamp||r?.readAt||r?.createdAt||0).getTime()
const number=(r,keys)=>{for(const key of keys){const v=r?.[key];if(v!==null&&v!==undefined&&v!==''&&typeof v!=='boolean'&&Number.isFinite(Number(v)))return Number(v)}return null}
const latestReading=payload=>{if(!payload||typeof payload!=='object')return null;if(timestamp(payload)>0)return payload;return Object.values(payload).filter(v=>v&&typeof v==='object').sort((a,b)=>timestamp(b)-timestamp(a))[0]||null}
const alertText=(type,system='')=>{
 const names={feeding:['Feeding','Pagpapakain'],watering:['Watering','Pagbibigay ng tubig'],curtain:['Curtain adjustment','Pag-aayos ng kurtina'],ventilation:['Climate adjustment','Pag-aayos ng klima'],wasteCollection:['Waste collection','Pagkolekta ng basura'],compost:['Compost process','Proseso ng compost']};const name=names[system]||['Automation','Awtomasyon']
 const text={
 'device-offline':['Device offline','No device readings for over 2 minutes. Check the power and network connection.','Hindi nakakonekta ang device','Walang datos mula sa device nang mahigit 2 minuto. Suriin ang kuryente at koneksyon.'],
 'feeder-low':['Feed level is low','Feed is at or below 20%. Refill the feeder soon.','Mababa ang pakain','20% o mas mababa ang pakain. Dagdagan ito sa lalong madaling panahon.'],
 'feeder-empty':['Feeder is empty','The feeder is empty. Refill it and check automatic feeding.','Walang laman ang pakainan','Wala nang pakain. Lagyan ito at suriin ang awtomatikong pagpapakain.'],
 'water-low':['Water level is low','Water is at or below 20%. Refill the water supply.','Mababa ang tubig','20% o mas mababa ang tubig. Dagdagan ang suplay.'],
 'process-completed':[name[0]+' completed','Your device reported that '+name[0].toLowerCase()+' has finished.', 'Nakumpleto ang '+name[1].toLowerCase(),'Iniulat ng device na tapos na ang '+name[1].toLowerCase()+'.']
 }[type];return {type,title:text[0],body:text[1],titleTl:text[2],bodyTl:text[3]}
}
const makeNotification=(alert,uid,now)=>({...alert,ownerUid:uid,createdAt:new Date(now).toISOString(),readAt:null,deliveryStatus:'pending'})
const planSensorAlerts=(user,uid,now)=>{
 const r=latestReading(user?.iotReadings);const time=timestamp(r);if(!r||!Number.isFinite(time)||time<=0||time>now)return undefined
 const offline=now-time>OFFLINE_MS
 const conditions={'device-offline':offline}
 if(!offline){const feed=number(r,['feedLevel','feedPercent','feedPercentage','feedingLevel','feederFillPercent','feedRemainingPct']);const weight=number(r,['feedInFeederKg','feedRemainingKg','feedAmountKg','feederFeedKg','feedWeight']);const water=number(r,['waterLevel','waterTankLevel','waterPercent','waterPercentage']);const known=typeof r.feederEmpty==='boolean'||feed!==null||weight!==null
 if(known){const empty=r.feederEmpty===true||(feed!==null?feed<=0:weight!==null&&weight<=0);conditions['feeder-empty']=empty;if(feed!==null||empty)conditions['feeder-low']=!empty&&feed!==null&&feed<=20}
 if(water!==null)conditions['water-low']=water<=20
 }
 let changed=false;user.notificationState||={};user.notifications||={}
 for(const [type,active]of Object.entries(conditions)){const state=user.notificationState[type]||{active:false,sequence:0};if(state.active===active)continue;changed=true;const sequence=(state.sequence||0)+(active?1:0);user.notificationState[type]={active,sequence,updatedAt:new Date(now).toISOString()};if(active){const key=`sensor_${type}_${sequence}`;user.notifications[key]||=makeNotification(alertText(type),uid,now)}}
 return changed?user:undefined
}
const completionAlert=(source,before,after)=>{if(!['automationLogs','compostReadings'].includes(source)||after?.status!=='completed'||before?.status==='completed')return null;return alertText('process-completed',source==='compostReadings'?'compost':after.system)}
const invalidTokenCode=code=>['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(code)
module.exports={planSensorAlerts,completionAlert,makeNotification,invalidTokenCode,OFFLINE_MS}
