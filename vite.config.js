import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cameraConnectionPlugin } from './server/cameraConnection.js'

const watch = {
  // Emulators and browser previews can lock generated files on Windows.
  ignored: [
    /(?:^|[\\/])(?:docs|functions|\.firebase|\.dashboard-review\.local|\.poultrack-demo\.local)(?:[\\/]|$)/,
    '**/*-debug.log',
  ],
}

export default defineConfig(({ mode }) => {
  if (mode === 'emulator') return { plugins: [vue()], server: { watch } }
  const env = loadEnv(mode, process.cwd(), '')
  const camera = env.VITE_ESP32_CAMERA_URL || 'http://10.53.109.188'
  const stream = new URL(camera)
  stream.port = '81'
  const streamUrl = new URL(env.VITE_ESP32_STREAM_URL || new URL('/stream', stream).href)
  const proxy = {
    '/api/esp32/stream-main': {
      target: camera,
      changeOrigin: true,
      rewrite: path => path.replace('/api/esp32/stream-main', '/stream'),
      timeout: 0,
      proxyTimeout: 0,
    },
    '/api/esp32/stream': {
      target: streamUrl.origin,
      changeOrigin: true,
      rewrite: path => path.replace('/api/esp32/stream', streamUrl.pathname),
      timeout: 0,
      proxyTimeout: 0,
    },
    '/api/esp32': {
      target: camera,
      changeOrigin: true,
      rewrite: path => path.replace(/^\/api\/esp32/, ''),
      proxyTimeout: 10000,
    },
  }
  return ({
  plugins: [vue(), cameraConnectionPlugin({ camera, streamUrl })],
  preview: { proxy },
  server: {
    proxy,
    watch,
  },
})
})
