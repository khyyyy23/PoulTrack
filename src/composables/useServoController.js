import {computed,onBeforeUnmount,onMounted,reactive} from 'vue'
import {servoControllerService} from '../firebase/servoController'
import {servoIsBusy,servoStatusLabel} from '../utils/servoController'
export const useServoController = () => {
 const state=reactive({connected:false,connecting:false,loaded:false,sending:false,value:null,error:''})
 let connection=null,disposed=false
 const explain=error=>error?.code?.startsWith('local-servo/')?error.message:error?.code==='functions/permission-denied'?'Your account is not authorized to activate these servos.':error?.code==='PERMISSION_DENIED'||error?.code==='permission-denied'?'Servo database access was denied. Please contact the system administrator.':error?.message==='A servo request is already pending or running.'?error.message:'Servo controller is unavailable. Please contact the system administrator or retry the connection.'
 const connect=async()=>{
  if(state.connecting||disposed)return
  state.connecting=true;state.error='';state.connected=false;state.loaded=false
  try{if(connection){await connection.disconnect();connection=null}
   const session=await servoControllerService.connect(value=>{if(!disposed){state.value=value;state.loaded=true;state.error=''}},connected=>{if(!disposed)state.connected=connected},error=>{if(!disposed){state.connected=false;state.error=explain(error)}})
   if(disposed)await session.disconnect();else connection=session
  }catch(error){if(!disposed)state.error=explain(error)}finally{if(!disposed)state.connecting=false}
 }
 const busy=computed(()=>state.sending||servoIsBusy(state.value))
 const ready=computed(()=>state.connected&&state.loaded&&!state.connecting&&!state.error)
 const activate=async()=>{
  if(!ready.value||busy.value||!connection)return
  state.sending=true;state.error=''
  try{const result=await connection.activate();state.value=result.state;return result}catch(error){state.error=explain(error)}finally{state.sending=false}
 }
 onMounted(connect)
 onBeforeUnmount(()=>{disposed=true;connection?.disconnect().catch(()=>{})})
 return {state,busy,ready,activate,connect,statusText:computed(()=>servoStatusLabel(state.value?.status))}
}
