<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../firebase/config'
import { i18n } from '../i18n'
import { normalizeSensorData } from '../utils/sensorData'
import { formatActivityTime, sourceLabels } from '../utils/activityReports'
import AnalyticsReports from './AnalyticsReports.vue'

const callAdmin = httpsCallable(functions, 'poultrackAdmin')
const tr = i18n.tr
const tabs = ['Accounts', 'Devices & configuration', 'Reports & logs']
const tab = ref(tabs[0])
const accounts = ref([])
const nextPage = ref(null)
const selected = ref(null)
const pendingAccount = ref(null)
const monitoring = ref(null)
const minutes = ref(2)
const farm = ref(null)
const busy = ref(false)
const error = ref('')
const status = ref('')
const readings = computed(() => normalizeSensorData(monitoring.value?.readings))
const deviceStatus = computed(() => {
  if (!readings.value) return 'Unavailable'
  const { updatedAt } = readings.value
  const { checkedAt, offlineMinutes } = monitoring.value
  if (!updatedAt || updatedAt > checkedAt + 30000) return 'Unknown'
  return checkedAt - updatedAt > offlineMinutes * 60000 ? 'Stale' : 'Recent'
})
const farmLogs = computed(() => [...(farm.value?.archive || [])].reverse())
const reportSources = computed(() => ({
  iotReadings: farm.value?.readings || [],
  automationLogs: farm.value?.logs || [],
  schedules: farm.value?.schedules || []
}))

async function run(action, fields, apply) {
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    const { data } = await callAdmin({ action, ...fields })
    apply(data)
  } catch (err) {
    error.value = err.code === 'functions/internal' || err.code === 'functions/unavailable'
      ? 'The administrator service could not be reached or could not complete the request.'
      : err.message
  } finally {
    busy.value = false
  }
}

function loadAccounts(append = false) {
  const options = append ? { pageToken: nextPage.value } : {}
  return run('listAccounts', options, data => {
    accounts.value = append ? [...accounts.value, ...data.accounts] : data.accounts
    nextPage.value = data.next
  })
}

function updateAccount() {
  const account = pendingAccount.value
  return run('setAccountDisabled', { uid: account.uid, disabled: !account.disabled }, updated => {
    accounts.value = accounts.value.map(item => item.uid === updated.uid ? updated : item)
    pendingAccount.value = null
    status.value = updated.disabled ? 'Account disabled.' : 'Account enabled.'
  })
}

function refreshMonitoring() {
  return run('getMonitoring', {}, data => {
    monitoring.value = data
    minutes.value = data.offlineMinutes
  })
}

function saveMonitoring() {
  return run('updateMonitoring', { offlineMinutes: minutes.value }, data => {
    monitoring.value = { ...monitoring.value, ...data }
    status.value = 'Monitoring configuration saved.'
  })
}

function requestReport(account) {
  selected.value = account
  farm.value = null
  tab.value = tabs[2]
  return run('getFarmActivity', { uid: account.uid }, data => { farm.value = data })
}

watch(tab, current => {
  error.value = ''
  status.value = ''
  pendingAccount.value = null
  if (current === tabs[1] && !monitoring.value) refreshMonitoring()
}, { flush: 'sync' })
onMounted(() => loadAccounts())
</script>

<template>
  <section class="admin-console">
    <h2>{{ tr('Administration') }}</h2>
    <nav :aria-label="tr('Administration')" class="admin-actions">
      <button v-for="name in tabs" :key="name" type="button" :disabled="busy"
        :aria-pressed="tab === name" @click="tab = name">{{ tr(name) }}</button>
    </nav>
    <p v-if="busy" role="status">{{ tr('Loading…') }}</p>
    <p v-if="error" role="alert">{{ tr(error) }}</p>
    <p v-if="status" role="status">{{ tr(status) }}</p>

    <template v-if="tab === tabs[0]">
      <button type="button" :disabled="busy" @click="loadAccounts()">{{ tr('Refresh accounts') }}</button>
      <p v-if="!busy && !error && !accounts.length">{{ tr('No accounts found.') }}</p>
      <div v-if="accounts.length" class="admin-table" tabindex="0" :aria-label="tr('Accounts')">
        <table>
          <thead><tr><th>{{ tr('Account') }}</th><th>{{ tr('Role') }}</th><th>{{ tr('Status') }}</th><th>{{ tr('Actions') }}</th></tr></thead>
          <tbody>
            <tr v-for="account in accounts" :key="account.uid">
              <td><strong v-if="account.name">{{ account.name }}<br></strong>{{ account.email || account.uid }}</td>
              <td>{{ tr(account.role) }}</td>
              <td>{{ tr(account.disabled ? 'Disabled' : 'Enabled') }}</td>
              <td class="admin-actions">
                <button v-if="!account.protected" type="button" :disabled="busy"
                  @click="pendingAccount = account">{{ tr(account.disabled ? 'Enable' : 'Disable') }}</button>
                <button v-if="account.role !== 'Service'" type="button" :disabled="busy"
                  @click="requestReport(account)">{{ tr('View reports') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="pendingAccount" class="admin-card" role="group" :aria-label="tr('Confirm account status')">
        <p>{{ tr(pendingAccount.disabled ? 'Enable this account?' : 'Disable this account?') }} {{ pendingAccount.email }}</p>
        <button type="button" :disabled="busy" @click="updateAccount">{{ tr('Confirm') }}</button>
        <button type="button" :disabled="busy" @click="pendingAccount = null">{{ tr('Cancel') }}</button>
      </div>
      <button v-if="nextPage" type="button" :disabled="busy" @click="loadAccounts(true)">{{ tr('Load more accounts') }}</button>
    </template>

    <template v-else-if="tab === tabs[1]">
      <button type="button" :disabled="busy" @click="refreshMonitoring">{{ tr('Refresh device readings') }}</button>
      <template v-if="monitoring">
        <form class="admin-card" @submit.prevent="saveMonitoring">
          <label for="admin-offline-minutes">{{ tr('Mark sensor readings stale after (minutes)') }}</label>
          <input id="admin-offline-minutes" v-model.number="minutes" type="number" min="1" max="60" step="1" required :disabled="busy">
          <button type="submit" :disabled="busy">{{ tr('Save configuration') }}</button>
        </form>
        <div class="admin-card">
          <h3>{{ tr('Sensor & device monitoring') }}</h3>
          <dl>
            <dt>{{ tr('Sensor status') }}</dt><dd>{{ tr(deviceStatus) }}</dd>
            <dt>{{ tr('Last sensor reading') }}</dt><dd>{{ readings?.updatedAt ? formatActivityTime(readings.updatedAt) : tr('Unavailable') }}</dd>
            <dt>{{ tr('Temperature') }}</dt><dd>{{ readings?.temperature == null ? '–' : readings.temperature + ' °C' }}</dd>
            <dt>{{ tr('Humidity') }}</dt><dd>{{ readings?.humidity == null ? '–' : readings.humidity + '%' }}</dd>
            <dt>{{ tr('Water level') }}</dt><dd>{{ readings?.waterLevel ?? '–' }}</dd>
            <dt>{{ tr('Feed status') }}</dt><dd>{{ tr(readings?.feedStatus || 'Unavailable') }}</dd>
            <dt>{{ tr('Feeder controller') }}</dt><dd>{{ tr(monitoring.feeder?.status || 'Unavailable') }}</dd>
            <template v-for="(motor, id) in monitoring.motors" :key="id">
              <dt>{{ id }}</dt><dd>{{ tr(motor?.status || 'Unavailable') }}</dd>
            </template>
          </dl>
        </div>
      </template>
    </template>

    <template v-else>
      <p v-if="!selected">{{ tr('Choose a farm account from Accounts to request a report.') }}</p>
      <template v-else>
        <h3>{{ selected.email }}</h3>
        <button type="button" :disabled="busy" @click="requestReport(selected)">{{ tr('Refresh report') }}</button>
        <template v-if="farm">
          <p>{{ tr('Reports combine recent saved farm records with up to 100 archived events.') }}</p>
          <AnalyticsReports :archive="farm.archive" :sources="reportSources" />
          <div class="admin-card">
            <h3>{{ tr('Farm activity log') }}</h3>
            <p v-if="!farmLogs.length">{{ tr('No archived events found.') }}</p>
            <ul v-else>
              <li v-for="event in farmLogs" :key="event.id">
                {{ formatActivityTime(event.occurredAt) }} · {{ tr(sourceLabels[event.source] || event.source) }} · {{ tr(event.operation) }}
              </li>
            </ul>
          </div>
        </template>
      </template>
    </template>
  </section>
</template>

<style scoped>
.admin-console { width: min(100% - 24px, 1100px); min-width: 0; color: #172033; }
.admin-console h2 { margin: 0 0 12px; }
.admin-console button { padding: 8px 12px; font-size: .9rem; }
.admin-console button[aria-pressed="true"] { background: #075e46; color: white; }
.admin-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.admin-console nav { margin-bottom: 16px; }
.admin-table, .admin-card { background: white; border: 1px solid #d7e0e5; border-radius: 12px; margin: 12px 0; }
.admin-table { overflow-x: auto; }
.admin-table table { border-collapse: collapse; width: 100%; text-align: left; }
.admin-table td, .admin-table th { padding: 10px; border-bottom: 1px solid #e2e8f0; }
.admin-table td:first-child { overflow-wrap: anywhere; }
.admin-table td.admin-actions { display: table-cell; }
.admin-table button + button, .admin-card button + button { margin-left: 8px; }
.admin-card { padding: 16px; }
.admin-card h3 { margin: 0 0 10px; }
.admin-card input { max-width: 90px; margin: 0 8px; }
.admin-card dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; }
.admin-card dt { font-weight: 600; }
.admin-card dd { margin: 0; }
</style>
