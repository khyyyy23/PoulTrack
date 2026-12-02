import {createRequire} from 'node:module'
import {existsSync,readFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {homedir} from 'node:os'
import {getApps,initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {createServoRequest} from '../src/utils/servoController.js'

const DATABASE='https://servo-ea61a-default-rtdb.asia-southeast1.firebasedatabase.app/servoControl.json'
const SCOPES=['openid','email','https://www.googleapis.com/auth/cloudplatformprojects.readonly','https://www.googleapis.com/auth/firebase','https://www.googleapis.com/auth/cloud-platform']
const require=createRequire(import.meta.url)
export class LocalServoError extends Error { constructor(status,code,message){super(message);this.status=status;this.code=code} }
const tokenProvider=email=>{
 let authModule,token='',expires=0
 return async()=>{
  if(!email)throw new LocalServoError(503,'local-servo/config-required','Set SERVO_FIREBASE_ACCOUNT in .env.local to the Firebase account authorized for the servo database.')
  if(token&&Date.now()<expires)return token
  if(!authModule){const roots=[process.env.FIREBASE_TOOLS_PATH,process.env.APPDATA&&join(process.env.APPDATA,'npm/node_modules/firebase-tools'),join(homedir(),'.npm-global/lib/node_modules/firebase-tools'),join(dirname(process.execPath),'../lib/node_modules/firebase-tools')].filter(Boolean)
   const base=roots.find(root=>existsSync(join(root,'lib/auth.js')))
   if(!base)throw new LocalServoError(503,'local-servo/cli-missing','Install Firebase CLI and sign in to the servo owner account.')
   authModule=require(join(base,'lib/auth.js'))
  }
  let accounts
  try{accounts=authModule.getAllAccounts()}catch{throw new LocalServoError(503,'local-servo/cli-login-required','Firebase CLI credentials are unavailable to the local server. Restart it in your normal terminal.')}
  const account=accounts.find(a=>a.user.email===email)
  if(!account)throw new LocalServoError(503,'local-servo/cli-login-required','Sign in to the servo owner account using firebase.cmd login:add '+email)
  try{const result=await authModule.getAccessToken(account.tokens.refresh_token,SCOPES);if(!result.access_token||result.access_token===account.tokens.refresh_token)throw Error('refresh failed');token=result.access_token;expires=Math.min(Date.now()+60000,Number(result.expires_at)||Date.now()+60000)-10000;return token}catch{throw new LocalServoError(503,'local-servo/cli-login-required','Firebase CLI sign-in expired. Reauthenticate the servo owner account.')}
 }
}
export const createServoRestStore=({getAccessToken,fetchImpl=fetch})=>{
 const request=async(method,headers={},body)=>{
  const token=await getAccessToken()
  let response
  try{response=await fetchImpl(DATABASE,{method,headers:{Authorization:'Bearer '+token,...headers},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)})}catch{throw new LocalServoError(503,'local-servo/network','Cannot reach the servo database. Check this computer’s internet connection.')}
  if(response.status===401||response.status===403)throw new LocalServoError(403,'local-servo/project-access-denied','The local Firebase account cannot access servo-ea61a. Sign in with its owner account or grant that account database access.')
  return response
 }
 const read=async()=>{const response=await request('GET',{'X-Firebase-ETag':'true'});if(!response.ok)throw new LocalServoError(502,'local-servo/database-error','The servo database returned an error.');return {state:await response.json(),etag:response.headers.get('etag')}}
 return {
  read,
  async activate(uid,requestId){
   for(let attempt=0;attempt<3;attempt++){
    const current=await read()
    if(!current.etag)throw new LocalServoError(502,'local-servo/no-etag','Unable to safely lock the servo command. Please retry.')
    const data=createServoRequest(current.state,requestId,'poultrack_'+uid,{'.sv':'timestamp'})
    if(!data)throw new LocalServoError(409,'local-servo/busy','A servo request is already pending or running.')
    const response=await request('PUT',{'Content-Type':'application/json','If-Match':current.etag},data)
    if(response.status===412)continue
    if(!response.ok)throw new LocalServoError(502,'local-servo/database-error','The servo command could not be saved.')
    return {requestId,state:await response.json()}
   }
   throw new LocalServoError(409,'local-servo/busy','The servo state changed. Please retry after the current request finishes.')
  }
 }
}
const loopback=address=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address)
const reply=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
export const createLocalServoMiddleware=({verifyToken,allowedUids,store,pollMs=1500})=>async(req,res,next)=>{
 const path=(req.url||'').split('?')[0]
 if(!path.startsWith('/api/local-servo/'))return next()
 try{
  if(!loopback(req.socket.remoteAddress))throw new LocalServoError(403,'local-servo/localhost-only','The local servo relay only accepts requests from this computer.')
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)throw new LocalServoError(403,'local-servo/origin-denied','This request must come from the local PoulTrack page.')
  if(path==='/api/local-servo/health'&&req.method==='GET')return reply(res,200,{mode:'local'})
  if(!['/api/local-servo/state','/api/local-servo/events','/api/local-servo/activate'].includes(path))throw new LocalServoError(404,'local-servo/not-found','Local endpoint not found.')
  if(req.method!==(path.endsWith('/activate')?'POST':'GET'))throw new LocalServoError(405,'local-servo/method','Unsupported request method.')
  const bearer=req.headers.authorization?.match(/^Bearer (.+)$/)
  if(!bearer)throw new LocalServoError(401,'local-servo/sign-in-required','Sign in to PoulTrack to use the servo controller.')
  let user
  try{user=await verifyToken(bearer[1])}catch{throw new LocalServoError(401,'local-servo/sign-in-required','Your PoulTrack session expired. Sign in again.')}
  if(!allowedUids.includes(user.uid))throw new LocalServoError(403,'local-servo/not-authorized',`Your PoulTrack account is not authorized to activate these servos. Add your user UID (${user.uid}) to SERVO_ALLOWED_UIDS in .env.local, then restart npm run dev.`)
  if(path.endsWith('/activate')){
   if(!req.headers['content-type']?.startsWith('application/json'))throw new LocalServoError(415,'local-servo/content-type','Send a JSON request.')
   let bytes=0,body=''
   for await(const chunk of req){bytes+=chunk.length;if(bytes>1024)throw new LocalServoError(413,'local-servo/body-too-large','The activation request is too large.');body+=chunk}
   let payload
   try{payload=JSON.parse(body)}catch{throw new LocalServoError(400,'local-servo/invalid-request','Send an empty JSON object to activate the controller.')}
   if(!payload||Array.isArray(payload)||typeof payload!=='object'||Object.keys(payload).length)throw new LocalServoError(400,'local-servo/invalid-request','The activation request cannot change the device path or servo sequence.')
   const {randomUUID}=await import('node:crypto')
   return reply(res,200,await store.activate(user.uid,randomUUID()))
  }
  if(path.endsWith('/state'))return reply(res,200,{state:(await store.read()).state,connected:true})
  const initial=await store.read()
  res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Accel-Buffering':'no'})
  res.write(JSON.stringify({type:'state',value:initial.state})+'\n')
  let closed=false,last=JSON.stringify(initial.state),polling=false,timer
  const close=()=>{closed=true;clearInterval(timer)}
  res.on('close',close)
  timer=setInterval(async()=>{
   if(closed||polling)return
   polling=true
   try{
    if(user.exp&&Date.now()>=user.exp*1000){res.write(JSON.stringify({type:'error',code:'local-servo/sign-in-required',message:'Your PoulTrack session expired. Reconnect the controller.'})+'\n');res.end();close();return}
    const value=(await store.read()).state;if(closed)return
    const json=JSON.stringify(value)
    res.write(JSON.stringify(json!==last?{type:'state',value}:{type:'ping'})+'\n');last=json
   }catch(error){if(!closed){res.write(JSON.stringify({type:'error',code:error.code||'local-servo/network',message:error.message})+'\n');res.end();close()}}
   finally{polling=false}
  },pollMs)
  timer.unref?.()
 }catch(error){if(!res.headersSent)reply(res,error.status||500,{error:{code:error.code||'local-servo/error',message:error instanceof LocalServoError?error.message:'The local servo relay encountered an error.'}});else res.end()}
}
export const localServoPlugin=env=>({
 name:'poultrack-local-servo',apply:'serve',
 configureServer(server){
  const verifier=getApps().find(a=>a.name==='local-servo-verifier-servo-ea61a')||initializeApp({projectId:'servo-ea61a'},'local-servo-verifier-servo-ea61a')
  const config=existsSync('functions/.env.poultryloop')?readFileSync('functions/.env.poultryloop','utf8'):''
  const allowed=(env.SERVO_ALLOWED_UIDS||config.match(/^SERVO_ALLOWED_UIDS=(.*)$/m)?.[1]||'').trim().replace(/^['"]|['"]$/g,'').split(',').map(v=>v.trim()).filter(Boolean)
  const store=createServoRestStore({getAccessToken:tokenProvider(env.SERVO_FIREBASE_ACCOUNT)})
  server.middlewares.use(createLocalServoMiddleware({verifyToken:token=>getAuth(verifier).verifyIdToken(token),allowedUids:allowed,store}))
 }
})
