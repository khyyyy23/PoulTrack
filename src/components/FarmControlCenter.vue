<script setup>
import { i18n } from '../i18n'
import { computed, ref, watch } from 'vue'
import { useServoController } from '../composables/useServoController'
import SensorMonitoring from './SensorMonitoring.vue'
import AdditionalMotorControls from './AdditionalMotorControls.vue'
const props = defineProps({ reading: Object, online: Boolean, sensorState: {type:Object,required:true}, sensorFreshness: {type:String,required:true}, logs: { type: Array, default: () => [] }, busy: Boolean })
const emit = defineEmits(['command', 'servo-status', 'retry-sensors'])
const { state: servoState, busy: servoBusy, ready: servoReady, activate: activateServos, connect: connectServos, statusText: servoStatusText } = useServoController()
const feedNow = () => { panel.value = 'feed' }
watch(() => servoState.value, value => { if (value?.requestId) emit('servo-status', { ...value }) })
const panel = ref('feed')
const targetTemp = ref(29)
const targetHumidity = ref(65)
const read = (keys) => { for (const key of keys) { const value = props.reading?.[key]; if (value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value))) return Number(value) } return null }
const temperature = computed(() => props.sensorState.reading ? props.sensorState.reading.temperature : read(['temperature', 'temperatureC', 'tempC']))
const feed = computed(() => read(['feedLevel', 'feedPercent', 'feedPercentage', 'feederFillPercent', 'feedRemainingPct']))
const water = computed(() => props.sensorState.reading?.waterLevel ?? null)
const birds = computed(() => read(['birdCount', 'birds', 'totalBirds']))
const lastFed = computed(() => {
  const completed = props.logs.find(log => log.system === 'feeding' && log.status === 'completed')
  const value = props.reading?.lastFedAt || props.reading?.lastFed || completed?.completedAt || completed?.updatedAt
  if (!value) return 'No feeding reported'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not available' : date.toLocaleString(i18n.dateLocale(), { timeZone: 'Asia/Singapore' })
})
const display = (value, unit = '') => value === null ? '—' : `${value}${unit}`
const lastActivation = computed(() => {
  const value = servoState.value?.requestedAt
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'No activation reported'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString(i18n.dateLocale(), {timeZone:'Asia/Singapore'})
})
</script>

<template>
  <div class="farm-center">
    <SensorMonitoring :state="sensorState" :freshness="sensorFreshness" @retry="emit('retry-sensors')" />
    <div class="farm-actions">
      <button type="button" :disabled="busy || servoBusy || !servoReady" class="farm-action feeder" @click="feedNow" :aria-expanded="panel === 'feed'"><span class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3v6m3-6v6M3 3v6c0 3 6 3 6 0M6 11v10M17 3v18m0-18c-5 4-5 9 0 9"/></svg></span><strong>{{ i18n.tr("Feed Now") }}</strong><small>{{ i18n.tr("Manual feeding") }}</small></button>
      <button type="button" class="farm-action water" @click="panel = panel === 'water' ? '' : 'water'" :aria-expanded="panel === 'water'"><span class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3S5 11 5 15a7 7 0 0 0 14 0c0-4-7-12-7-12Z"/><path d="M8 15a4 4 0 0 0 4 4"/></svg></span><strong>{{ i18n.tr("Water Check") }}</strong><small>{{ i18n.tr("Monitor levels") }}</small></button>
      <button type="button" class="farm-action climate" @click="panel = panel === 'climate' ? '' : 'climate'" :aria-expanded="panel === 'climate'"><span class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Z"/><path d="M12 7v10"/><circle cx="12" cy="18" r="1"/></svg></span><strong>{{ i18n.tr("Climate") }}</strong><small>{{ i18n.tr("Adjust settings") }}</small></button>
    </div>

    <section v-if="panel" class="action-panel" aria-live="polite">
      <template v-if="panel === 'feed'">
        <div class="servo-panel-heading"><h3>{{ i18n.tr('Manual Feeding') }}</h3><span class="servo-status-badge" :class="{ running: servoBusy, connected: servoState.connected }">{{ i18n.tr(servoState.connecting ? 'Connecting...' : servoState.connected ? 'Firebase connected' : 'Firebase disconnected') }}</span></div>
        <p>{{ i18n.tr('Activate Servos sends a command to the ESP32. Execution status updates automatically.') }}</p>
        <div class="servo-execution-status" role="status" aria-live="polite"><strong>{{ i18n.tr(servoState.sending ? 'Sending request?' : servoStatusText) }}</strong><span>{{ i18n.tr('ESP32 connectivity is not confirmed without a device heartbeat.') }}</span><code v-if="servoState.value?.requestId">{{ servoState.value.requestId }}</code></div>
        <p>{{ i18n.tr('Last activation') }}: {{ i18n.tr(lastActivation) }}</p>
        <p v-if="servoState.error || servoState.value?.status === 'error'" class="servo-error" role="alert">{{ i18n.tr(servoState.error || servoState.value?.error || 'Servo execution error') }}</p>
        <div class="servo-panel-actions"><button type="button" class="primary-action" :disabled="busy || servoBusy || !servoReady" @click="activateServos">{{ i18n.tr(servoBusy ? 'Waiting for ESP32' : 'ACTIVATE SERVOS') }}</button><button v-if="!servoReady && !servoState.connecting" type="button" class="servo-reconnect" @click="connectServos">{{ i18n.tr('Retry connection') }}</button></div>
      </template>
      <template v-else-if="panel === 'water'"><h3>{{ i18n.tr("Water Levels") }}</h3><div class="water-readings"><div><span>{{ i18n.tr("Water Level (analog)") }}</span><strong>{{ i18n.tr(display(water)) }}</strong></div><div><span>{{ i18n.tr("Water remaining") }}</span><strong>{{ i18n.tr(display(read(['waterInTankL', 'waterRemainingL', 'waterAmountL']), ' L')) }}</strong></div></div><p>{{ i18n.tr("Latest water readings reported by your poultry house device.") }}</p></template>
      <form v-else @submit.prevent="emit('command', { system: 'ventilation', targetTemp, targetHumidity })"><h3>{{ i18n.tr("Climate Settings") }}</h3><div class="climate-fields"><label>{{ i18n.tr("Target temperature (°C)") }}<input v-model.number="targetTemp" type="number" min="10" max="45" step="0.5" required /></label><label>{{ i18n.tr("Target humidity (%)") }}<input v-model.number="targetHumidity" type="number" min="0" max="100" required /></label></div><button class="primary-action" type="submit" :disabled="busy || !online">{{ i18n.tr(busy ? 'Sending…' : 'Apply Climate Settings') }}</button><p v-if="!online" class="muted">{{ i18n.tr("Waiting for the poultry house device to connect.") }}</p></form>
    </section>

    <AdditionalMotorControls />

    <article class="house-card">
      <div class="house-heading"><h2>{{ i18n.tr(reading?.house || 'Main Poultry House') }}</h2><span class="house-status" :class="{ online: sensorState.reading ? sensorFreshness === 'recent' : online }"><span></span>{{ i18n.tr(sensorState.reading ? (sensorFreshness === 'recent' ? 'Recent readings' : 'Readings not current') : online ? 'Online' : 'Offline') }}</span></div>
      <p v-if="sensorState.reading && sensorFreshness !== 'recent'" class="muted">{{ i18n.tr("Sensor readings are not current. Check Last Updated above.") }}</p>
      <dl><div><dt>{{ i18n.tr("Birds") }}</dt><dd>{{ i18n.tr(display(birds)) }}</dd></div><div><dt>{{ i18n.tr("Temperature") }}</dt><dd :class="{ warning: temperature !== null && (temperature < 20 || temperature > 28) }">{{ i18n.tr(display(temperature, '°C')) }}</dd></div><div><dt>{{ i18n.tr(sensorState.reading ? "Feed Status" : "Feed Level") }}</dt><dd :class="{ warning: feed !== null && feed < 20, healthy: feed !== null && feed >= 20 }">{{ i18n.tr(sensorState.reading ? sensorState.reading.feedStatus : display(feed, '%')) }}</dd></div><div><dt>{{ i18n.tr("Last Fed") }}</dt><dd>{{ i18n.tr(lastFed) }}</dd></div></dl>
      <p v-if="!reading" class="muted">{{ i18n.tr("House readings will appear when your device reports them.") }}</p>
    </article>
  </div>
</template>

<style scoped>
.farm-actions { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:24px; margin-bottom:28px; }
.farm-action { display:flex; flex-direction:column; align-items:center; gap:13px; padding:32px 18px; border:1px solid var(--line); border-radius:24px; background:var(--surface); color:var(--ink); box-shadow:0 8px 28px #234e3205; cursor:pointer; }
.farm-action:hover,.farm-action[aria-expanded=true] { border-color:var(--brand-500); background:var(--brand-50); transform:none; }
.action-icon { display:grid; place-items:center; width:68px; height:68px; border-radius:50%; background:#5c883d; color:#fff; margin-bottom:3px; }.water .action-icon { background:#355e31; }.climate .action-icon { background:#9e4b20; }.action-icon svg { width:27px; height:27px; }.farm-action strong { font-size:15px; }.farm-action small { color:var(--muted); font-size:12px; }
.house-card,.action-panel { padding:28px 32px; border:1px solid var(--line); border-radius:24px; background:var(--surface); margin-bottom:24px; }.house-heading { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:24px; }.house-heading h2 { font-size:20px; margin:0; color:var(--ink); }.house-status { display:flex; align-items:center; gap:7px; font-size:12px; color:var(--muted); }.house-status > span { width:10px; height:10px; background:#9ca6a0; border-radius:50%; }.house-status.online > span { background:#4c7b44; }
dl { margin:0; display:grid; gap:20px; }dl > div { display:flex; justify-content:space-between; align-items:baseline; gap:24px; }dt { font-size:14px; color:var(--muted); }dd { margin:0; font-size:14px; font-weight:700; text-align:right; color:var(--ink); }dd.warning { color:#d78b0a; }dd.healthy { color:#299652; }.muted,.action-panel p { font-size:13px; color:var(--muted); line-height:1.7; }
h3 { margin:0 0 16px; color:var(--ink); }.primary-action { background:var(--brand-600); color:white; border:0; border-radius:10px; padding:12px 18px; box-shadow:none; cursor:pointer; }.primary-action:disabled { opacity:.5; cursor:not-allowed; }.climate-fields,.water-readings { display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:20px; }label { display:grid; gap:8px; font-size:13px; color:var(--muted); }input { padding:12px; border:1px solid var(--line); border-radius:10px; background:var(--surface); color:var(--ink); min-width:0; }.water-readings > div { display:grid; gap:10px; color:var(--muted); font-size:13px; }.water-readings strong { font-size:24px; color:var(--ink); }button:focus-visible { outline:3px solid var(--brand-500); outline-offset:3px; }
@media(max-width:600px) { .farm-actions { gap:10px; }.farm-action { padding:22px 8px; border-radius:18px; }.action-icon { width:48px; height:48px; }.farm-action strong { font-size:12px; }.farm-action small { font-size:10px; }.house-card,.action-panel { padding:22px 20px; }.climate-fields { grid-template-columns:1fr; } }

.servo-panel-heading { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:14px; }.servo-panel-heading h3 { margin:0; }.servo-status-badge { padding:6px 10px; border-radius:20px; background:#eef1ef; color:var(--muted); font-size:11px; }.servo-status-badge.connected { background:var(--brand-50); color:var(--brand-700); }.servo-execution-status { display:grid; gap:8px; padding:14px; border:1px solid var(--line); border-radius:12px; margin:16px 0; background:var(--brand-50); }.servo-execution-status strong { color:var(--ink); font-size:14px; }.servo-execution-status span { color:var(--muted); font-size:11px; line-height:1.6; }.servo-execution-status code { color:var(--muted); font-size:10px; overflow-wrap:anywhere; }.servo-error { color:#b33a3a!important; background:#fff3f3; padding:12px; border-radius:10px; }.servo-panel-actions { display:flex; flex-wrap:wrap; gap:10px; }.servo-reconnect { border:1px solid var(--line); background:var(--surface); color:var(--brand-700); border-radius:10px; font-size:12px; padding:12px 16px; box-shadow:none; cursor:pointer; }.farm-action:disabled { opacity:.6; cursor:not-allowed; }
</style>
