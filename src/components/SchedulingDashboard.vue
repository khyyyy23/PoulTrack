<script setup>
import { i18n } from '../i18n'
import { computed } from 'vue'
const props = defineProps({ schedules: { type: Array, default: () => [] }, busy: Boolean })
const form = defineModel('form', { required: true })
defineEmits(['save'])
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
const nextDate = (item) => {
  if (!item.time) return null
  const d = new Date(`${item.recurrence === 'daily' ? today() : item.date}T${item.time}`)
  if (Number.isNaN(d.getTime())) return null
  if (item.recurrence === 'daily' && d < new Date()) d.setDate(d.getDate()+1)
  return d
}
const upcoming = computed(() => props.schedules.map(item => ({ ...item, next: nextDate(item) })).filter(item => item.next && item.next >= new Date()).sort((a,b) => a.next - b.next))
const dailyCount = computed(() => props.schedules.filter(item => item.recurrence === 'daily').length)
const todayCount = computed(() => props.schedules.filter(item => item.recurrence === 'daily' || item.date === today()).length)
const label = (type) => type === 'wasteCollection' ? 'Waste collection' : type === 'compost' ? 'Compost turning' : type === 'pickup' ? 'Pickup' : 'Feeding'
const timeLabel = (item) => item.next.toLocaleTimeString(i18n.dateLocale(), { hour: 'numeric', minute: '2-digit' })
const dateLabel = (item) => item.next.toLocaleDateString(i18n.dateLocale(), { month: 'short', day: 'numeric' })
</script>

<template>
  <section class="schedule-workspace">
    <div class="schedule-metrics">
      <article class="schedule-metric"><span class="metric-icon forest">&#9703;</span><div><strong>{{ i18n.tr(todayCount) }}</strong><span>{{ i18n.tr("Today's activities") }}</span></div></article>
      <article class="schedule-metric"><span class="metric-icon leaf">&#8635;</span><div><strong>{{ i18n.tr(dailyCount) }}</strong><span>{{ i18n.tr("Daily routines") }}</span></div></article>
      <article class="schedule-metric"><span class="metric-icon earth">&#9684;</span><div><strong>{{ i18n.tr(upcoming.length) }}</strong><span>{{ i18n.tr("Upcoming schedules") }}</span></div></article>
    </div>
    <div class="schedule-columns">
      <section class="schedule-panel">
        <div class="panel-heading"><span class="heading-icon">+</span><div><h2>{{ i18n.tr("New Schedule") }}</h2><p>{{ i18n.tr("Plan an activity for your poultry house.") }}</p></div></div>
        <form @submit.prevent="$emit('save')">
          <label>{{ i18n.tr("Poultry house") }}<input v-model="form.house" required :placeholder="i18n.tr('Main poultry house')" /></label>
          <div class="field-row"><label>{{ i18n.tr("Activity") }}<select v-model="form.type"><option value="feeding">{{ i18n.tr("Feeding") }}</option><option value="wasteCollection">{{ i18n.tr("Waste collection") }}</option></select></label><label>{{ i18n.tr("Repeat") }}<select v-model="form.recurrence"><option value="once">{{ i18n.tr("Once") }}</option><option value="daily">{{ i18n.tr("Daily") }}</option></select></label></div>
          <div class="field-row"><label v-if="form.recurrence !== 'daily'">{{ i18n.tr("Date") }}<input v-model="form.date" type="date" required /></label><label>{{ i18n.tr("Time") }}<input v-model="form.time" type="time" required /></label></div>
          <p v-if="form.recurrence === 'daily'" class="daily-note">{{ i18n.tr("Repeats every day at the selected time.") }}</p>
          <button type="submit" class="save-schedule" :disabled="busy">{{ i18n.tr(busy ? 'Saving…' : 'Add Schedule') }} <span aria-hidden="true">+</span></button>
        </form>
      </section>
      <section class="schedule-panel upcoming-panel">
        <div class="panel-heading"><span class="heading-icon">&#9703;</span><div><h2>{{ i18n.tr("Upcoming Activities") }}</h2><p>{{ i18n.tr("Your next farm activities, in time order.") }}</p></div><span class="count-badge">{{ i18n.tr(upcoming.length) }}</span></div>
        <div v-if="upcoming.length" class="schedule-list">
          <article v-for="item in upcoming" :key="item.id" class="activity-row">
            <div class="activity-time"><strong>{{ i18n.tr(timeLabel(item)) }}</strong><span>{{ i18n.tr(dateLabel(item)) }}</span></div>
            <div class="activity-info"><h3>{{ i18n.tr(label(item.type)) }}</h3><p>{{ i18n.tr(item.house || 'Main poultry house') }}</p></div>
            <span class="repeat-badge" :class="{ daily: item.recurrence === 'daily' }">{{ i18n.tr(item.recurrence === 'daily' ? 'Daily' : 'Once') }}</span>
          </article>
        </div>
        <div v-else class="schedule-empty"><span aria-hidden="true">&#9703;</span><h3>{{ i18n.tr("No upcoming activities") }}</h3><p>{{ i18n.tr("Add a schedule to organize feeding and waste collection.") }}</p></div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.schedule-workspace { color:var(--ink); }
.schedule-metrics { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-bottom:20px; }
.schedule-metric { display:flex; align-items:center; gap:16px; padding:20px 24px; background:var(--surface); border:1px solid var(--line); border-radius:20px; }
.metric-icon { display:grid; place-items:center; width:50px; height:50px; border-radius:14px; color:white; background:#355e31; font-size:26px; flex-shrink:0; }.leaf { background:#648e39; }.earth { background:#a14d22; }.schedule-metric strong { display:block; font-size:28px; line-height:1.2; }.schedule-metric div > span { display:block; color:var(--muted); font-size:12px; margin-top:5px; }
.schedule-columns { display:grid; grid-template-columns:minmax(280px,.95fr) minmax(0,1.35fr); gap:20px; align-items:start; }.schedule-panel { padding:24px; background:var(--surface); border:1px solid var(--line); border-radius:22px; min-width:0; box-shadow:0 8px 24px #33553a05; }.panel-heading { display:flex; align-items:center; gap:12px; margin-bottom:24px; }.heading-icon { color:var(--brand-600); font-size:26px; }.panel-heading h2 { margin:0; font-size:19px; color:var(--ink); letter-spacing:-.02em; }.panel-heading p { margin:5px 0 0; color:var(--muted); font-size:12px; line-height:1.6; }
form { display:grid; gap:17px; }label { display:grid; gap:8px; font-size:12px; font-weight:600; color:var(--muted); min-width:0; }input,select { width:100%; min-width:0; padding:11px 12px; border:1px solid var(--line); border-radius:10px; background:var(--surface); color:var(--ink); font:inherit; min-height:42px; }.field-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }.daily-note { margin:0; background:var(--brand-50); color:var(--brand-700); padding:12px; border-radius:10px; font-size:12px; }.save-schedule { display:flex; align-items:center; justify-content:space-between; border:0; border-radius:10px; background:var(--brand-600); color:white; font-size:13px; font-weight:700; padding:13px 16px; cursor:pointer; box-shadow:none; }.save-schedule:disabled { opacity:.6; cursor:wait; }input:focus,select:focus { outline:2px solid var(--brand-500); outline-offset:2px; }.save-schedule:focus-visible { outline:3px solid var(--brand-500); outline-offset:3px; }
.count-badge { margin-left:auto; border-radius:20px; background:var(--brand-50); color:var(--brand-700); padding:5px 10px; font-size:12px; font-weight:700; }.schedule-list { display:grid; gap:10px; max-height:510px; overflow-y:auto; }.activity-row { display:flex; align-items:center; gap:16px; padding:16px; background:var(--brand-50); border-radius:14px; }.activity-time { min-width:76px; border-right:1px solid var(--line); padding-right:14px; }.activity-time strong { display:block; font-size:13px; }.activity-time > span { display:block; margin-top:5px; color:var(--muted); font-size:11px; }.activity-info { min-width:0; }.activity-info h3 { margin:0; font-size:13px; }.activity-info p { margin:5px 0 0; color:var(--muted); font-size:11px; overflow-wrap:anywhere; }.repeat-badge { margin-left:auto; font-size:10px; padding:5px 9px; border:1px solid var(--line); border-radius:20px; color:var(--muted); white-space:nowrap; }.repeat-badge.daily { background:var(--surface); color:var(--brand-700); border-color:var(--brand-100); }.schedule-empty { display:grid; justify-items:center; gap:10px; text-align:center; padding:40px 20px; }.schedule-empty > span { font-size:42px; color:var(--brand-600); }.schedule-empty h3 { margin:0; font-size:15px; }.schedule-empty p { margin:0; max-width:260px; font-size:12px; color:var(--muted); line-height:1.7; }
@media(max-width:1100px) { .schedule-columns { grid-template-columns:1fr; } }
@media(max-width:600px) { .schedule-metrics { gap:8px; }.schedule-metric { padding:14px 10px; flex-direction:column; align-items:flex-start; gap:10px; border-radius:16px; }.metric-icon { width:36px; height:36px; font-size:21px; border-radius:10px; }.schedule-metric strong { font-size:23px; }.schedule-metric div > span { font-size:10px; }.schedule-panel { padding:18px; }.activity-row { gap:10px; padding:12px; }.activity-time { min-width:67px; padding-right:10px; }.repeat-badge { padding:4px 6px; } }
</style>
