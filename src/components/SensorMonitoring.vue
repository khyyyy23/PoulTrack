<script setup>
import {computed} from 'vue'
import {i18n} from '../i18n'
const props = defineProps({state:{type:Object,required:true},freshness:{type:String,required:true}})
defineEmits(['retry'])
const reading = computed(() => props.state.reading)
const format = (value,unit='',digits=2) => value === null || value === undefined ? 'Unavailable' : `${value.toFixed(digits)}${unit}`
const cards = computed(() => [
  {label:'Water Level',value:format(reading.value?.waterLevel,'',0),hint:'Analog reading'},
  {label:'Feed Distance',value:reading.value ? reading.value.feedDistance === null ? 'NO ECHO' : format(reading.value.feedDistance,' cm') : 'Unavailable',hint:'Ultrasonic sensor'},
  {label:'Feed Status',value:reading.value?.feedStatus || 'Unavailable',hint:'Detection threshold: 10 cm'},
  {label:'Temperature',value:format(reading.value?.temperature,' °C'),hint:'DHT11'},
  {label:'Humidity',value:format(reading.value?.humidity,'%'),hint:'DHT11'}
])
const freshnessLabel = computed(() => ({recent:'Recent readings',stale:'Stale readings — no update for over 2 minutes',unknown:'Reading time unavailable or invalid',disconnected:'Disconnected — showing last available readings',unavailable:'Sensor readings unavailable'}[props.freshness]))
const lastUpdated = computed(() => reading.value?.updatedAt ? new Date(reading.value.updatedAt).toLocaleString(i18n.dateLocale(),{timeZone:'Asia/Singapore'}) : 'Unavailable')
</script>

<template>
  <section class="sensor-monitor" :aria-label="i18n.tr('Sensor Monitoring')" :aria-busy="state.loading">
    <div class="sensor-heading"><h2>{{ i18n.tr('Sensor Monitoring') }}</h2><span class="sensor-connection" :class="{connected:state.connected}">{{ i18n.tr(state.connected ? 'Firebase connected' : 'Firebase disconnected') }}</span></div>
    <p v-if="state.loading" role="status">{{ i18n.tr('Waiting for sensor readings…') }}</p>
    <p v-if="state.error" class="sensor-error" role="alert">{{ i18n.tr(state.error) }} <button type="button" @click="$emit('retry')">{{ i18n.tr('Retry connection') }}</button></p>
    <p v-else-if="!state.loading && !reading">{{ i18n.tr('No sensor data reported yet. Waiting for the ESP32 to publish readings.') }}</p>
    <p v-if="reading" class="sensor-freshness" :class="{warning:freshness !== 'recent'}" role="status">{{ i18n.tr(freshnessLabel) }}<span v-if="state.error"> · {{ i18n.tr('Showing last available readings') }}</span></p>
    <div class="sensor-grid">
      <article v-for="card in cards" :key="card.label" class="sensor-card"><h3>{{ i18n.tr(card.label) }}</h3><strong>{{ i18n.tr(state.loading && !reading ? 'Loading…' : card.value) }}</strong><small>{{ i18n.tr(card.hint) }}</small></article>
    </div>
    <p class="sensor-updated">{{ i18n.tr('Last Updated') }}: <time v-if="reading?.updatedAt" :datetime="new Date(reading.updatedAt).toISOString()">{{ lastUpdated }}</time><span v-else>{{ i18n.tr(lastUpdated) }}</span> · Asia/Singapore</p>
  </section>
</template>

<style scoped>
.sensor-monitor { padding:28px 32px; margin-bottom:24px; border:1px solid var(--line); border-radius:24px; background:var(--surface); color:var(--ink); }
.sensor-heading { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px; }.sensor-heading h2 { margin:0; font-size:20px; }.sensor-connection { padding:6px 10px; border-radius:20px; background:#eef1ef; color:var(--muted); font-size:11px; }.sensor-connection.connected { background:var(--brand-50); color:var(--brand-700); }
.sensor-grid { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:14px; }.sensor-card { display:flex; flex-direction:column; gap:14px; padding:18px 14px; border:1px solid var(--line); border-radius:16px; min-width:0; }.sensor-card h3 { margin:0; font-size:13px; color:var(--muted); }.sensor-card strong { font-size:21px; overflow-wrap:anywhere; }.sensor-card small { margin-top:auto; font-size:11px; color:var(--muted); }p { color:var(--muted); font-size:13px; line-height:1.7; }.sensor-updated { margin:18px 0 0; }.warning { color:#9e4b20; }.sensor-error { color:#b33a3a; }.sensor-error button { color:var(--brand-700); border:1px solid var(--line); border-radius:8px; background:var(--surface); padding:6px 10px; cursor:pointer; }
@media(max-width:1100px) { .sensor-grid { grid-template-columns:repeat(3,minmax(0,1fr)); } }@media(max-width:600px) { .sensor-monitor { padding:22px 20px; }.sensor-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }.sensor-card { padding:16px 12px; }.sensor-card strong { font-size:18px; } }
</style>
