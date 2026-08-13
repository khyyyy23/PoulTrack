<template>
  <section class="card">
    <div class="card-header">
      <h2 class="card-title">
        <span class="card-icon pickup"></span>
        {{ i18n.t('pickupsTitle') }}
      </h2>
      <p class="card-subtitle">
        {{ i18n.t('pickupsDesc') }}
      </p>
    </div>

    <form class="form-grid" @submit.prevent="addPickup">
      <div class="form-group">
        <label>{{ i18n.t('pickupId') }}</label>
        <input v-model="pickupForm.pickupId" :placeholder="i18n.t('pickupId')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('batchId') }}</label>
        <input v-model="pickupForm.batchId" :placeholder="i18n.t('batchId')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('cooperative') }}</label>
        <input v-model="pickupForm.coop" :placeholder="i18n.t('cooperative')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('status') }}</label>
        <select v-model="pickupForm.status" class="form-input">
          <option value="scheduled">{{ i18n.t('scheduled') }}</option>
          <option value="picked">{{ i18n.t('picked') }}</option>
          <option value="delivered">{{ i18n.t('delivered') }}</option>
        </select>
      </div>

      <div class="form-group">
        <label>Tag Scheme</label>
        <select v-model="pickupForm.tagScheme" class="form-input">
          <option value="qr">QR</option>
          <option value="iot">IoT Tag</option>
        </select>
      </div>

      <div class="form-group">
        <label>Tag Code (optional)</label>
        <input v-model="pickupForm.tagCode" placeholder="TAG-001" class="form-input" />
      </div>

      <div class="form-group form-full">
        <button class="btn btn-primary" type="submit" :disabled="loading">
          <span class="btn-spinner" v-if="loading"></span>
          {{ loading ? i18n.t('saving') : i18n.t('savePickup') }}
        </button>
      </div>
    </form>

    <div class="section-divider">
      <h3 class="section-title">{{ i18n.t('recentPickups') }}</h3>
      <span class="badge badge-gray">{{ pickups.length }} {{ i18n.t('items') }}</span>
    </div>

    <div class="list" v-if="pickups.length">
      <div v-for="pickup in pickups.slice(0, 5)" :key="pickup.id" class="list-item">
        <div class="list-item-header">
          <div class="list-item-title">
            <span class="status-indicator" :class="getStatusClass(pickup.status)"></span>
            <h3>{{ pickup.pickupId }}</h3>
            <span class="list-item-subtitle">— {{ pickup.batchId }}</span>
          </div>
          <span class="timestamp">{{ formatDate(pickup.createdAt) }}</span>
        </div>
        <div class="list-item-content">
          <div class="tags">
            <span class="tag" :class="getStatusTagClass(pickup.status)">{{ i18n.t(pickup.status) }}</span>
          </div>
          <p class="list-item-text">
            <span class="text-muted">{{ i18n.t('coopLabel') }}:</span> {{ pickup.coop }}
          </p>
          <p class="list-item-text">
            <span class="text-muted">Tag:</span> {{ pickup.tagScheme || 'qr' }} / {{ pickup.tagCode || pickup.pickupId }}
          </p>
          <img v-if="getPickupQrUrl(pickup)" :src="getPickupQrUrl(pickup)" alt="Pickup QR" class="qr-preview" />
        </div>
      </div>
    </div>

    <p v-else class="empty-state">{{ i18n.t('noPickups') }}</p>

    <transition name="slide-up">
      <div v-if="message" :class="['toast', messageType]">
        <span class="toast-icon" :class="getToastIcon(messageType)"></span>
        {{ message }}
      </div>
    </transition>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { dbService } from '../firebase/database'
import { i18n } from '../i18n'

const loading = ref(false)
const message = ref('')
const messageType = ref('success')

const pickups = ref([])
const pickupForm = ref({ pickupId: '', batchId: '', coop: '', status: 'scheduled', tagScheme: 'qr', tagCode: '' })

const loadPickups = async () => {
  const result = await dbService.getDocuments('pickups')
  if (result.success) {
    pickups.value = result.data.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  }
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

const getStatusClass = (status) => `status-${status}`
const getStatusTagClass = (status) => ({ scheduled: 'tag-warning', picked: 'tag-info', delivered: 'tag-success' }[status] || 'tag-outline')

const getPickupQrUrl = (pickup) => {
  const source = pickup.tagCode || pickup.pickupId || ''
  if (!source) return ''
  return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(source)}`
}

const addPickup = async () => {
  loading.value = true
  const result = await dbService.addDocument('pickups', pickupForm.value)
  if (result.success) {
    showMessage(i18n.t('pickupSaved'))
    pickupForm.value = { pickupId: '', batchId: '', coop: '', status: 'scheduled', tagScheme: 'qr', tagCode: '' }
    await loadPickups()
  } else {
    showMessage(result.error || i18n.t('failedSave'), 'error')
  }
  loading.value = false
}

onMounted(loadPickups)
</script>