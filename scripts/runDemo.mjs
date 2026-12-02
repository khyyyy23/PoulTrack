import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { createConnection } from 'node:net'
import { delimiter, dirname, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getDatabaseWithUrl } from 'firebase-admin/database'

const projectId = 'demo-poultrack'
const password = 'PoulTrackDemo123!'
const adminEmail = 'admin@example.test'
const farmerEmail = 'farmer@example.test'
const work = resolve('.poultrack-demo.local')
const jdk = resolve(work, 'jdk')
const windows = process.platform === 'win32'
const children = []
const env = {
  ...process.env,
  FIREBASE_EMULATORS_PATH: resolve(work, 'emulators'),
  XDG_CONFIG_HOME: resolve(work, 'cli-config')
}
delete env.GOOGLE_APPLICATION_CREDENTIALS
delete env.FIREBASE_TOKEN
mkdirSync(env.FIREBASE_EMULATORS_PATH, { recursive: true })

if (existsSync(jdk)) {
  const javaFolder = readdirSync(jdk).map(name => resolve(jdk, name, 'bin'))
    .find(bin => existsSync(resolve(bin, windows ? 'java.exe' : 'java')))
  if (javaFolder) {
    const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path') || 'PATH'
    env[pathKey] = javaFolder + delimiter + (env[pathKey] || '')
    env.JAVA_HOME = dirname(javaFolder)
  }
}

function start(command, args) {
  const child = windows && command.endsWith('.cmd')
    ? spawn('cmd.exe', ['/d', '/s', '/c', [command, ...args].join(' ')], { env, stdio: 'inherit' })
    : spawn(command, args, { env, stdio: 'inherit' })
  children.push(child)
  return child
}

function stop() {
  for (const child of children.reverse()) {
    if (!child.pid || child.exitCode !== null) continue
    if (windows) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill()
  }
}

function portInUse(port) {
  return new Promise(resolvePort => {
    const socket = createConnection({ host: '127.0.0.1', port })
    socket.once('connect', () => { socket.destroy(); resolvePort(true) })
    socket.once('error', () => resolvePort(false))
  })
}

async function waitFor(url, ready, child) {
  for (let attempt = 0; attempt < 180; attempt++) {
    if (child.exitCode !== null) throw new Error('The emulator exited before it became ready.')
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: '{"data":{"action":"listAccounts"}}', signal: AbortSignal.timeout(1500) })
      if (ready(response)) return
    } catch {}
    await delay(1000)
  }
  throw new Error('The admin emulator did not become ready. Check the emulator messages above.')
}

async function seed() {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000'
  const app = initializeApp({ projectId })
  const auth = getAuth(app)
  const database = getDatabaseWithUrl('https://demo-poultrack-default-rtdb.firebaseio.com', app)
  const accounts = [
    { uid: 'demo-admin', email: adminEmail, displayName: 'Demo Administrator' },
    { uid: 'demo-farmer', email: farmerEmail, displayName: 'Demo Farmer' }
  ]
  try {
    await Promise.all(accounts.map(account => auth.createUser({ ...account, emailVerified: true, password })))
    await auth.setCustomUserClaims('demo-admin', { poultrackAdmin: true })
    const now = Date.now()
    const createdAt = new Date(now).toISOString()
    const reading = { deviceId: 'demo-coop', house: 'Main poultry house', temperature: 27, humidity: 62,
      waterLevel: 74, feedDistance: 8, feedLevel: 68, updatedAt: now }
    const log = { system: 'feeding', mode: 'manual', action: 'feed', status: 'completed', createdAt }
    await database.ref().set({
      sensorData: reading,
      servoControl: { command: 'IDLE', status: 'waiting', requestId: '' },
      motorControl: { servo4: { status: 'waiting' }, stepper1: { status: 'waiting' } },
      users: {
        'demo-farmer': {
          iotReadings: { coop: reading },
          automationLogs: { morning: log },
          notifications: { demo: { title: 'Feeding completed', body: 'The sample feeder finished its morning run.',
            type: 'process-completed', ownerUid: 'demo-farmer', createdAt } },
          activityHistory: { morning: { source: 'automationLogs', recordId: 'morning', operation: 'created',
            occurredAt: createdAt, data: log } }
        }
      }
    })
  } finally {
    await deleteApp(app)
  }
}

process.on('SIGINT', () => { stop(); process.exit(130) })
process.on('SIGTERM', () => { stop(); process.exit(143) })

try {
  const ports = [4010, 4410, 4510, 5011, 5174, 9000, 9099, 9199]
  const used = await Promise.all(ports.map(portInUse))
  if (used.includes(true)) throw new Error('Port ' + ports[used.indexOf(true)] + ' is already in use. Stop the other demo instance first.')
  const emulator = start(windows ? 'firebase.cmd' : 'firebase', [
    'emulators:start', '--config', 'firebase.demo.json', '--project', projectId,
    '--only', 'auth,functions,database,storage'
  ])
  emulator.on('error', error => { console.error(error.message); stop(); process.exit(1) })
  await waitFor('http://127.0.0.1:5011/demo-poultrack/asia-southeast1/poultrackAdmin',
    response => response.status === 401, emulator)
  await seed()
  console.log('\nPoulTrack demo: http://127.0.0.1:5174')
  console.log('Administrator: ' + adminEmail + '  |  Farmer: ' + farmerEmail)
  console.log('Demo password for both accounts: ' + password + '\n')
  const vite = start(process.execPath, ['node_modules/vite/bin/vite.js', '--mode', 'emulator',
    '--host', '127.0.0.1', '--port', '5174', '--strictPort'])
  const exitCode = await Promise.race([emulator, vite].map(child => new Promise((finish, reject) => {
    child.once('exit', finish)
    child.once('error', reject)
  })))
  process.exitCode = exitCode ?? 1
} catch (error) {
  console.error('Demo startup failed:', error.message)
  process.exitCode = 1
} finally {
  stop()
}
