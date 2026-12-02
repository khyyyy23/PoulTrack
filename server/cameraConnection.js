import { request } from 'node:http'
import { request as secureRequest } from 'node:https'

export const probeCameraStream = (url, timeout = 5000) => new Promise((resolve, reject) => {
  const requestImpl = new URL(url).protocol === 'https:' ? secureRequest : request
  const req = requestImpl(url, { method: 'GET' }, response => {
    const type = response.headers['content-type'] || ''
    const valid = response.statusCode === 200 && /multipart\/x-mixed-replace|image\/jpeg/i.test(type)
    response.destroy()
    req.destroy()
    if (valid) resolve()
    else reject(new Error(`${url}: HTTP ${response.statusCode}, ${type || 'missing content type'}`))
  })
  req.setTimeout(timeout, () => req.destroy(new Error(`${url}: connection timed out`)))
  req.on('error', reject)
  req.end()
})

export const cameraConnectionPlugin = ({ camera, streamUrl }) => {
  const middleware = async (req, res, next) => {
    if (req.url?.split('?')[0] !== '/api/esp32/connection') return next()
    if (req.method !== 'GET') { res.writeHead(405); res.end(); return }
    const candidates = [
      { url: streamUrl.href, path: '/api/esp32/stream' },
      { url: new URL('/stream', camera).href, path: '/api/esp32/stream-main' },
    ].filter((item, index, items) => items.findIndex(other => other.url === item.url) === index)
    const errors = []
    for (const candidate of candidates) {
      try {
        await probeCameraStream(candidate.url)
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify({ stream: candidate.path }))
        return
      } catch (error) { errors.push(error.message) }
    }
    res.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ error: 'No camera stream found. ' + errors.join('; ') }))
  }
  return {
    name: 'esp32-camera-connection',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}
