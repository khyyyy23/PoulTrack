const test=require('node:test'),assert=require('node:assert/strict')
process.env.SERVO_ALLOWED_UIDS='authorized-owner'
const {createServoSession}=require('./servo-controller')
test('servo bridge rejects signed-out callers',async()=>{await assert.rejects(createServoSession.run({auth:null,data:{}}),error=>error.code==='unauthenticated')})
test('servo bridge rejects accounts outside the server allowlist',async()=>{await assert.rejects(createServoSession.run({auth:{uid:'other-user'},data:{}}),error=>error.code==='permission-denied')})
test('a caller cannot authorize themselves through request data',async()=>{await assert.rejects(createServoSession.run({auth:{uid:'other-user'},data:{uid:'authorized-owner',servoController:true}}),error=>error.code==='permission-denied')})
