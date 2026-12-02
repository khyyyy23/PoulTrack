export const SENSOR_STALE_MS = 120000

const number = value => {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (typeof value === 'string' && !value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export const normalizeSensorData = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const water = number(value.waterLevel)
  const distance = number(value.feedDistance)
  const temperature = number(value.temperature)
  const humidity = number(value.humidity)
  const timestamp = number(value.updatedAt)
  const feedDistance = distance !== null && distance > 0 && value.feedStatus !== 'NO ECHO' ? distance : null
  return {
    waterLevel: water !== null && water >= 0 ? water : null,
    feedDistance,
    feedStatus: feedDistance === null ? 'NO ECHO' : feedDistance <= 10 ? 'FEEDS DETECTED' : 'LOW OR EMPTY',
    temperature: temperature !== null && temperature >= -40 && temperature <= 80 ? temperature : null,
    humidity: humidity !== null && humidity >= 0 && humidity <= 100 ? humidity : null,
    updatedAt: timestamp !== null && timestamp > 0 && !Number.isNaN(new Date(timestamp).getTime()) ? timestamp : null
  }
}

export const sensorFreshness = (reading, connected, now = Date.now()) => {
  if (!reading) return 'unavailable'
  if (!connected) return 'disconnected'
  if (!reading.updatedAt || reading.updatedAt > now + 30000) return 'unknown'
  return now - reading.updatedAt > SENSOR_STALE_MS ? 'stale' : 'recent'
}

export const sensorAvailabilityInterval = (reading, connected, start, end) => {
  const freshness = sensorFreshness(reading, connected, start)
  if (!['recent', 'stale'].includes(freshness) || end <= start) return null
  return {
    observedMs: end - start,
    onlineMs: Math.max(0, Math.min(end, reading.updatedAt + SENSOR_STALE_MS) - start)
  }
}
