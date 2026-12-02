import {onValue,ref,runTransaction,serverTimestamp} from 'firebase/database'
import {auth,rtdb} from './config'
import {createServoRequest} from '../utils/servoController'
let sessionGeneration=0
export const servoControllerService={
 async connect(onState,onConnection,onError){
  const generation=++sessionGeneration
  const user=auth.currentUser
  if(!user)throw new Error('Sign in to use the servo controller.')
  const stateRef=ref(rtdb,'servoControl')
  const stopState=onValue(stateRef,snapshot=>onState(snapshot.val()||{command:'IDLE',status:'waiting',requestId:''}),onError)
  const stopConnection=onValue(ref(rtdb,'.info/connected'),snapshot=>onConnection(snapshot.val()===true),onError)
  return {
   async activate(){
    if(generation!==sessionGeneration||auth.currentUser?.uid!==user.uid)throw new Error('Sign in to use the servo controller.')
    const requestId=crypto.randomUUID()
    // Transaction prevents a second tab/user from replacing a pending/running command.
    const result=await runTransaction(stateRef,current=>createServoRequest(current,requestId,user.uid,serverTimestamp()),{applyLocally:false})
    if(!result.committed)throw new Error('A servo request is already pending or running.')
    return {requestId,state:result.snapshot.val()}
   },
   async disconnect(){stopState();stopConnection();if(generation===sessionGeneration)sessionGeneration++}
  }
 }
}
