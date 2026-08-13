<template>
  <section class="card">
    <div class="card-header">
      <h2 class="card-title">
        <span class="card-icon schedule"></span>
        {{ i18n.t('schedulingTitle') }}
      </h2>
      <p class="card-subtitle">
        {{ i18n.t('schedulingDesc') }}
      </p>
    </div>

    <form class="form-grid" @submit.prevent="addSchedule">
      <div class="form-group">
        <label>{{ i18n.t('poultryHouse') }}</label>
        <input v-model="scheduleForm.house" :placeholder="i18n.t('poultryHouse')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('recurrence') || 'Recurrence' }}</label>
        <select v-model="scheduleForm.recurrence" class="form-input">
          <option value="once">Once</option>
          <option value="daily">Daily</option>
        </select>
      </div>

      <div class="form-group" v-if="scheduleForm.recurrence === 'once'">
        <label>{{ i18n.t('date') }}</label>
        <input v-model="scheduleForm.date" type="date" :placeholder="i18n.t('date')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('time') }}</label>
        <input v-model="scheduleForm.time" type="time" :placeholder="i18n.t('time')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('taskType') }}</label>
        <select v-model="scheduleForm.type" class="form-input">
          <option value="feeding">{{ i18n.t('feeding') }}</option>
          <option value="pickup">{{ i18n.t('pickup') }}</option>
          <option value="compost">{{ i18n.t('compostTurning') }}</option>
        </select>
      </div>

      <div class="form-group form-full">
        <button class="btn btn-primary" type="submit" :disabled="loading">
          <span class="btn-spinner" v-if="loading"></span>
          {{ loading ? i18n.t('saving') : i18n.t('addSchedule') }}
        </button>
      </div>
    </form>

    <div class="section-divider">
      <h3 class="section-title">{{ i18n.t('upcomingTasks') }}</h3>
      <span class="badge badge-gray">{{ schedules.length }} {{ i18n.t('items') }}</span>
    </div>

    <div class="list" v-if="schedules.length">
      <div v-for="item in schedules.slice(0, 5)" :key="item.id" class="list-item">
        <div class="list-item-header">
          <div class="list-item-title">
            <span class="status-indicator" :class="getScheduleTypeClass(item.type)"></span>
            <h3>{{ taskTypeLabel(item.type) }}</h3>
          </div>
          <span class="timestamp">{{ formatDate(item.createdAt) }}</span>
        </div>
        <div class="list-item-content">
          <div class="tags">
            <span class="tag tag-outline">{{ item.house }}</span>
            <span class="tag tag-outline">{{ item.recurrence === 'daily' ? 'Daily' : item.date }} {{ item.time }}</span>
          </div>
        </div>
      </div>
    </div>

    <p v-else class="empty-state">{{ i18n.t('noSchedules') }}</p>

    <transition name="slide-up">
      <div v-if="message" :class="['toast', messageType]">
        <span class="toast-icon" :class="getToastIcon(messageType)"></span>
        {{ message }}
      </div>
    </transition>
  </section>
</template>

<script setup>
import { onMounted, ref, watch, onBeforeUnmount } from 'vue'
import { dbService } from '../firebase/database'
import { i18n } from '../i18n'

const loading = ref(false)
const message = ref('')
const messageType = ref('success')

const schedules = ref([])

const pad = (n) => n.toString().padStart(2, '0')
const getCurrentDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const getCurrentTime = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const scheduleForm = ref({ house: '', date: getCurrentDate(), recurrence: 'once', time: getCurrentTime(), type: 'feeding' })

let timeInterval = null
const startRealtimeClock = () => {
  if (timeInterval) return
  timeInterval = setInterval(() => {
    scheduleForm.value.time = getCurrentTime()
  }, 1000)
}
const stopRealtimeClock = () => {
  if (timeInterval) {
    clearInterval(timeInterval)
    timeInterval = null
  }
}

let unsubscribeSchedules = null
const loadSchedules = async () => {
  // subscribe to realtime updates and map object -> array
  if (unsubscribeSchedules) return
  unsubscribeSchedules = dbService.subscribeToRealtime('schedules', (val) => {
    const arr = val ? Object.keys(val).map((k) => ({ id: k, ...val[k] })) : []
    schedules.value = arr.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  })
}

const formatDate = (value) => (value ? new Date(value).toLocaleString() : i18n.t('na'))
const getToastIcon = (type) => (type === 'success' ? 'icon-check' : 'icon-error')

const showMessage = (text, type = 'success') => {
  message.value = text
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 3000)
}

const getScheduleTypeClass = (type) => ({ feeding: 'status-feeding', pickup: 'status-pickup', compost: 'status-compost' }[type] || 'status-default')
const taskTypeLabel = (type) => {
  if (type === 'feeding') return i18n.t('feeding')
  if (type === 'pickup') return i18n.t('pickup')
  if (type === 'compost') return i18n.t('compostTurning')
  return type
}

watch(
  () => scheduleForm.value.recurrence,
  (value) => {
    if (value === 'daily') {
      scheduleForm.value.date = ''
    } else {
      // ensure date is current when switching back to 'once'
      scheduleForm.value.date = getCurrentDate()
    }
  }
)

const addSchedule = async () => {
  loading.value = true
  const payload = {
    ...scheduleForm.value,
    date: scheduleForm.value.recurrence === 'daily' ? '' : scheduleForm.value.date
  }
  const result = await dbService.pushRealtime('schedules', {
    ...payload,
    createdAt: new Date().toISOString()
  })
  if (result.success) {
    showMessage(i18n.t('scheduleSaved'))
    scheduleForm.value = { house: '', date: getCurrentDate(), recurrence: 'once', time: getCurrentTime(), type: 'feeding' }
  } else {
    showMessage(result.error || i18n.t('failedSave'), 'error')
  }
  loading.value = false
}

onMounted(() => {
  loadSchedules()
  startRealtimeClock()
})

onBeforeUnmount(() => {
  stopRealtimeClock()
  if (typeof unsubscribeSchedules === 'function') unsubscribeSchedules()
  unsubscribeSchedules = null
})
</script>