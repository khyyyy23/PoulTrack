import test from 'node:test'
import assert from 'node:assert/strict'
import { setCameraFlashlight } from './cameraFlashlight.js'

test('uses the installed firmware on and off endpoints without requiring status', async () => {
  const commands = []
  const request = async path => { commands.push(path) }
  await setCameraFlashlight({ request, enabled: true })
  await setCameraFlashlight({ request, enabled: false })
  assert.deepEqual(commands, ['/flash/on', '/flash/off'])
})
test('preserves camera command failures', async () => {
  await assert.rejects(setCameraFlashlight({ enabled: true, request: async () => { throw new Error('HTTP 404') } }), /HTTP 404/)
})
test('supports another firmware using an explicitly configured command', async () => {
  const commands = []
  await setCameraFlashlight({ enabled: true, path: '/control?var=led_intensity&val=255', request: async path => { commands.push(path) } })
  assert.deepEqual(commands, ['/control?var=led_intensity&val=255'])
})
