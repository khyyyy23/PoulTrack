<template>
  <section class="card">
    <div class="card-header">
      <h2 class="card-title">
        <span class="card-icon report"></span>
        {{ i18n.t('batchReportsTitle') }}
      </h2>
      <p class="card-subtitle">
        {{ i18n.t('batchReportsDesc') }}
      </p>
    </div>

    <div class="report-analytics">
      <div class="report-analytics-card">
        <h3>Feed & Water Analytics</h3>
        <div class="mini-stats">
          <div>
            <span class="mini-label">Feed in dispenser</span>
            <strong>{{ analytics.feedRemainingKg }} kg</strong>
          </div>
          <div>
            <span class="mini-label">Feed dispensed</span>
            <strong>{{ analytics.feedDispensedKg }} kg</strong>
          </div>
          <div>
            <span class="mini-label">Water in tank</span>
            <strong>{{ analytics.waterRemainingL }} L</strong>
          </div>
          <div>
            <span class="mini-label">Water dispensed</span>
            <strong>{{ analytics.waterDispensedL }} L</strong>
          </div>
        </div>

        <div class="graph-stack">
          <div class="graph-row">
            <div class="graph-label">Feed remaining</div>
            <div class="graph-track">
              <div class="graph-fill graph-feed" :style="{ width: analytics.feedRemainingPct + '%' }"></div>
            </div>
            <div class="graph-value">{{ analytics.feedRemainingKg }} kg</div>
          </div>
          <div class="graph-row">
            <div class="graph-label">Feed dispensed</div>
            <div class="graph-track">
              <div class="graph-fill graph-feed-dispensed" :style="{ width: analytics.feedDispensedPct + '%' }"></div>
            </div>
            <div class="graph-value">{{ analytics.feedDispensedKg }} kg</div>
          </div>
          <div class="graph-row">
            <div class="graph-label">Water remaining</div>
            <div class="graph-track">
              <div class="graph-fill graph-water" :style="{ width: analytics.waterRemainingPct + '%' }"></div>
            </div>
            <div class="graph-value">{{ analytics.waterRemainingL }} L</div>
          </div>
          <div class="graph-row">
            <div class="graph-label">Water dispensed</div>
            <div class="graph-track">
              <div class="graph-fill graph-water-dispensed" :style="{ width: analytics.waterDispensedPct + '%' }"></div>
            </div>
            <div class="graph-value">{{ analytics.waterDispensedL }} L</div>
          </div>
        </div>
      </div>

      <div class="report-analytics-card">
        <h3>Analytics Report Preview</h3>
        <div class="graph-stack">
          <template v-if="reportSnapshot.length">
            <div v-for="item in reportSnapshot" :key="item.id" class="graph-row">
              <div class="graph-label">{{ item.label }}</div>
              <div class="graph-track">
                <div class="graph-fill graph-report" :style="{ width: item.percent + '%' }"></div>
              </div>
              <div class="graph-value">{{ item.value }}</div>
            </div>
          </template>
          <p v-else class="empty-state compact">No analytics data yet.</p>
        </div>
      </div>
    </div>

    <div class="section-divider">
      <div>
        <h3 class="section-title">{{ i18n.t('generateReport') }}</h3>
      </div>
      <button @click="generateAnalyticsReport" class="btn btn-export" :disabled="loading" aria-label="Generate analytics report">
        <span class="btn-icon" aria-hidden="true">📥</span>
        <span class="btn-text">{{ loading ? i18n.t('saving') : i18n.t('generateReport') }}</span>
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
import { i18n } from '../i18n'

const loading = ref(false)
const message = ref('')
const messageType = ref('success')
const automationLogs = ref([])

const loadAutomationLogs = async () => {
  const result = await dbService.getDocuments('automationLogs')
  if (result.success) {
    automationLogs.value = result.data.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  }
}

const getToastIcon = (type) => (type === 'success' ? 'icon-check' : 'icon-error')

const showMessage = (text, type = 'success') => {
  message.value = text
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 3000)
}

const analytics = computed(() => {
  const completedLogs = automationLogs.value.filter((log) => log.status === 'completed')
  const latestFeedingLog = [...completedLogs].reverse().find((log) => log.system === 'feeding')
  const latestWateringLog = [...completedLogs].reverse().find((log) => log.system === 'watering')

  const feedDispensedKg = completedLogs
    .filter((log) => log.system === 'feeding')
    .reduce((total, log) => total + Number(log.feedDispensedKg || 0), 0)

  const waterDispensedL = completedLogs
    .filter((log) => log.system === 'watering')
    .reduce((total, log) => total + Number(log.waterDispensedL || 0), 0)

  return {
    feedRemainingKg: Number(latestFeedingLog?.feedRemainingKg ?? latestFeedingLog?.feedDispenserKg ?? 0).toFixed(1),
    feedDispensedKg: Number(feedDispensedKg).toFixed(1),
    waterRemainingL: Number(latestWateringLog?.waterRemainingL ?? latestWateringLog?.waterTankL ?? 0).toFixed(1),
    waterDispensedL: Number(waterDispensedL).toFixed(1),
    feedRemainingPct: Math.min(Number(latestFeedingLog?.feederFillPercent ?? latestFeedingLog?.feedRemainingPct ?? 0), 100),
    feedDispensedPct: Math.min(Number(feedDispensedKg || 0) * 2, 100),
    waterRemainingPct: Math.min(Number(latestWateringLog?.waterLevelPercent ?? latestWateringLog?.waterRemainingPct ?? 0), 100),
    waterDispensedPct: Math.min(Number(waterDispensedL || 0) * 2, 100)
  }
})

const reportSnapshot = computed(() => [
  {
    id: 'feed-remaining',
    label: 'Feed remaining',
    value: `${analytics.value.feedRemainingKg} kg`,
    percent: analytics.value.feedRemainingPct
  },
  {
    id: 'feed-dispensed',
    label: 'Feed dispensed',
    value: `${analytics.value.feedDispensedKg} kg`,
    percent: analytics.value.feedDispensedPct
  },
  {
    id: 'water-remaining',
    label: 'Water remaining',
    value: `${analytics.value.waterRemainingL} L`,
    percent: analytics.value.waterRemainingPct
  },
  {
    id: 'water-dispensed',
    label: 'Water dispensed',
    value: `${analytics.value.waterDispensedL} L`,
    percent: analytics.value.waterDispensedPct
  }
].filter((item) => Number(item.percent) > 0 || Number.parseFloat(item.value) >= 0))

const generateAnalyticsReport = async () => {
  loading.value = true

  try {
    const summaryRows = [
      {
        Metric: 'Feed in dispenser (kg)',
        Value: analytics.value.feedRemainingKg
      },
      {
        Metric: 'Feed dispensed (kg)',
        Value: analytics.value.feedDispensedKg
      },
      {
        Metric: 'Water in tank (L)',
        Value: analytics.value.waterRemainingL
      },
      {
        Metric: 'Water dispensed (L)',
        Value: analytics.value.waterDispensedL
      }
    ]

    const detailRows = reportSnapshot.value.map((item) => ({
      Metric: item.label,
      Value: item.value,
      'Progress %': item.percent
    }))

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(summaryRows), 'Summary')
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(detailRows), 'Graphs')

    const today = new Date().toISOString().split('T')[0]
    XLSX.writeFile(workbook, `Analytics_Report_${today}.xlsx`)

    showMessage(i18n.t('analyticsReportSaved'))
  } catch (error) {
    console.error('Analytics report export error:', error)
    showMessage(i18n.t('failedSave'), 'error')
  }

  loading.value = false
}

onMounted(loadAutomationLogs)
</script>

<style scoped>
.report-analytics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 18px;
  margin-bottom: 28px;
}

.report-analytics-card {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.07), rgba(255, 255, 255, 0.96));
  border: 1px solid rgba(16, 185, 129, 0.12);
  border-radius: 18px;
  padding: 18px;
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.08);
}

.report-analytics-card h3 {
  margin: 0 0 14px;
  color: #059669;
  font-size: 1.05rem;
}

.mini-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.mini-stats > div {
  padding: 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(16, 185, 129, 0.08);
}

.mini-label {
  display: block;
  font-size: 0.8rem;
  color: #6b7280;
  margin-bottom: 6px;
}

.graph-stack {
  display: grid;
  gap: 12px;
}

.graph-row {
  display: grid;
  grid-template-columns: 130px 1fr auto;
  align-items: center;
  gap: 12px;
}

.graph-label {
  font-size: 0.82rem;
  color: #374151;
  font-weight: 600;
}

.graph-track {
  position: relative;
  height: 12px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(148, 163, 184, 0.16);
}

.graph-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
}

.graph-feed {
  background: linear-gradient(90deg, #22c55e, #16a34a);
}

.graph-feed-dispensed {
  background: linear-gradient(90deg, #84cc16, #65a30d);
}

.graph-water {
  background: linear-gradient(90deg, #06b6d4, #0284c7);
}

.graph-water-dispensed {
  background: linear-gradient(90deg, #38bdf8, #0ea5e9);
}

.graph-report {
  background: linear-gradient(90deg, #10b981, #059669);
}

.graph-value {
  font-size: 0.82rem;
  color: #111827;
  font-weight: 600;
  min-width: 72px;
  text-align: right;
}

.section-divider {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.section-title {
  margin: 0;
  font-size: 1rem;
  color: #111827;
}

.analytics-note {
  margin-top: 14px;
}

@media (max-width: 640px) {
  .graph-row {
    grid-template-columns: 1fr;
    gap: 6px;
  }

  .graph-value {
    text-align: left;
  }

  .section-divider {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

<style scoped>
.report-analytics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 18px;
  margin-bottom: 28px;
}

.report-analytics-card {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.07), rgba(255, 255, 255, 0.96));
  border: 1px solid rgba(16, 185, 129, 0.12);
  border-radius: 18px;
  padding: 18px;
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.08);
}

.report-analytics-card h3 {
  margin: 0 0 14px;
  color: #059669;
  font-size: 1.05rem;
}

.mini-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.mini-stats > div {
  padding: 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(16, 185, 129, 0.08);
}

.mini-label {
  display: block;
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: #0f766e;
  margin-bottom: 4px;
  font-weight: 700;
}

.mini-stats strong {
  font-size: 1.2rem;
  color: #059669;
}

.graph-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.graph-row {
  display: grid;
  grid-template-columns: 110px 1fr 72px;
  gap: 10px;
  align-items: center;
}

.graph-label,
.graph-value {
  font-size: 0.86rem;
  color: #0f172a;
  font-weight: 600;
}

.graph-track {
  width: 100%;
  height: 12px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  overflow: hidden;
}

.graph-fill {
  height: 100%;
  border-radius: inherit;
}

.graph-feed {
  background: linear-gradient(90deg, #10b981, #34d399);
}

.graph-feed-dispensed {
  background: linear-gradient(90deg, #f59e0b, #fbbf24);
}

.graph-water {
  background: linear-gradient(90deg, #3b82f6, #60a5fa);
}

.graph-water-dispensed {
  background: linear-gradient(90deg, #06b6d4, #22d3ee);
}

.graph-report {
  background: linear-gradient(90deg, #ec4899, #f472b6);
}

.compact {
  margin: 0;
}

@media (max-width: 720px) {
  .mini-stats {
    grid-template-columns: 1fr;
  }

  .graph-row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>