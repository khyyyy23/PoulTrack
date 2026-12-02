const { test } = require('node:test')
const assert = require('node:assert/strict')
const { runAdminRequest } = require('./admin-console')

const admin = { uid: 'owner', email: 'owner@example.com', customClaims: { poultrackAdmin: true } }
const farmer = { uid: 'farmer', email: 'farmer@example.com', disabled: false }
const device = { uid: 'poultrack_controller', email: 'device@example.com' }
const request = (action, data) => ({
  auth: { uid: 'owner', token: { poultrackAdmin: true, auth_time: 100 } },
  data: { action, ...data }
})

test('anonymous and farmer requests are rejected before touching services', async () => {
  await assert.rejects(runAdminRequest({}, null, null), { code: 'unauthenticated' })
  await assert.rejects(runAdminRequest({ auth: { token: {} } }, null, null), { code: 'permission-denied' })
})

test('disabled, revoked and demoted administrators are denied even with an old admin token', async () => {
  for (const actor of [
    { ...admin, disabled: true },
    { ...admin, tokensValidAfterTime: new Date(200000).toISOString() },
    { ...admin, customClaims: {} }
  ]) {
    await assert.rejects(runAdminRequest(request('listAccounts'), {
      getUser: async () => actor
    }, null), { code: 'permission-denied' })
  }
})

test('account list returns selected public fields and protects administrators and device identities', async () => {
  const result = await runAdminRequest(request('listAccounts', { pageToken: 'first' }), {
    getUser: async () => admin,
    listUsers: async (size, token) => {
      assert.equal(size, 25)
      assert.equal(token, 'first')
      return { users: [admin, farmer, { ...device, passwordHash: 'private' }], pageToken: 'next' }
    }
  }, null)
  assert.equal(result.next, 'next')
  assert.deepEqual(result.accounts.map(account => account.protected), [true, false, true])
  assert.equal(Object.hasOwn(result.accounts[2], 'passwordHash'), false)
})

test('validated account status changes apply only to farmers', async () => {
  const updates = []
  const auth = {
    getUser: async uid => [admin, farmer, device].find(account => account.uid === uid),
    updateUser: async (uid, update) => {
      updates.push([uid, update])
      return { ...farmer, ...update }
    }
  }
  for (const uid of [admin.uid, device.uid]) {
    await assert.rejects(runAdminRequest(request('setAccountDisabled', { uid, disabled: true }), auth, null),
      { code: 'permission-denied' })
  }
  await assert.rejects(runAdminRequest(request('setAccountDisabled', { uid: farmer.uid, disabled: 'true' }), auth, null),
    { code: 'invalid-argument' })
  const updated = await runAdminRequest(request('setAccountDisabled', { uid: farmer.uid, disabled: true }), auth, null)
  assert.equal(updated.disabled, true)
  assert.deepEqual(updates, [['farmer', { disabled: true }]])
})

test('monitoring config validates minutes and persists the authenticated actor', async () => {
  const auth = { getUser: async () => admin }
  await assert.rejects(runAdminRequest(request('updateMonitoring', { offlineMinutes: 61 }), auth, null),
    { code: 'invalid-argument' })
  const result = await runAdminRequest(request('updateMonitoring', { offlineMinutes: 5 }), auth, {
    ref(path) {
      assert.equal(path, 'poultrackAdmin/monitoring')
      return { async set(value) {
        assert.equal(value.offlineMinutes, 5)
        assert.equal(value.updatedBy, 'owner')
      } }
    }
  })
  assert.deepEqual(result, { offlineMinutes: 5 })
})

test('reports read the selected farm and include saved schedules when the archive is empty', async () => {
  const paths = []
  const empty = { forEach() {} }
  const schedule = { forEach(callback) { callback({ key: 'morning', val: () => ({ system: 'feeding' }) }) } }
  const database = {
    ref(root) {
      assert.equal(root, 'users')
      return {
        child(uid) {
          assert.equal(uid, farmer.uid)
          return {
            child(path) {
              paths.push(path)
              return {
                orderByChild(field) { assert.equal(field, 'occurredAt'); return this },
                limitToLast(count) { assert.equal(count, 100); return this },
                async get() {
                  if (path === 'iotReadings') return { val: () => ({ temperature: 24, deviceId: 'coop' }) }
                  return path === 'schedules' ? schedule : empty
                }
              }
            }
          }
        }
      }
    }
  }
  const auth = { getUser: async uid => uid === admin.uid ? admin : farmer }
  const report = await runAdminRequest(request('getFarmActivity', { uid: farmer.uid }), auth, database)
  assert.deepEqual(report.schedules, [{ id: 'morning', system: 'feeding' }])
  assert.deepEqual(report.readings, [{ id: 'coop', deviceId: 'coop', temperature: 24 }])
  assert.deepEqual(paths, ['activityHistory', 'iotReadings', 'automationLogs', 'schedules'])
})
