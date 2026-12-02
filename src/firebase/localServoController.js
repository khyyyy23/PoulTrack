import {auth} from './config'
export const connectLocalServo=async(onState,onConnection,onError)=>{
 const user=auth.currentUser
 if(!user)throw new Error('Sign in to use the servo controller.')
 let active=true,streamAbort=null
 const request=async(path,options={})=>{
  if(auth.currentUser?.uid!==user.uid)throw new Error('Your session changed. Please reconnect the controller.')
  const idToken=await user.getIdToken()
  const response=await fetch('/api/local-servo/'+path,{...options,headers:{Authorization:'Bearer '+idToken,...options.headers}})
  if(!response.ok){let data;try{data=await response.json()}catch{}const error=new Error(data?.error?.message||'The local servo server is not available. Restart npm run dev.');error.code=data?.error?.code||'local-servo/unavailable';throw error}
  return response
 }
 const first=await(await request('state')).json()
 onState(first.state||{status:'waiting',command:'IDLE',requestId:''});onConnection(true)
 streamAbort=new AbortController()
 // Only the local server polls Firebase. The page receives status updates on one stream.
 ;(async()=>{
  try{
   const response=await request('events',{signal:streamAbort.signal})
   const reader=response.body.getReader(),decoder=new TextDecoder();let buffer=''
   while(active){const chunk=await reader.read();if(chunk.done)break;buffer+=decoder.decode(chunk.value,{stream:true});let end
    while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line)continue;const event=JSON.parse(line);if(!active)return
     if(event.type==='state'){onState(event.value||{status:'waiting',command:'IDLE',requestId:''});onConnection(true)}
     if(event.type==='error'){const error=new Error(event.message);error.code=event.code;throw error}
    }
   }
   if(active){onConnection(false);const error=new Error('Local servo status stream disconnected. Retry the connection.');error.code='local-servo/disconnected';onError(error)}
  }catch(error){if(active){onConnection(false);onError(error)}}
 })()
 return {
  async activate(){return(await request('activate',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json()},
  async disconnect(){active=false;streamAbort?.abort();onConnection(false)}
 }
}
