const {onCall,HttpsError}=require('firebase-functions/v2/https')
const {defineString}=require('firebase-functions/params')
const {getApps,initializeApp,applicationDefault}=require('firebase-admin/app')
const {getAuth}=require('firebase-admin/auth')
const allowedUids=defineString('SERVO_ALLOWED_UIDS',{default:''})
const signer=defineString('SERVO_SIGNER_SERVICE_ACCOUNT',{default:'servo-controller@servo-ea61a.iam.gserviceaccount.com'})
exports.createServoSession=onCall({region:'asia-southeast1',serviceAccount:'servo-bridge@poultryloop.iam.gserviceaccount.com'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to use the servo controller.')
 const allowed=allowedUids.value().split(',').map(value=>value.trim()).filter(Boolean)
 if(!allowed.includes(request.auth.uid))throw new HttpsError('permission-denied','Your account is not authorized to activate these servos.')
 const secondary=getApps().find(app=>app.name==='servo-token-signer')||initializeApp({credential:applicationDefault(),projectId:'servo-ea61a',serviceAccountId:signer.value()},'servo-token-signer')
 try{
  const token=await getAuth(secondary).createCustomToken('poultrack_'+request.auth.uid,{servoController:true,sourceUid:request.auth.uid})
  return {token}
 }catch(error){console.error('Servo authentication bridge failed',{code:error.code});throw new HttpsError('failed-precondition','Servo authentication is not configured. Contact the system administrator.')}
})
