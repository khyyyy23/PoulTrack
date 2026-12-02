import {getMessaging,getToken,deleteToken,isSupported,onMessage} from 'firebase/messaging'
import {ref as databaseRef,remove,set,update} from 'firebase/database'
import {auth,app,rtdb,emulatorDemo} from './config'
const vapidKey=emulatorDemo ? '' : import.meta.env.VITE_FIREBASE_VAPID_KEY
const storageKey=emulatorDemo ? 'poultrack-demo-push-registration' : 'poultrack-push-registration'
const saved=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'null')}catch{return null}}
const save=value=>{try{value?localStorage.setItem(storageKey,JSON.stringify(value)):localStorage.removeItem(storageKey)}catch{}}
const keyFor=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(n=>n.toString(16).padStart(2,'0')).join('')
export const messagingService={
 async registerDevice({requestPermission=true,locale='en'}={}){
  if(!auth.currentUser)return {success:false,error:'Sign in to enable notifications.'}
  if(typeof window==='undefined'||!window.isSecureContext||!('Notification'in window)||!('serviceWorker'in navigator))return {success:false,error:'Push notifications require a supported browser. On iPhone, add PoulTrack to your Home Screen and open it there.'}
  if(!vapidKey)return {success:false,error:'Push notifications are not configured yet.'}
  // Request directly from the user gesture, before awaiting support detection.
  const permission=requestPermission&&Notification.permission==='default'?await Notification.requestPermission():Notification.permission
  if(permission!=='granted')return {success:false,error:permission==='denied'?'Notifications are blocked. Allow them in your browser settings.':'Notification permission was not granted.'}
  if(!(await isSupported()))return {success:false,error:'This browser does not support push notifications.'}
  const uid=auth.currentUser.uid
  const messaging=getMessaging(app)
  const previous=saved()
  if(previous&&previous.uid!==uid){await deleteToken(messaging);save(null)}
  const registration=await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  await navigator.serviceWorker.ready
  const token=await getToken(messaging,{vapidKey,serviceWorkerRegistration:registration})
  if(!token)return {success:false,error:'Unable to register notifications. Please try again.'}
  const key=await keyFor(token)
  if(auth.currentUser?.uid!==uid)return {success:false,error:'Sign in to enable notifications.'}
  await set(databaseRef(rtdb,`users/${uid}/notificationTokens/${key}`),{token,platform:'web',locale:locale==='tl'?'tl':'en',updatedAt:new Date().toISOString()})
  if(previous?.uid===uid&&previous.key&&previous.key!==key)await remove(databaseRef(rtdb,`users/${uid}/notificationTokens/${previous.key}`))
  save({uid,key,token})
  return {success:true,token}
 },
 async updateLocale(locale){const registration=saved();if(registration?.uid===auth.currentUser?.uid)await update(databaseRef(rtdb,`users/${registration.uid}/notificationTokens/${registration.key}`),{locale:locale==='tl'?'tl':'en'})},
 listenForMessages(callback){let stop=null,cancelled=false;if(!emulatorDemo&&typeof window!=='undefined')isSupported().then(supported=>{if(supported&&!cancelled)stop=onMessage(getMessaging(app),callback)}).catch(()=>{});return()=>{cancelled=true;stop?.()}},
 async unregisterDevice(){const registration=saved();if(!registration)return;const tasks=[];if(auth.currentUser?.uid===registration.uid)tasks.push(remove(databaseRef(rtdb,`users/${registration.uid}/notificationTokens/${registration.key}`)));try{if(await isSupported())tasks.push(deleteToken(getMessaging(app)))}catch{}await Promise.allSettled(tasks);save(null)}
}
