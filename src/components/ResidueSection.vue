<template>
  <section class="card">
    <div class="card-header">
      <h2 class="card-title">
        <span class="card-icon waste"></span>
        {{ i18n.t('residueTitle') }}
      </h2>
      <p class="card-subtitle">
        {{ i18n.t('residueDesc') }}
      </p>
    </div>

    <div class="help-text">
      Waste collection is automated when the logged waste reaches {{ AUTOMATED_COLLECTION_THRESHOLD_KG }}kg or more. The system assigns it to {{ WASTE_CONTAINER_NAME }}.
    </div>

    <form class="form-grid" @submit.prevent="addWasteLog">
      <div class="form-group">
        <label>{{ i18n.t('batchId') }}</label>
        <input v-model="wasteForm.batchId" :placeholder="i18n.t('batchId')" required class="form-input" :disabled="editingWaste !== null" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('poultryHouse') }}</label>
        <input v-model="wasteForm.house" :placeholder="i18n.t('poultryHouse')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('wasteType') }}</label>
        <input v-model="wasteForm.type" :placeholder="i18n.t('wasteType')" required class="form-input" />
      </div>

      <div class="form-group">
        <label>{{ i18n.t('weightKg') }}</label>
        <input v-model.number="wasteForm.weightKg" type="number" :placeholder="i18n.t('weightKg')" required class="form-input" />
      </div>

      <div class="form-group form-full" v-if="autoCollectionPreview">
        <p class="help-text">
          Automatic collection will be triggered and the waste will be routed to {{ WASTE_CONTAINER_NAME }}.
        </p>
      </div>

      <div class="form-group form-full">
        <label>Photo Upload</label>
        <input
          ref="photoInput"
          type="file"
          @change="handlePhotoUpload"
          accept="image/*"
          class="form-input file-input"
        />
        <div v-if="photoPreview" class="photo-preview">
          <img :src="photoPreview" alt="Preview" />
          <button type="button" @click="clearPhoto" class="btn-remove-photo">×</button>
        </div>
      </div>

      <div class="form-group form-full">
        <div style="display: flex; gap: 12px;">
          <button class="btn btn-primary" type="submit" :disabled="loading" style="flex: 1;">
            <span class="btn-spinner" v-if="loading"></span>
            {{ loading ? i18n.t('saving') : (editingWaste ? 'Update Log' : i18n.t('logWaste')) }}
          </button>
          <button v-if="editingWaste" type="button" @click="cancelEdit" class="btn btn-secondary" :disabled="loading">
            Cancel
          </button>
        </div>
      </div>
    </form>

    <div class="section-divider">
      <h3 class="section-title">{{ i18n.t('wasteLogs') }}</h3>
      <span class="badge badge-gray">{{ wasteLogs.length }} {{ i18n.t('items') }}</span>
    </div>

    <div class="list" v-if="wasteLogs.length">
      <div v-for="log in wasteLogs.slice(0, 10)" :key="log.id" class="list-item">
        <div class="list-item-header">
          <div class="list-item-title">
            <span class="status-indicator status-waste"></span>
            <h3>{{ log.batchId }}</h3>
            <span class="list-item-subtitle">— {{ log.house }}</span>
          </div>
          <span class="timestamp">{{ formatDate(log.createdAt) }}</span>
        </div>
        <div class="list-item-content">
          <div class="metrics">
            <div class="metric">
              <span class="metric-label">{{ i18n.t('typeLabel') }}</span>
              <span class="metric-value">{{ log.type }}</span>
            </div>
            <div class="metric">
              <span class="metric-label">{{ i18n.t('weightLabel') }}</span>
              <span class="metric-value">{{ log.weightKg }}kg</span>
            </div>
            <div class="metric">
              <span class="metric-label">Collection</span>
              <span class="metric-value">{{ log.collectionMode || 'manual' }}</span>
            </div>
            <div class="metric">
              <span class="metric-label">Container</span>
              <span class="metric-value">{{ log.containerId || 'N/A' }}</span>
            </div>
          </div>
          <div v-if="log.photoUrl" class="waste-photo">
            <img :src="log.photoUrl" alt="Waste photo" @click="openPhotoModal(log.photoUrl)" />
          </div>
          <div class="list-item-actions">
            <button @click="editWasteLog(log)" class="btn-action btn-edit" :disabled="loading" aria-label="Edit">
              <span class="btn-icon" aria-hidden="true">✏️</span>
              <span class="btn-text">Edit</span>
            </button>
            <button @click="deleteWasteLog(log.id, log.photoPath)" class="btn-action btn-delete" :disabled="loading" aria-label="Delete">
              <span class="btn-icon" aria-hidden="true">🗑️</span>
              <span class="btn-text">Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <p v-else class="empty-state">{{ i18n.t('noWasteLogs') }}</p>

    <div class="section-divider" v-if="wasteLogs.length > 0">
      <div>
        <h3 class="section-title">Generate Report</h3>
      </div>
      <button @click="generateWasteReport" class="btn btn-export" :disabled="loading" aria-label="Generate waste report">
        <span class="btn-icon" aria-hidden="true">📥</span>
        <span class="btn-text">{{ loading ? i18n.t('saving') : 'Export Report' }}</span>
      </button>
    </div>

    <transition name="slide-up">
      <div v-if="message" :class="['toast', messageType]">
        <span class="toast-icon" :class="getToastIcon(messageType)"></span>
        {{ message }}
      </div>
    </transition>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import * as XLSX from 'xlsx'
import { dbService } from '../firebase/database'
import { storageService } from '../firebase/storage'
import { i18n } from '../i18n'

const loading = ref(false)
const message = ref('')
const messageType = ref('success')

const wasteLogs = ref([])
const wasteForm = ref({ batchId: '', house: '', type: '', weightKg: 0, photoUrl: '', photoPath: '' })
const photoFile = ref(null)
const photoPreview = ref('')
const photoInput = ref(null)
const editingWaste = ref(null)

const AUTOMATED_COLLECTION_THRESHOLD_KG = 10
const WASTE_CONTAINER_NAME = 'Waste Container A'

const autoCollectionPreview = computed(() => Number(wasteForm.value.weightKg || 0) >= AUTOMATED_COLLECTION_THRESHOLD_KG)

const loadWasteLogs = async () => {
  const result = await dbService.getDocuments('wasteLogs')
  if (result.success) {
    wasteLogs.value = result.data.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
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

const compressImage = (file, maxSize = 600, quality = 0.6) => {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let width = img.width
        let height = img.height

        if (width > height && width > maxSize) {
          height = (height * maxSize) / width
          width = maxSize
        } else if (height > maxSize) {
          width = (width * maxSize) / height
          height = maxSize
        }

        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)

        canvas.toBlob((blob) => {
          resolve(new File([blob], file.name, { type: 'image/jpeg' }))
        }, 'image/jpeg', quality)
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })
}

const handlePhotoUpload = async (event) => {
  const file = event.target.files?.[0]
  if (!file) return

  if (file.size > 10 * 1024 * 1024) {
    showMessage('File too large (max 10MB)', 'error')
    event.target.value = ''
    return
  }

  let finalFile = file
  if (file.size > 200 * 1024) {
    showMessage('Compressing...', 'success')
    finalFile = await compressImage(file)
  }

  photoFile.value = finalFile

  const reader = new FileReader()
  reader.onload = (e) => {
    photoPreview.value = e.target.result
    showMessage(`Photo ready! (${Math.round(finalFile.size / 1024)}KB)`, 'success')
  }
  reader.readAsDataURL(finalFile)
}

const clearPhoto = () => {
  photoFile.value = null
  photoPreview.value = ''
  wasteForm.value.photoUrl = ''
  wasteForm.value.photoPath = ''
  if (photoInput.value) {
    photoInput.value.value = ''
  }
}

const addWasteLog = async () => {
  loading.value = true
  try {
    let photoUrl = wasteForm.value.photoUrl
    let photoPath = wasteForm.value.photoPath

    if (photoFile.value) {
      const uploadResult = await storageService.uploadWastePhoto(photoFile.value)
      if (!uploadResult.success) {
        showMessage('Upload failed: ' + uploadResult.error, 'error')
        loading.value = false
        return
      }
      photoUrl = uploadResult.url
      photoPath = uploadResult.path
    }

    const payload = {
      batchId: wasteForm.value.batchId,
      house: wasteForm.value.house,
      type: wasteForm.value.type,
      weightKg: Number(wasteForm.value.weightKg || 0),
      photoUrl,
      photoPath,
      collectionMode: Number(wasteForm.value.weightKg || 0) >= AUTOMATED_COLLECTION_THRESHOLD_KG ? 'automated' : 'manual',
      collectionStatus: Number(wasteForm.value.weightKg || 0) >= AUTOMATED_COLLECTION_THRESHOLD_KG ? 'queued' : 'manual',
      containerId: Number(wasteForm.value.weightKg || 0) >= AUTOMATED_COLLECTION_THRESHOLD_KG ? WASTE_CONTAINER_NAME : '',
      collectionTriggeredAt: Number(wasteForm.value.weightKg || 0) >= AUTOMATED_COLLECTION_THRESHOLD_KG ? new Date().toISOString() : ''
    }

    let result
    if (editingWaste.value) {
      result = await dbService.updateDocument('wasteLogs', editingWaste.value, payload)
      if (result.success) {
        showMessage('Updated!')
      }
    } else {
      result = await dbService.addDocument('wasteLogs', payload)
      if (result.success) {
        showMessage('Saved!')
      }
    }

    if (result?.success) {
      wasteForm.value = { batchId: '', house: '', type: '', weightKg: 0, photoUrl: '', photoPath: '' }
      editingWaste.value = null
      clearPhoto()
      await loadWasteLogs()
    } else if (result) {
      showMessage(result.error || 'Save failed', 'error')
    }
  } catch (error) {
    showMessage('Error: ' + error.message, 'error')
  }

  loading.value = false
}

const editWasteLog = (log) => {
  editingWaste.value = log.id
  wasteForm.value = {
    batchId: log.batchId,
    house: log.house,
    type: log.type,
    weightKg: log.weightKg,
    photoUrl: log.photoUrl || '',
    photoPath: log.photoPath || ''
  }
  photoPreview.value = log.photoUrl || ''
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const cancelEdit = () => {
  editingWaste.value = null
  wasteForm.value = { batchId: '', house: '', type: '', weightKg: 0, photoUrl: '', photoPath: '' }
  clearPhoto()
}

const deleteWasteLog = async (logId, photoPath) => {
  if (!confirm('Delete this waste log?')) return

  loading.value = true
  if (photoPath) await storageService.deleteFile(photoPath)

  const result = await dbService.deleteDocument('wasteLogs', logId)
  if (result.success) {
    showMessage('Deleted!')
    await loadWasteLogs()
  } else {
    showMessage(result.error || 'Delete failed', 'error')
  }

  loading.value = false
}

const openPhotoModal = (url) => {
  window.open(url, '_blank')
}

const generateWasteReport = async () => {
  loading.value = true

  try {
    const summaryData = [
      { Metric: 'Total Waste Logs', Value: wasteLogs.value.length },
      { Metric: 'Total Weight (kg)', Value: wasteLogs.value.reduce((sum, log) => sum + Number(log.weightKg || 0), 0).toFixed(1) },
      { Metric: 'Automated Collections', Value: wasteLogs.value.filter((log) => log.collectionMode === 'automated').length },
      { Metric: 'Manual Collections', Value: wasteLogs.value.filter((log) => log.collectionMode === 'manual').length }
    ]

    const detailData = wasteLogs.value.map((log) => ({
      'Batch ID': log.batchId,
      'Poultry House': log.house,
      'Waste Type': log.type,
      'Weight (kg)': log.weightKg,
      'Collection Mode': log.collectionMode || 'manual',
      'Container': log.containerId || 'N/A',
      'Date': formatDate(log.createdAt)
    }))

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(summaryData), 'Summary')
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(detailData), 'Details')

    const today = new Date().toISOString().split('T')[0]
    XLSX.writeFile(workbook, `Waste_Report_${today}.xlsx`)

    showMessage('✓ Waste report generated successfully!')
  } catch (error) {
    console.error('Waste report export error:', error)
    showMessage('Failed to generate report', 'error')
  }

  loading.value = false
}

onMounted(loadWasteLogs)
</script>