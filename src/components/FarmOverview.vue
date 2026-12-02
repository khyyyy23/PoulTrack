<script setup>
import { i18n } from '../i18n'
import { computed } from 'vue'
const props = defineProps({ reading: Object, sensorAvailability: Number, schedules: { type: Array, default: () => [] } })
defineEmits(['navigate'])
const number = (keys) => { for (const key of keys) { const v = props.reading?.[key]; if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) return Number(v) } return null }
const uptime = computed(() => {
  const reported = number(['uptimePercent', 'systemUptimePercent', 'uptimePercentage'])
  if (reported !== null && reported >= 0 && reported <= 100) {
    return { value: reported, hint: 'Device-reported availability' }
  }
  return {
    value: props.sensorAvailability?.toFixed(1) ?? null,
    hint: props.sensorAvailability == null ? 'Waiting for sensor activity' : 'Sensor availability this session'
  }
})
const metrics = computed(() => [
  { label: 'System Uptime', value: uptime.value.value, unit: '%', icon: '◷', hint: uptime.value.hint, max: 100, tone: 'earth' },
  { label: 'Temperature', value: number(['temperature', 'temperatureC', 'tempC']), unit: '°C', icon: '♨', hint: 'Optimal range: 20–28°C', max: 40, tone: 'forest' },
  { label: 'Humidity', value: number(['humidity', 'humidityPercent']), unit: '%', icon: '◕', hint: 'Optimal range: 50–70%', max: 100, tone: 'leaf' },
  { label: 'Feed level', value: number(['feedLevel', 'feedPercent', 'feedPercentage', 'feederFillPercent', 'feedRemainingPct']), unit: '%', icon: '♧', hint: 'Refill at: <20%', max: 100, tone: 'gold' }
])
</script>

<template>
  <section class="farm-overview">
    <div class="metric-grid">
      <article v-for="metric in metrics" :key="metric.label" class="overview-metric" :class="metric.tone">
        <div class="metric-top"><span class="metric-symbol">{{ i18n.tr(metric.icon) }}</span><div><strong>{{ i18n.tr(metric.value === null ? '—' : metric.value) }}<small v-if="metric.value !== null">{{ i18n.tr(metric.unit) }}</small></strong><p>{{ i18n.tr(metric.label) }}</p></div></div>
        <div class="meter"><span :style="{ width: metric.value === null ? '0%' : `${Math.max(0, Math.min(100, metric.value / metric.max * 100))}%` }"></span></div>
        <span class="metric-hint">{{ i18n.tr(metric.hint) }}</span>
      </article>
    </div>
    <button class="schedule-banner" @click="$emit('navigate', 'tabScheduling')"><span class="schedule-symbol">◷</span><span><strong>{{ i18n.tr("Keep your farm on schedule") }}</strong><small>{{ i18n.tr(schedules.length) }} {{ i18n.tr("saved activities · feeding, pickups, and compost turning") }}</small></span><span class="banner-action">{{ i18n.tr("Open Scheduling →") }}</span></button>
  </section>
</template>

<style scoped>
.farm-overview { color:#25302f; }
.metric-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:20px; margin-bottom:28px; }
.overview-metric { background:#ffffffb8; border:1px solid #ffffff; border-radius:24px; padding:24px 22px; --tone:#42734d; }
.forest { --tone:#355e31; }.leaf { --tone:#648e39; }.earth { --tone:#a14d22; }.gold { --tone:#e9b709; }
.metric-top { display:flex; justify-content:space-between; align-items:center; gap:12px; }
.metric-symbol { display:grid; place-items:center; background:var(--tone); color:white; width:52px; height:56px; border-radius:16px; font-size:26px; flex-shrink:0; box-shadow:0 5px 12px #354b3214; }
.metric-top > div { text-align:right; }.metric-top strong { font-size:28px; color:#202b39; line-height:1.2; }.metric-top small { font-size:22px; }.metric-top p { margin:3px 0 0; color:#617080; font-size:13px; }
.meter { height:9px; border-radius:20px; background:#e5e8ec; margin:18px 0 9px; overflow:hidden; }.meter span { display:block; height:100%; background:var(--tone); border-radius:20px; }.metric-hint { color:#728071; font-size:11px; }
.schedule-banner { display:flex; align-items:center; gap:16px; width:100%; margin-top:25px; padding:22px 26px; border:1px solid #dce8dc; border-radius:22px; background:#eaf1e7; color:#355e31; text-align:left; box-shadow:none; cursor:pointer; }.schedule-banner small { display:block; margin-top:5px; color:#6f806b; font-size:12px; }.schedule-symbol { font-size:32px; }.banner-action { margin-left:auto; font-size:13px; font-weight:700; }
button:focus-visible { outline:3px solid #7ea76e; outline-offset:3px; }
@media(max-width:1200px) { .metric-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:540px) { .metric-grid { gap:10px; }.overview-metric { padding:16px 12px; border-radius:18px; }.metric-top { gap:8px; }.metric-symbol { width:34px; height:40px; font-size:20px; border-radius:10px; }.metric-top strong { font-size:22px; }.metric-top small { font-size:17px; }.metric-top p { font-size:11px; }h2 { font-size:18px; }.schedule-banner { flex-wrap:wrap; padding:20px; }.banner-action { margin-left:0; } }


@media(max-width:600px) {
  .metric-grid { gap:10px; margin-bottom:18px; }.overview-metric { padding:16px 12px; border:1px solid var(--line); }.metric-top { display:grid; grid-template-columns:34px minmax(0,1fr); gap:8px; }.metric-top > div { min-width:0; }.metric-top strong { font-size:23px; }.metric-top p { font-size:12px; line-height:1.4; overflow-wrap:anywhere; }.metric-hint { font-size:10px; line-height:1.5; }.control-link { gap:10px; padding:12px 8px; margin-bottom:12px; }.control-symbol { width:40px; height:42px; }.control-copy strong { font-size:14px; }.control-copy small { font-size:11px; line-height:1.5; }.panel-note { font-size:12px; }.schedule-banner { padding:18px; gap:12px; }.schedule-banner strong { font-size:14px; }
}
</style>
