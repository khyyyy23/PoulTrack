export const SERVO_BUSY_STATUSES = ['pending', 'running']
export const servoIsBusy = value => SERVO_BUSY_STATUSES.includes(value?.status)
export const servoStatusLabel = status => ({waiting:'Waiting for command',pending:'Command sent — waiting for ESP32',running:'Servos running',completed:'Servo sequence completed',error:'Servo execution error'}[status] || 'Waiting for controller status')
export const createServoRequest = (current, requestId, requestedBy, requestedAt) => {
  if (servoIsBusy(current)) return undefined
  return { ...(current || {}), command:'RUN', requestId, status:'pending', requestedAt, requestedBy, error:null, completedAt:null }
}
