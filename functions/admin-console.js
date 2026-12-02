const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { logger } = require('firebase-functions')
const { getAuth } = require('firebase-admin/auth')
const { getDatabaseWithUrl } = require('firebase-admin/database')
const { telemetryMap } = require('./activity-history')

const projectId = 'servo-ea61a'
const defaultOfflineMinutes = 2
const historyLimit = 100
const isAdmin = user => user.customClaims?.poultrackAdmin === true
const isService = user => !user.email || user.uid.startsWith('poultrack_') ||
  user.customClaims?.servoDevice === true || user.customClaims?.servoController === true

const accountSummary = user => ({
  uid: user.uid,
  email: user.email || '',
  name: user.displayName || '',
  disabled: user.disabled,
  protected: isAdmin(user) || isService(user),
  role: isAdmin(user) ? 'Administrator' : isService(user) ? 'Service' : 'Farmer'
})

function readUid(value) {
  if (typeof value !== 'string' || !/^[^.#$/\[\]\u0000-\u001f\u007f]{1,128}$/.test(value)) {
    throw new HttpsError('invalid-argument', 'Select a valid account.')
  }
  return value
}

async function findAccount(auth, uid) {
  try {
    return await auth.getUser(readUid(uid))
  } catch (error) {
    if (error.code === 'auth/user-not-found') {
      throw new HttpsError('not-found', 'This account no longer exists.')
    }
    throw error
  }
}

async function runAdminRequest(request, auth, database) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to continue.')
  if (request.auth.token.poultrackAdmin !== true) {
    throw new HttpsError('permission-denied', 'Administrator access is required.')
  }

  const actor = await findAccount(auth, request.auth.uid)
  const validAfter = new Date(actor.tokensValidAfterTime).getTime() / 1000
  if (actor.disabled || !isAdmin(actor) || request.auth.token.auth_time < validAfter) {
    throw new HttpsError('permission-denied', 'Sign in again to verify your administrator access.')
  }

  const input = request.data || {}
  switch (input.action) {
    case 'listAccounts': {
      if (input.pageToken !== undefined && typeof input.pageToken !== 'string') {
        throw new HttpsError('invalid-argument', 'Invalid account page.')
      }
      const page = await auth.listUsers(25, input.pageToken)
      return { accounts: page.users.map(accountSummary), next: page.pageToken || null }
    }
    case 'setAccountDisabled': {
      const target = await findAccount(auth, input.uid)
      if (target.uid === actor.uid || isAdmin(target) || isService(target)) {
        throw new HttpsError('permission-denied', 'This account is protected.')
      }
      if (typeof input.disabled !== 'boolean') {
        throw new HttpsError('invalid-argument', 'Select a valid account status.')
      }
      const updated = await auth.updateUser(target.uid, { disabled: input.disabled })
      logger.info('PoulTrack account status updated', { actorUid: actor.uid, targetUid: target.uid, disabled: input.disabled })
      return accountSummary(updated)
    }
    case 'getMonitoring': {
      const [config, sensors, feed, motors] = await Promise.all([
        database.ref('poultrackAdmin/monitoring').get(),
        database.ref('sensorData').get(),
        database.ref('servoControl').get(),
        database.ref('motorControl').get()
      ])
      const settings = config.val()
      return {
        offlineMinutes: settings?.offlineMinutes ?? defaultOfflineMinutes,
        readings: sensors.val(),
        feeder: feed.val(),
        motors: motors.val(),
        checkedAt: Date.now()
      }
    }
    case 'updateMonitoring': {
      const minutes = input.offlineMinutes
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
        throw new HttpsError('invalid-argument', 'Enter a whole number from 1 to 60 minutes.')
      }
      await database.ref('poultrackAdmin/monitoring').set({
        offlineMinutes: minutes,
        updatedBy: actor.uid,
        updatedAt: new Date().toISOString()
      })
      logger.info('PoulTrack monitoring configuration updated', { actorUid: actor.uid, offlineMinutes: minutes })
      return { offlineMinutes: minutes }
    }
    case 'getFarmActivity': {
      const target = await findAccount(auth, input.uid)
      if (isService(target)) throw new HttpsError('invalid-argument', 'Select a farm account.')
      const farm = database.ref('users').child(target.uid)
      const [history, telemetry, automation, schedules] = await Promise.all([
        farm.child('activityHistory').orderByChild('occurredAt').limitToLast(historyLimit).get(),
        farm.child('iotReadings').get(),
        farm.child('automationLogs').limitToLast(historyLimit).get(),
        farm.child('schedules').limitToLast(historyLimit).get()
      ])
      const archive = []
      history.forEach(record => {
        const entry = record.val()
        const { source, recordId, operation, occurredAt } = entry
        const report = ['iotReadings', 'automationLogs', 'schedules'].includes(source)
        archive.push({ id: record.key, source, recordId, operation, occurredAt,
          ...(report ? { data: entry.data, previousData: entry.previousData } : {}) })
      })
      const readings = Object.entries(telemetryMap(telemetry.val()))
        .map(([id, reading]) => ({ ...reading, id }))
        .sort((a, b) => readingTime(b) - readingTime(a))
        .slice(0, historyLimit)
      return { archive, readings, logs: records(automation), schedules: records(schedules) }
    }
    default:
      throw new HttpsError('invalid-argument', 'Unknown administrator action.')
  }
}

function readingTime(reading) {
  return new Date(reading.updatedAt || reading.timestamp || reading.readAt || reading.createdAt || 0).getTime() || 0
}

function records(snapshot) {
  const result = []
  snapshot.forEach(record => { result.push({ ...record.val(), id: record.key }) })
  return result
}

exports.runAdminRequest = runAdminRequest
exports.poultrackAdmin = onCall({ region: 'asia-southeast1' }, async request => {
  if (process.env.FUNCTIONS_EMULATOR === 'true' && process.env.GCLOUD_PROJECT === 'demo-poultrack' &&
      process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099' &&
      process.env.FIREBASE_DATABASE_EMULATOR_HOST === '127.0.0.1:9000') {
    return runAdminRequest(request, getAuth(),
      getDatabaseWithUrl('https://demo-poultrack-default-rtdb.firebaseio.com'))
  }
  if (process.env.GCLOUD_PROJECT !== projectId) {
    throw new HttpsError('failed-precondition', 'The administrator service must run in the PoulTrack sign-in project.')
  }
  return runAdminRequest(request, getAuth(),
    getDatabaseWithUrl('https://servo-ea61a-default-rtdb.asia-southeast1.firebasedatabase.app'))
})
