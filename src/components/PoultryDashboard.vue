<template>
  <div class="dashboard">
    <!-- Hero Section -->
    <section class="hero">
      <div class="hero-content">
        <h1>{{ i18n.t('dashboardTitle') }}</h1>
        <p class="hero-description">
          {{ i18n.t('dashboardIntro') }}
        </p>
      </div>
      <div class="hero-stats">
        <div class="stat-card">
          <div class="stat-value">{{ automationStats.total }}</div>
          <div class="stat-label">{{ i18n.t('automationLogs') }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ automationStats.pending }}</div>
          <div class="stat-label">{{ i18n.t('pending') }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ automationStats.completed }}</div>
          <div class="stat-label">{{ i18n.t('completed') }}</div>
        </div>
      </div>
    </section>

    <!-- Tab Navigation -->
    <section class="tabs-container">
      <div class="tabs-desktop">
        <button
          v-for="tabItem in tabs"
          :key="tabItem"
          class="tab"
          :class="{ active: tab === tabItem }"
          :aria-label="i18n.t(tabItem)"
          :title="i18n.t(tabItem)"
          @click="tab = tabItem"
        >
          <span class="tab-icon" :class="getTabIcon(tabItem)"></span>
          <span class="tab-label">{{ i18n.t(tabItem) }}</span>
        </button>
      </div>

      <div v-if="isMobileTabs" class="tabs-mobile">
        <transition name="fade">
          <div v-if="isTabsMenuOpen" class="tabs-backdrop" @click="closeTabsMenu"></div>
        </transition>

        <transition name="drawer-slide">
          <aside v-if="isTabsMenuOpen" class="tabs-drawer" aria-label="Dashboard sections">
            <div class="tabs-drawer-header">
              <strong>Menu</strong>
              <button class="tabs-drawer-close" type="button" aria-label="Close menu" @click="closeTabsMenu">
                ×
              </button>
            </div>

            <div class="tabs-drawer-body">
            <button
              v-for="tabItem in tabs"
              :key="tabItem"
              class="tabs-mobile-item"
              :class="{ active: tab === tabItem }"
              :aria-label="i18n.t(tabItem)"
              :title="i18n.t(tabItem)"
              type="button"
              @click="selectTab(tabItem)"
            >
              <span class="tab-icon" :class="getTabIcon(tabItem)"></span>
              <span class="tab-label">{{ i18n.t(tabItem) }}</span>
            </button>
            </div>
          </aside>
        </transition>
      </div>
    </section>

    <div class="device-status-banner" :class="deviceStatusClass">
      <div class="device-status-content">
        <span class="device-status-dot"></span>
        <div>
          <strong>IoT Device</strong>
          <small>{{ deviceStatus.message }}</small>
        </div>
      </div>
      <span class="device-status-label">{{ deviceStatus.label }}</span>
    </div>

    <!-- Main Content -->
    <div class="main-content">
      <!-- Automation Tab -->
      <section v-if="tab === 'tabAutomation'" class="card">
        <div class="card-header">
          <h2 class="card-title">
            <span class="card-icon automation"></span>
            {{ i18n.t('automationTitle') }}
          </h2>
          <p class="card-subtitle">
            {{ i18n.t('automationDesc') }}
          </p>
        </div>

        <!-- Automation status grid removed per request -->

        <form class="form-grid" @submit.prevent="sendIoTCommand">
          <div class="form-group">
            <label>{{ i18n.t('system') }}</label>
            <select v-model="automationForm.system" required class="form-input">
              <option value="feeding">{{ i18n.t('feeding') }}</option>
              <option value="watering">{{ i18n.t('watering') }}</option>
              <option value="curtain">{{ i18n.t('curtain') }}</option>
              <option value="ventilation">{{ i18n.t('ventilation') }}</option>
            </select>
          </div>
          
          <div class="form-group">
            <label>{{ i18n.t('poultryHouse') }}</label>
            <input v-model="automationForm.house" :placeholder="i18n.t('poultryHouse')" required class="form-input" />
          </div>
          
          <div class="form-group">
            <label>{{ i18n.t('mode') }}</label>
            <select v-model="automationForm.mode" required class="form-input">
              <option value="auto">{{ i18n.t('auto') }}</option>
              <option value="manual">{{ i18n.t('manualOverride') }}</option>
            </select>
          </div>

          <div class="form-group">
            <label>House Scale</label>
            <select v-model="automationForm.houseScale" required class="form-input">
              <option value="small">Small</option>
              <option value="medium">Medium</option>
            </select>
          </div>

          <div class="form-group">
            <label>Temperature (C)</label>
            <input v-model.number="automationForm.targetTemp" type="number" min="20" max="40" class="form-input" readonly required />
          </div>

          <div class="form-group">
            <label>Humidity (%)</label>
            <input v-model.number="automationForm.targetHumidity" type="number" min="30" max="90" class="form-input" readonly required />
          </div>

          <div class="form-group">
            <label>Curtain Opening (%)</label>
            <input v-model.number="automationForm.curtainOpenPercent" type="number" min="0" max="100" class="form-input" readonly required />
          </div>

          <div class="form-group form-full">
            <button class="btn btn-primary" type="submit" :disabled="loading">
              <span class="btn-spinner" v-if="loading"></span>
              {{ loading ? i18n.t('sending') : '📡 Send Command to IoT' }}
            </button>
          </div>
        </form>

        <div class="section-divider">
          <h3 class="section-title">{{ i18n.t('recentLogs') }}</h3>
          <span class="badge badge-gray">{{ automationLogs.length }} {{ i18n.t('items') }}</span>
        </div>

        <div class="list" v-if="automationLogs.length">
          <div v-for="log in automationLogs.slice(0, 10)" :key="log.id" class="list-item">
            <div class="list-item-header">
              <div class="list-item-title">
                <span class="status-indicator" :class="log.status === 'completed' ? 'status-success' : 'status-pending'"></span>
                <strong>{{ i18n.t(log.system) }}</strong>
                <span class="list-item-subtitle">— 🏠 {{ log.house }}</span>
              </div>
              <span class="timestamp">{{ formatDate(log.createdAt) }}</span>
            </div>
            <div class="list-item-content">
              <div class="tags">
                <span class="tag" :class="log.status === 'completed' ? 'tag-success' : 'tag-pending'">
                  {{ log.status === 'completed' ? '✓ Completed' : '⏳ Pending' }}
                </span>
                <span class="tag tag-outline">
                  {{ i18n.t('modeLabel') }}: {{ i18n.t(log.mode === 'auto' ? 'auto' : 'manualOverride') }}
                </span>
                <span class="tag tag-outline">{{ log.houseScale || 'small' }}</span>
                <span class="tag tag-outline">{{ log.targetTemp || 29 }}C / {{ log.targetHumidity || 65 }}%</span>
                <span class="tag tag-outline">Curtain {{ log.curtainOpenPercent || 0 }}%</span>
              </div>
              
              <!-- IoT Response (shown when completed) -->
              <div v-if="log.status === 'completed' && (log.sensor || log.note)" class="iot-response">
                <div v-if="log.sensor" class="response-item">
                  <span class="response-label">📊 Sensor Feedback:</span>
                  <span class="response-value">{{ log.sensor }}</span>
                </div>
                <div v-if="log.note" class="response-item">
                  <span class="response-label">📝 Action Note:</span>
                  <span class="response-value">{{ log.note }}</span>
                </div>
              </div>
              
              <!-- Waiting message for pending commands -->
              <p v-if="log.status === 'pending'" class="list-item-text text-muted">
                ⏳ Waiting for IoT device response...
              </p>
            </div>
          </div>
        </div>
        <p v-else class="empty-state">{{ i18n.t('noLogs') }}</p>
      </section>

      <!-- Residue, Pickups, Reports, and Scheduling sections moved to dedicated components -->
      <ResidueSection v-else-if="tab === 'tabResidue'" />
      <PickupsSection v-else-if="tab === 'tabPickups'" />
      <BatchReportsSection v-else-if="tab === 'tabReports'" />
      <SchedulingSection v-else-if="tab === 'tabScheduling'" />

      <!-- Toast Message -->
      <transition name="slide-up">
        <div v-if="message" :class="['toast', messageType]">
          <span class="toast-icon" :class="getToastIcon(messageType)"></span>
          {{ message }}
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { dbService } from '../firebase/database'
import { i18n } from '../i18n'
import ResidueSection from './ResidueSection.vue'
import PickupsSection from './PickupsSection.vue'
import BatchReportsSection from './BatchReportsSection.vue'
import SchedulingSection from './SchedulingSection.vue'

const tabs = ['tabAutomation', 'tabResidue', 'tabPickups', 'tabReports', 'tabScheduling']
const tab = ref(tabs[0])
const isTabsMenuOpen = ref(false)
const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 0)

const isMobileTabs = computed(() => viewportWidth.value <= 640)

const loading = ref(false)
const message = ref('')
const messageType = ref('success')

const automationLogs = ref([])

const automationStats = computed(() => ({
  total: automationLogs.value.length,
  pending: automationLogs.value.filter((log) => log.status === 'pending').length,
  completed: automationLogs.value.filter((log) => log.status === 'completed').length
}))

const deviceStatus = ref({
  status: 'unknown',
  label: 'Checking…',
  message: 'Waiting for the latest IoT response.'
})

const deviceStatusClass = computed(() => ({
  online: 'device-status-online',
  warning: 'device-status-warning',
  offline: 'device-status-offline',
  unknown: 'device-status-unknown'
}[deviceStatus.value.status] || 'device-status-unknown'))

const automationForm = ref({
  system: 'feeding',
  house: '',
  mode: 'auto',
  houseScale: 'small',
  targetTemp: 29,
  targetHumidity: 65,
  curtainOpenPercent: 0
})

const sensorTargetMeta = ref({
  updatedAt: null,
  source: 'IoT sensor stream',
  autoCurtainAt: null
})

const HIGH_TEMP_THRESHOLD = 30
const HIGH_HUMIDITY_THRESHOLD = 67
const CURTAIN_OPEN_RULES = '30C = 20%, 31C = 40%, 32C = 60%, 33C = 80%, 34C+ = 100%'

const unsubscribeAutomation = ref(null)

const handleToggleTabs = () => {
  isTabsMenuOpen.value = !isTabsMenuOpen.value
}

const updateViewportWidth = () => {
  viewportWidth.value = window.innerWidth
}

// Helper functions
const getTabIcon = (tab) => {
  const icons = {
    tabAutomation: 'icon-automation',
    tabResidue: 'icon-waste',
    tabPickups: 'icon-pickup',
    tabReports: 'icon-report',
    tabScheduling: 'icon-schedule'
  }
  return icons[tab] || ''
}

const closeTabsMenu = () => {
  isTabsMenuOpen.value = false
}

const selectTab = (tabItem) => {
  tab.value = tabItem
  closeTabsMenu()
}

const getToastIcon = (type) => {
  return type === 'success' ? 'icon-check' : 'icon-error'
}

const showMessage = (text, type = 'success') => {
  message.value = text
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 3000)
}

const loadCollection = async (name, setter) => {
  const result = await dbService.getDocuments(name)
  if (result.success) {
    setter(
      result.data.sort((a, b) => {
        const aTime = new Date(a.createdAt || 0).getTime()
        const bTime = new Date(b.createdAt || 0).getTime()
        return bTime - aTime
      })
    )
  }
}

const refreshAll = async () => {
  await loadCollection('automationLogs', (data) => (automationLogs.value = data))
}

const getSensorTargetsByScale = (scale) => {
  if (scale === 'medium') {
    return {
      temp: Number((28 + Math.random() * 2).toFixed(1)),
      humidity: Number((63 + Math.random() * 4).toFixed(1))
    }
  }

  return {
    temp: Number((29 + Math.random() * 2).toFixed(1)),
    humidity: Number((65 + Math.random() * 4).toFixed(1))
  }
}

const getCurtainOpeningByTemp = (temp) => {
  if (temp < HIGH_TEMP_THRESHOLD) return 0
  if (temp < 31) return 20
  if (temp < 32) return 40
  if (temp < 33) return 60
  if (temp < 34) return 80
  return 100
}

const evaluateDeviceStatus = () => {
  const pendingLog = automationLogs.value.find((log) => log.status === 'pending')
  const pendingAge = pendingLog ? Date.now() - new Date(pendingLog.createdAt || 0).getTime() : 0

  if (pendingAge > 30000) {
    deviceStatus.value = {
      status: 'offline',
      label: 'Not responding',
      message: `No device response for ${Math.round(pendingAge / 1000)}s.`
    }
    return
  }

  const latestLog = [...automationLogs.value].sort((a, b) => {
    const aTime = new Date(a.respondedAt || a.createdAt || 0).getTime()
    const bTime = new Date(b.respondedAt || b.createdAt || 0).getTime()
    return bTime - aTime
  })[0]

  if (!latestLog) {
    deviceStatus.value = {
      status: 'unknown',
      label: 'Checking…',
      message: 'Waiting for the latest IoT response.'
    }
    return
  }

  const lastSeen = new Date(latestLog.respondedAt || latestLog.createdAt || 0).getTime()
  const staleMs = Date.now() - lastSeen

  if (staleMs <= 60000) {
    deviceStatus.value = {
      status: 'online',
      label: 'Online',
      message: 'IoT device is active and responding.'
    }
    return
  }

  if (staleMs <= 180000) {
    deviceStatus.value = {
      status: 'warning',
      label: 'Slow',
      message: 'A response is delayed or network latency is higher than usual.'
    }
    return
  }

  deviceStatus.value = {
    status: 'offline',
    label: 'Offline',
    message: 'The device has not responded for more than 3 minutes.'
  }
}

const refreshSensorTargets = () => {
  const targets = getSensorTargetsByScale(automationForm.value.houseScale)
  automationForm.value.targetTemp = targets.temp
  automationForm.value.targetHumidity = targets.humidity
  automationForm.value.curtainOpenPercent = getCurtainOpeningByTemp(targets.temp)
  sensorTargetMeta.value.updatedAt = new Date().toISOString()

  if (automationForm.value.curtainOpenPercent > 0 && targets.humidity >= HIGH_HUMIDITY_THRESHOLD) {
    automationForm.value.system = 'curtain'
    automationForm.value.mode = 'auto'
    sensorTargetMeta.value.autoCurtainAt = new Date().toISOString()
  }
}

watch(
  () => automationForm.value.houseScale,
  () => {
    refreshSensorTargets()
  },
  { immediate: true }
)

watch(
  () => automationForm.value.house,
  (newHouse) => {
    if (newHouse && newHouse.trim()) {
      refreshSensorTargets()
    }
  }
)

watch(
  automationLogs,
  () => {
    evaluateDeviceStatus()
  },
  { deep: true }
)

const sendIoTCommand = async () => {
  loading.value = true
  refreshSensorTargets()
  
  // Send command with pending status - IoT device will update with response
  const command = {
    system: automationForm.value.system,
    house: automationForm.value.house,
    mode: automationForm.value.mode,
    houseScale: automationForm.value.houseScale,
    targetTemp: Number(automationForm.value.targetTemp || 0),
    targetHumidity: Number(automationForm.value.targetHumidity || 0),
    curtainOpenPercent: Number(automationForm.value.curtainOpenPercent || 0),
    status: 'pending',
    sensor: null,
    note: null
  }
  
  const result = await dbService.addDocument('automationLogs', command)
  if (result.success) {
    showMessage('✓ Command sent to IoT device!')
    automationForm.value = {
      system: 'feeding',
      house: '',
      mode: 'auto',
      houseScale: 'small',
      targetTemp: 29,
      targetHumidity: 65,
      curtainOpenPercent: 0
    }
    refreshSensorTargets()
    
    // Add to top of list optimistically
    automationLogs.value.unshift({
      id: result.id,
      ...command,
      createdAt: new Date().toISOString()
    })
    
    // Also write to Realtime Database so devices and listeners receive it immediately
    try {
      await dbService.writeRealtime(`automationLogs/${result.id}`, {
        id: result.id,
        ...command,
        createdAt: new Date().toISOString()
      })
    } catch (e) {
      console.error('Failed to write realtime log:', e)
    }

    // Simulate IoT response after 3-5 seconds (in production, this would come from actual IoT device)
    simulateIoTResponse(result.id, command.system)
  } else {
    showMessage(result.error || 'Failed to send command', 'error')
  }
  loading.value = false
}

// Simulate IoT device responding (remove this in production with real IoT integration)
const simulateIoTResponse = async (logId, system) => {
  const delay = 3000 + Math.random() * 2000 // 3-5 seconds
  
  setTimeout(async () => {
    const responses = {
      feeding: {
        sensor: 'Feed level: 85%, Motor: Active, Dispense rate: 2.5 kg/min',
        note: 'Feeding cycle completed. 15kg dispensed to House A, duration 6 minutes.',
        feedRemainingKg: 84.5,
        feedDispensedKg: 15,
        feederFillPercent: 85,
        waterRemainingL: null,
        waterDispensedL: null
      },
      watering: {
        sensor: 'Water pressure: 2.3 bar, Flow rate: 4.2 L/min, Tank level: 72%',
        note: 'Watering system activated. All nipples operational, no blockages detected.',
        waterRemainingL: 72.0,
        waterDispensedL: 18.5,
        feedRemainingKg: null,
        feedDispensedKg: null,
        feederFillPercent: null
      },
      curtain: {
        sensor: 'Position: 45% open, Motor current: 1.2A, Light sensor: 850 lux',
        note: 'Curtain adjusted to 45% opening. Ventilation optimized for current temperature.'
      },
      ventilation: {
        sensor: 'Fan speed: 1450 RPM, Internal temp: 28°C, Humidity: 62%',
        note: 'Ventilation fan running at 80% capacity. Temperature stable within optimal range.'
      }
    }
    
    const response = responses[system] || { 
      sensor: 'System active, all parameters normal',
      note: 'Command executed successfully'
    }
    
    // Update the log with IoT response
    const updateResult = await dbService.updateDocument('automationLogs', logId, {
      status: 'completed',
      sensor: response.sensor,
      note: response.note,
      feedRemainingKg: response.feedRemainingKg ?? null,
      feedDispensedKg: response.feedDispensedKg ?? null,
      feederFillPercent: response.feederFillPercent ?? null,
      waterRemainingL: response.waterRemainingL ?? null,
      waterDispensedL: response.waterDispensedL ?? null,
      respondedAt: new Date().toISOString()
    })
    
    if (updateResult.success) {
      // Update local array
      const index = automationLogs.value.findIndex(log => log.id === logId)
      if (index !== -1) {
        automationLogs.value[index] = {
          ...automationLogs.value[index],
          status: 'completed',
          sensor: response.sensor,
          note: response.note,
          feedRemainingKg: response.feedRemainingKg ?? automationLogs.value[index].feedRemainingKg ?? null,
          feedDispensedKg: response.feedDispensedKg ?? automationLogs.value[index].feedDispensedKg ?? null,
          feederFillPercent: response.feederFillPercent ?? automationLogs.value[index].feederFillPercent ?? null,
          waterRemainingL: response.waterRemainingL ?? automationLogs.value[index].waterRemainingL ?? null,
          waterDispensedL: response.waterDispensedL ?? automationLogs.value[index].waterDispensedL ?? null,
          respondedAt: new Date().toISOString()
        }
      }
      // Also update Realtime Database so UI and devices sync
      try {
        await dbService.updateRealtime(`automationLogs/${logId}`, {
          status: 'completed',
          sensor: response.sensor,
          note: response.note,
          feedRemainingKg: response.feedRemainingKg ?? null,
          feedDispensedKg: response.feedDispensedKg ?? null,
          feederFillPercent: response.feederFillPercent ?? null,
          waterRemainingL: response.waterRemainingL ?? null,
          waterDispensedL: response.waterDispensedL ?? null,
          respondedAt: new Date().toISOString()
        })
      } catch (e) {
        console.error('Failed to update realtime response:', e)
      }

      showMessage('📡 IoT device responded!')
    }
  }, delay)
}


const formatDate = (value) => {
  if (!value) return i18n.t('na')
  return new Date(value).toLocaleString()
}

onMounted(async () => {
  updateViewportWidth()
  window.addEventListener('resize', updateViewportWidth)

  await refreshAll()
  evaluateDeviceStatus()

  // Subscribe to realtime automation logs so IoT device updates appear instantly
  try {
    unsubscribeAutomation.value = dbService.subscribeToRealtime('automationLogs', (data) => {
      if (!data) {
        automationLogs.value = []
        return
      }
      const arr = Object.keys(data).map((k) => ({ id: k, ...data[k] }))
      arr.sort((a, b) => {
        const aTime = new Date(a.createdAt || 0).getTime()
        const bTime = new Date(b.createdAt || 0).getTime()
        return bTime - aTime
      })
      automationLogs.value = arr
      evaluateDeviceStatus()
    })
  } catch (err) {
    console.error('Realtime subscribe failed:', err)
  }

  window.addEventListener('toggle-dashboard-tabs', handleToggleTabs)
})

onUnmounted(() => {
  if (unsubscribeAutomation.value) {
    try { unsubscribeAutomation.value() } catch (e) { /* ignore */ }
  }

  window.removeEventListener('resize', updateViewportWidth)
  window.removeEventListener('toggle-dashboard-tabs', handleToggleTabs)
})
</script>

<style src="./css/PoultryDashboard.css"></style>