// The installed camera firmware exposes GET /flash/on and GET /flash/off.
// Override these paths only when using different ESP32 camera firmware.
export const setCameraFlashlight = async ({ request, enabled, path }) => {
  await request(path || (enabled ? '/flash/on' : '/flash/off'))
}
