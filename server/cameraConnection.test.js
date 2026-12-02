import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { probeCameraStream, cameraConnectionPlugin } from './cameraConnection.js'

test('detects a stream without a status endpoint and falls back to the main port', async () => {
  const server = createServer((req, res) => {
    if (req.url === '/stream') {
      res.writeHead(200, { 'Content-Type': 'multipart/x-mixed-replace;boundary=frame' })
      res.flushHeaders()
      return
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Not found')
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const camera = `http://127.0.0.1:${server.address().port}`
  try {
    await probeCameraStream(camera + '/stream')
    await assert.rejects(probeCameraStream(camera + '/status'), /HTTP 404/)
    let middleware
    cameraConnectionPlugin({ camera, streamUrl: new URL(camera + '/missing-stream') })
      .configureServer({ middlewares: { use(handler) { middleware = handler } } })
    let status, body
    await middleware({ url: '/api/esp32/connection', method: 'GET' }, {
      writeHead(code) { status = code }, end(value) { body = JSON.parse(value) },
    }, () => assert.fail('Should handle connection request'))
    assert.equal(status, 200)
    assert.equal(body.stream, '/api/esp32/stream-main')
  } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
})
