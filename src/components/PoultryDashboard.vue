<template>
  <div class="dashboard" :class="{ 'sidebar-open': tabsOpen }">
    <div class="mobile-workspace-bar">
      <button ref="mobileMenuButton" type="button" class="mobile-workspace-menu" :aria-label="i18n.tr('Open workspace navigation')" aria-controls="workspace-navigation" :aria-expanded="tabsOpen" @click="tabsOpen = true"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>{{ i18n.tr("Workspace") }}</span></button>
      <span class="mobile-current-page">{{ i18n.tr(navigationLabels[tab]) }}</span>
    </div>
    <header class="workspace-heading">
      <div class="workspace-heading-copy">
        <span class="hero-kicker">{{ i18n.tr("POULTRACK WORKSPACE") }}</span>
        <h1>{{ i18n.tr(workspaceTitle) }}</h1>
        <p>{{ i18n.tr(workspaceDescription) }}</p>
      </div>
      <div class="workspace-heading-actions">
        <span class="workspace-status"><span :class="{ online: sensorsRecent || (hasRealTelemetry && deviceOnline) }"></span>{{ i18n.tr(sensorState.reading ? (sensorsRecent ? 'Recent sensor readings' : 'Sensor readings not current') : hasRealTelemetry ? (deviceOnline ? 'System online' : 'Device offline') : 'Awaiting device') }}</span>
        <button v-if="tab === 'tabDashboard' && !emulatorDemo" type="button" class="workspace-camera-button" @click="selectWorkspaceTab('tabLiveMonitoring')">{{ i18n.tr("View Live Camera") }} <span aria-hidden="true">&rarr;</span></button>
      </div>
    </header>
    <SensorMonitoring v-if="tab === 'tabDashboard'" :state="sensorState" :freshness="sensorFreshness" @retry="connectSensors" />
    <FarmOverview v-if="tab === 'tabDashboard'" :reading="houseReading" :sensor-availability="sensorAvailability" :schedules="schedules" @navigate="tab = $event" />
    <AnalyticsReports v-if="tab === 'tabReports'" :archive="activityHistory" :sources="{ iotReadings: telemetryHistory, automationLogs, automation: modeSnapshots, schedules, wasteLogs, compostReadings, pickups, batchReports }" :error="activityHistoryError" />
    <section v-if="tab === 'tabLiveMonitoring'" class="monitoring-panel camera-monitor live-camera-panel">
      <div class="live-view-heading">
        <div class="live-view-title"><span class="live-view-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 10 6-3v10l-6-3z"/></svg></span><div><h2>{{ i18n.tr("Poultry House Live View") }}</h2><p>{{ i18n.tr("Keep an eye on your birds and feeder.") }}</p></div></div>
        <span class="live-view-status" :class="{ active: cameraActive }" role="status"><span></span>{{ i18n.tr(cameraStarting ? 'Connecting' : cameraActive ? 'Camera live' : 'Camera stopped') }}</span>
      </div>
      <div ref="cameraViewport" class="camera-viewport live-view-viewport" :class="{ expanded: cameraExpanded }">
        <img ref="cameraImage" v-if="cameraStreamUrl" :src="cameraStreamUrl" alt="ESP32-CAM live stream" @load="cameraConnected" @error="cameraConnectionFailed" /><button v-if="cameraExpanded" class="live-view-button" @click="cameraExpanded = false">Exit fullscreen</button>
        <div class="live-view-overlay"><span>{{ i18n.tr(latestTelemetry?.house || 'Main Poultry House') }}</span><span v-if="cameraActive" class="live-view-live"><span></span>{{ i18n.tr("LIVE") }}</span></div>
        <div v-if="!cameraActive" class="camera-empty live-view-empty">
          <span class="live-view-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 10 6-3v10l-6-3z"/></svg></span>
          <strong>{{ i18n.tr(cameraStarting ? 'Connecting to your camera' : 'Your live view is ready') }}</strong>
          <p>{{ i18n.tr(cameraStarting ? 'Connecting to ESP32-CAM on your local network.' : 'Start your camera to view your poultry house and feeder.') }}</p>
          <button v-if="!cameraStarting" type="button" class="live-view-start" @click="startCamera">{{ i18n.tr("Start Camera") }} <span aria-hidden="true">&rarr;</span></button>
        </div>
      </div>
      <div class="live-view-toolbar">
        <div class="live-view-source"><span class="live-view-source-dot" :class="{ active: cameraActive }"></span><div><strong>{{ i18n.tr("ESP32-CAM") }}</strong><span>{{ cameraHost }}</span></div></div>
        <div class="live-view-actions">
          <button v-if="cameraActive" type="button" class="live-view-button stop" @click="stopCamera"><span aria-hidden="true">&#9632;</span> {{ i18n.tr("Stop Camera") }}</button>
          <button v-else type="button" class="live-view-button primary" :disabled="cameraStarting" @click="startCamera">{{ i18n.tr(cameraStarting ? 'Connecting...' : 'Start Camera') }}</button>
          <button type="button" class="live-view-button" :disabled="!cameraActive || cameraCapturing || flashlightBusy" :aria-busy="cameraCapturing" @click="takeCameraSnapshot"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m8 6 2-3h4l2 3h4v14H4V6z"/><circle cx="12" cy="12" r="3"/></svg>{{ i18n.tr(cameraCapturing ? "Capturing..." : "Capture / Snapshot") }}</button>
          <button type="button" class="live-view-button" :disabled="!cameraActive || flashlightBusy || cameraCapturing" :aria-pressed="flashlightOn" @click="toggleFlashlight">{{ flashlightBusy ? "Updating light..." : flashlightOn ? "Flashlight off" : "Flashlight on" }}</button>
          <button type="button" class="live-view-button" :disabled="!cameraActive" @click="toggleCameraFullscreen"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/></svg>{{ i18n.tr("Fullscreen") }}</button>
        </div>
      </div>
      <p v-if="cameraError" class="camera-error live-view-error" role="alert">{{ i18n.tr(cameraError) }}</p>
      <p class="live-view-footnote">{{ i18n.tr("Snapshots download to your device. The camera stops when you leave Live Monitoring.") }}</p>

    </section>

    <!-- Tab Navigation -->
    <aside class="tabs-rail" :aria-label="i18n.tr('Dashboard navigation')">
      <button
        class="tabs-burger"
        type="button"
        :aria-label="i18n.tr(tabsOpen ? 'Hide dashboard navigation' : 'Show dashboard navigation')"
        :aria-expanded="tabsOpen"
        @click="tabsOpen = !tabsOpen"
      >
        <span></span><span></span><span></span>
      </button>
    </aside>

    <div v-if="tabsOpen" class="tabs-backdrop" @click="tabsOpen = false"></div>
    <section id="workspace-navigation" ref="navigationDrawer" @transitionend.self="focusWorkspaceNavigation" class="tabs-drawer" :class="{ 'is-open': tabsOpen }" :role="mobileNavigation ? 'dialog' : 'navigation'" :aria-modal="mobileNavigation && tabsOpen ? true : undefined" :aria-hidden="!tabsOpen" :inert="tabsOpen ? undefined : ''" :aria-label="i18n.tr('Workspace navigation')">
      <div class="tabs-drawer-header">
        <div>
          <span class="drawer-kicker">{{ i18n.tr("Workspace") }}</span>
          <strong>{{ i18n.tr("Navigation") }}</strong>
        </div>
        <button class="tabs-drawer-close" type="button" :aria-label="i18n.tr('Close dashboard navigation')" @click="tabsOpen = false"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="tabs-drawer-body">
        <button
          v-for="tabItem in tabs"
          :key="tabItem"
          class="tabs-mobile-item"
          :class="{ active: tab === tabItem }"
          :aria-current="tab === tabItem ? 'page' : undefined"
          @click="selectWorkspaceTab(tabItem)"
        >
          <span class="tab-icon" :class="getTabIcon(tabItem)"></span>
          <span class="tab-label">{{ i18n.tr(navigationLabels[tabItem]) }}</span>
        </button>
      </div>
    </section>

    <!-- Main Content -->
    <div class="main-content">
      <!-- Single-house farm control -->
      <section v-if="tab === 'tabAutomation'" class="farm-control-workspace">
        <FarmControlCenter :reading="houseReading" :sensor-state="sensorState" :sensor-freshness="sensorFreshness" @retry-sensors="connectSensors" :online="hasRealTelemetry && deviceOnline" :logs="automationLogs" :busy="loading" @command="handleFarmCommand" @servo-status="recordServoStatus" />
      </section>

      <!-- Waste logging workspace -->
      <section v-if="tab === 'tabResidue'" class="operations-workspace waste-workspace">
        <div class="operations-summary">
          <article class="operations-stat"><span class="operations-symbol forest">&#9851;</span><div><strong>{{ i18n.tr(wasteSummary.total.toFixed(1)) }}<small> {{ i18n.tr("kg") }}</small></strong><span>{{ i18n.tr("Waste collected") }}</span></div></article>
          <article class="operations-stat"><span class="operations-symbol leaf">&#9636;</span><div><strong>{{ i18n.tr(wasteLogs.length) }}</strong><span>{{ i18n.tr("Saved reports") }}</span></div></article>
          <article class="operations-stat"><span class="operations-symbol earth">&#9635;</span><div><strong>{{ i18n.tr(wasteSummary.fertilizer.toFixed(1)) }}<small> {{ i18n.tr("kg") }}</small></strong><span>{{ i18n.tr("Fertilizer produced") }}</span></div></article>
        </div>
        <div class="operations-columns">
          <section class="operations-panel operations-history">
        <div class="waste-report-header">
          <div class="waste-report-heading"><h2>{{ i18n.tr("Fertilizer Reports") }} <span>{{ i18n.tr(filteredWasteLogs.length) }}</span></h2><p>{{ i18n.tr("Track your batches and the fertilizer they produce.") }}</p></div>
          <div class="waste-report-toolbar">
            <button type="button" class="btn btn-primary" :disabled="loading" @click="cancelEdit(); editingWaste = 'new'"><span aria-hidden="true">+</span> {{ i18n.tr("New Report") }}</button>
            <div class="waste-export-actions" :aria-label="i18n.tr('Download reports')">
              <button type="button" class="btn btn-secondary" :disabled="!filteredWasteLogs.length || loading" @click="downloadWasteReport('csv')"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>{{ i18n.tr("CSV") }}</button>
              <button type="button" class="btn btn-secondary" :disabled="!wasteLogs.length || loading" @click="downloadWasteReport('pdf')"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>{{ i18n.tr("PDF") }}</button>
            </div>
          </div>
        </div>
        <div class="fertilizer-history-filters">
          <label>{{ i18n.tr("Period") }}<select v-model="historyPeriod"><option value="all">{{ i18n.tr("All time") }}</option><option value="today">{{ i18n.tr("Today") }}</option><option value="yesterday">{{ i18n.tr("Yesterday") }}</option><option value="week">{{ i18n.tr("Last 7 days") }}</option><option value="month">{{ i18n.tr("Last 30 days") }}</option><option value="custom">{{ i18n.tr("Custom range") }}</option></select></label>
          <template v-if="historyPeriod === 'custom'"><label>{{ i18n.tr("From") }}<input v-model="historyStart" type="date" :max="historyEnd || undefined" /></label><label>{{ i18n.tr("To") }}<input v-model="historyEnd" type="date" :min="historyStart || undefined" /></label></template>
          <label class="history-search">{{ i18n.tr("Search batch") }}<input v-model="historySearch" type="search" :placeholder="i18n.tr('Find a batch...')" /></label>
        </div>
        <p v-if="historyInvalid" class="history-filter-error" role="alert">{{ i18n.tr("The end date must be on or after the start date.") }}</p>
        <div class="history-range-summary" role="status"><span>{{ i18n.tr(filteredWasteLogs.length) }} {{ i18n.tr(filteredWasteLogs.length === 1 ? 'record' : 'records') }} {{ i18n.tr("· Dates in Asia/Singapore") }}</span><strong>{{ i18n.tr(historyOutput.toFixed(2)) }} {{ i18n.tr("kg fertilizer") }}</strong></div>
        <form v-if="editingWaste === 'new'" class="fertilizer-inline-form new-waste-report" @submit.prevent="addWasteLog">
          <div class="fertilizer-inline-fields">
            <label>{{ i18n.tr("Batch") }}<input v-model.trim="wasteForm.batchId" required maxlength="100" class="form-input" :placeholder="i18n.tr('Enter batch')" /></label>
            <label>{{ i18n.tr("Fertilizer output (kg)") }}<input v-model.number="wasteForm.fertilizerProducedKg" type="number" min="0" step="0.01" required class="form-input" :placeholder="i18n.tr('Enter measured output')" /></label>
            <button type="submit" class="btn btn-primary" :disabled="loading">{{ i18n.tr(loading ? 'Saving...' : 'Save Report') }}</button>
            <button type="button" class="btn btn-secondary" :disabled="loading" @click="cancelEdit">{{ i18n.tr("Cancel") }}</button>
          </div>
        </form>
        <div class="list" v-if="filteredWasteLogs.length">
          <div v-for="log in paginatedWasteLogs" :key="log.id" class="list-item">
            <div class="list-item-header">
              <div class="list-item-title">
                <span class="report-record-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6zM14 3v5h5M9 12h6m-6 4h6"/></svg></span>
                <div class="report-batch-heading"><span>{{ i18n.tr(log.batchId ? 'Batch' : 'Collection') }}</span><h3>{{ i18n.tr(log.batchId || 'Awaiting batch assignment') }}</h3></div>
              </div>
              <span class="timestamp">{{ i18n.tr(formatDate(log.createdAt)) }}</span>
            </div>
            <div class="list-item-content">
              <div class="metrics">
                <div v-if="log.weightKg !== undefined && log.weightKg !== null" class="metric">
                  <span class="metric-label">{{ i18n.t('weightLabel') }}</span>
                  <span class="metric-value">{{ i18n.tr(log.weightKg === undefined ? 'Not recorded' : log.weightKg + ' kg') }}</span>
                </div>
                <div class="metric"><span class="metric-label">{{ i18n.tr("Fertilizer output") }}</span><span class="metric-value">{{ i18n.tr(log.fertilizerProducedKg === undefined || log.fertilizerProducedKg === null ? 'Not recorded' : log.fertilizerProducedKg + ' kg') }}</span></div>
              </div>
              <div v-if="log.photoUrl" class="waste-photo">
                <img :src="log.photoUrl" :alt="i18n.tr('Waste photo')" @click="openPhotoModal(log.photoUrl)" />
              </div>
              <form v-if="editingWaste === log.id" class="fertilizer-inline-form" @submit.prevent="addWasteLog">
                <label :for="'batch-' + log.id">{{ i18n.tr("Batch") }}</label>
                <input :id="'batch-' + log.id" v-model.trim="wasteForm.batchId" required maxlength="100" class="form-input" :placeholder="i18n.tr('Enter batch')" />
                <label :for="'fertilizer-' + log.id">{{ i18n.tr("Fertilizer output (kg)") }}</label>
                <div class="fertilizer-inline-fields">
                  <input :id="'fertilizer-' + log.id" v-model.number="wasteForm.fertilizerProducedKg" type="number" min="0" step="0.01" required class="form-input" :placeholder="i18n.tr('Enter measured output')" />
                  <button type="submit" class="btn btn-primary" :disabled="loading">{{ i18n.tr(loading ? 'Saving...' : 'Save Output') }}</button>
                  <button type="button" class="btn btn-secondary" :disabled="loading" @click="cancelEdit">{{ i18n.tr("Cancel") }}</button>
                </div>
              </form>
              <div v-if="editingWaste !== log.id" class="list-item-actions">
                <button @click="editWasteLog(log)" class="btn-action btn-edit" :disabled="loading">{{ i18n.tr("Edit") }}</button>
                <button @click="deleteWasteLog(log.id)" class="btn-action btn-delete" :disabled="loading">{{ i18n.tr("Delete") }}</button>
              </div>
            </div>
          </div>
        </div>
        <p v-else class="empty-state">{{ i18n.tr(wasteLogs.length ? 'No records match this period or batch. Try another filter.' : 'No fertilizer reports yet.') }}</p>
        <nav v-if="filteredWasteLogs.length" class="history-pagination" :aria-label="i18n.tr('Fertilizer report pages')">
          <span>{{ i18n.tr("Showing") }} {{ i18n.tr((historyPage - 1) * historyPageSize + 1) }}&ndash;{{ i18n.tr(Math.min(historyPage * historyPageSize, filteredWasteLogs.length)) }} {{ i18n.tr("of") }} {{ i18n.tr(filteredWasteLogs.length) }}</span>
          <div><button type="button" :disabled="historyPage <= 1" @click="historyPage--">{{ i18n.tr("Previous") }}</button><span>{{ i18n.tr(historyPage) }} / {{ i18n.tr(historyPages) }}</span><button type="button" :disabled="historyPage >= historyPages" @click="historyPage++">{{ i18n.tr("Next") }}</button></div>
        </nav>

          </section>
        </div>
      </section>

      <!-- Compost monitoring workspace -->
      <section v-if="tab === 'tabCompost'" class="operations-workspace compost-workspace">
        <div class="compost-overview-grid">
          <div class="compost-overview-card">
            <span class="metric-label">{{ i18n.tr("Collection status") }}</span>
            <strong>{{ i18n.tr(automatedWasteStats.status) }}</strong>
            <span>{{ i18n.tr(automatedWasteStats.device) }}</span>
          </div>
          <div class="compost-overview-card">
            <span class="metric-label">{{ i18n.tr("Last collection") }}</span>
            <strong>{{ i18n.tr(automatedWasteStats.lastCollection) }}</strong>
            <span>{{ i18n.tr("Automatic device update") }}</span>
          </div>
        </div>


        <AdditionalMotorControls waste-collection-only />

        <div class="operations-columns compost-columns">
          <aside class="operations-panel compost-status-panel">
            <div class="operations-heading"><h2>{{ i18n.tr("Collection Overview") }}</h2><p>{{ i18n.tr("Automatic updates from your composting device.") }}</p></div>
        <div class="automated-waste-panel">
          <div class="automated-waste-icon">♻</div>
          <div>
            <span class="automated-waste-status"> {{ i18n.tr("Automatic waste management") }}</span>
            <h3>{{ i18n.tr("Automatic collection monitoring") }}</h3>
            <p> {{ i18n.tr("Enable scheduled collection and add a Waste Collection activity in Scheduling. Once or Daily schedules use Asia/Singapore time. Status updates appear when your device responds.") }} </p>
          </div>
        </div>


            <div class="collection-controls">
              <div><strong>{{ i18n.tr("Scheduled Collection") }}</strong><p>{{ i18n.tr(collectionSettings.enabled ? 'Automatic collection enabled' : 'Automatic collection disabled') }}</p></div>
              <button type="button" role="switch" :aria-label="i18n.tr('Scheduled waste collection')" :aria-checked="collectionSettings.enabled === true" :disabled="collectionBusy" class="collection-switch" :class="{ enabled: collectionSettings.enabled }" @click="toggleWasteCollection"><span></span></button>
            </div>
            <button type="button" class="collection-schedule-link" @click="scheduleForm.type = 'wasteCollection'; selectWorkspaceTab('tabScheduling')">{{ i18n.tr("Schedule waste collection →") }}</button>
            <div v-if="collectionRuns.length" class="collection-history"><h3>{{ i18n.tr("Recent Collections") }}</h3><div v-for="run in collectionRuns.slice(0, 5)" :key="run.id"><span>{{ i18n.tr(formatDate(run.createdAt)) }}</span><strong>{{ i18n.tr(run.status) }}</strong></div></div>
          </aside>
          <section class="operations-panel operations-history">
        <div class="section-divider">
          <h3 class="section-title">{{ i18n.t('recentReadings') }}</h3>
          <span class="badge badge-gray">{{ i18n.tr(compostReadings.length) }} {{ i18n.t('items') }}</span>
        </div>

        <!-- Alert Banner -->
        <div v-if="getCompostAlerts().length > 0" class="alert-banner">
          <div class="alert-header">
            <span class="alert-icon">⚠️</span>
            <div class="alert-title-section">
              <h3 class="alert-title">{{ i18n.tr(getCompostAlerts().length) }} {{ i18n.tr("Issue") }}{{ i18n.tr(getCompostAlerts().length > 1 ? 's' : '') }} {{ i18n.tr("Detected") }}</h3>
              <p class="alert-subtitle">{{ i18n.tr("Action required to maintain optimal compost conditions") }}</p>
            </div>
          </div>
          <div class="alert-items">
            <div v-for="(alert, idx) in getCompostAlerts()" :key="idx" class="alert-item">
              <span class="alert-dot"></span>
              <p class="alert-message">{{ i18n.tr(alert.message) }}</p>
            </div>
          </div>
        </div>

        <div class="list" v-if="compostReadings.length">
          <div v-for="reading in compostReadings.slice(0, 10)" :key="reading.id" class="list-item">
            <div class="list-item-header">
              <div class="list-item-title">
                <span class="status-indicator" :class="reading.status === 'completed' ? getCompostStatusClass(reading) : 'status-pending'"></span>
                <h3>{{ i18n.tr(reading.site) }}</h3>
                <span class="list-item-subtitle">— 🔬 {{ i18n.tr(reading.sensorId) }}</span>
              </div>
              <span class="timestamp">{{ i18n.tr(formatDate(reading.createdAt)) }}</span>
            </div>
            <div class="list-item-content">
              <div class="tags">
                <span class="tag" :class="reading.status === 'completed' ? 'tag-success' : 'tag-pending'">
                  {{ i18n.tr(reading.status === 'completed' ? '✓ Reading Complete' : '⏳ Requesting Data') }}
                </span>
              </div>
              
              <!-- IoT Sensor Readings (shown when completed) -->
              <div v-if="reading.status === 'completed'" class="metrics">
                <div class="metric">
                  <span class="metric-label">{{ i18n.t('tempC') }}</span>
                  <span class="metric-value">{{ i18n.tr(reading.tempC) }}°C</span>
                </div>
                <div class="metric">
                  <span class="metric-label">{{ i18n.t('moisture') }}</span>
                  <span class="metric-value">{{ i18n.tr(reading.moisture) }}%</span>
                </div>
                <div class="metric">
                  <span class="metric-label">{{ i18n.t('ph') }}</span>
                  <span class="metric-value">{{ i18n.tr(reading.ph) }}</span>
                </div>
              </div>
              
              <div v-if="reading.status === 'completed'" class="tag" :class="getGuidanceTagClass(reading)">
                {{ i18n.t('guidance') }}: {{ i18n.tr(compostGuidance(reading)) }}
              </div>
              
              <!-- Waiting message for pending readings -->
              <p v-if="reading.status === 'pending'" class="list-item-text text-muted"> {{ i18n.tr("⏳ Waiting for IoT sensor to transmit readings...") }} </p>
            </div>
          </div>
        </div>
        <p v-else class="empty-state">{{ i18n.t('noReadings') }}</p>

          </section>
        </div>
      </section>

      <SchedulingDashboard v-if="tab === 'tabScheduling'" v-model:form="scheduleForm" :schedules="schedules" :busy="loading" @save="addSchedule" />

      <!-- Toast Message -->
      <transition name="slide-up">
        <div v-if="message" :class="['toast', messageType]">
          <span class="toast-icon" :class="getToastIcon(messageType)"></span>
          {{ i18n.tr(message) }}
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { dbService } from '../firebase/database'
import { auth, emulatorDemo } from '../firebase/config'
import { i18n } from '../i18n'
import * as XLSX from 'xlsx'
import FarmOverview from './FarmOverview.vue'
import AdditionalMotorControls from './AdditionalMotorControls.vue'
import { setCameraFlashlight } from '../utils/cameraFlashlight.js'
import FarmControlCenter from './FarmControlCenter.vue'
import SensorMonitoring from './SensorMonitoring.vue'
import { useSensorMonitoring } from '../composables/useSensorMonitoring'
import SchedulingDashboard from './SchedulingDashboard.vue'
import AnalyticsReports from './AnalyticsReports.vue'
import { wasteReportCsv, wasteReportPdf } from '../utils/wasteReports'
import { filterFertilizerHistory } from '../utils/fertilizerHistory'

const tabs = ['tabDashboard', 'tabLiveMonitoring', 'tabAutomation', 'tabResidue', 'tabCompost', 'tabReports', 'tabScheduling']
  .filter(name => !emulatorDemo || name !== 'tabLiveMonitoring')
const tab = ref(tabs[0])
const tabsOpen = ref(typeof window !== 'undefined' && window.innerWidth >= 1024)
const mobileNavigation = ref(typeof window !== 'undefined' && window.innerWidth < 1024)
const mobileMenuButton = ref(null)
const navigationDrawer = ref(null)
let savedBodyOverflow = ''
const focusWorkspaceNavigation = () => {
  if (tabsOpen.value && mobileNavigation.value) navigationDrawer.value?.querySelector('.tabs-drawer-close')?.focus()
}
const syncNavigationViewport = () => {
  const mobile = window.innerWidth < 1024
  if (mobile !== mobileNavigation.value) {
    mobileNavigation.value = mobile
    tabsOpen.value = !mobile
  }
}
watch([tabsOpen, mobileNavigation], ([open, mobile], previous) => {
  if (open && mobile) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    requestAnimationFrame(focusWorkspaceNavigation)
  } else if (previous?.[0] && previous?.[1]) {
    document.body.style.overflow = savedBodyOverflow
    if (mobile) mobileMenuButton.value?.focus()
  }
}, { flush: 'post' })

const navigationLabels = { tabDashboard: 'Dashboard', tabLiveMonitoring: 'Live Monitoring', tabAutomation: 'Farm Control', tabResidue: 'Fertilizer Logging', tabCompost: 'Composting', tabReports: 'Analytics', tabScheduling: 'Scheduling' }
const workspaceTitle = computed(() => tab.value === 'tabReports' ? 'Analytics & Reports' : tab.value === 'tabAutomation' ? 'Farm Control Center' : navigationLabels[tab.value])
const workspaceDescription = computed(() => ({ tabDashboard: 'Your poultry house, at a glance.', tabLiveMonitoring: 'Watch your poultry house and feeder in real time.', tabAutomation: 'Manage your poultry farm with intelligent automation.', tabResidue: 'Record fertilizer output, manage batches, and download reports.', tabCompost: 'Follow every stage of your composting process.', tabReports: 'Comprehensive insights and performance tracking.', tabScheduling: 'Plan and manage your farm activities.' }[tab.value]))
const selectWorkspaceTab = (value) => { tab.value = value; if (window.innerWidth < 1024) tabsOpen.value = false }
const closeTabsOnEscape = (event) => {
  if (event.key === 'Escape') tabsOpen.value = false
  if (event.key === 'Tab' && tabsOpen.value && mobileNavigation.value) {
    const buttons = navigationDrawer.value?.querySelectorAll('button:not(:disabled)')
    if (!buttons?.length) return
    const first = buttons[0], last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
}

const loading = ref(false)
const message = ref('')
const messageType = ref('success')

const automationLogs = ref([])
const activityHistory = ref([])
const activityHistoryError = ref('')
const modeSnapshots = computed(() => [autoFeeding.value ? { id: 'feeding', ...autoFeeding.value } : null, collectionSettings.value ? { id: 'wasteCollection', ...collectionSettings.value } : null].filter(item => item && item.updatedAt))
const wasteLogs = ref([])
const historyPeriod = ref('all')
const historyStart = ref('')
const historyEnd = ref('')
const historySearch = ref('')
const historyPage = ref(1)
const historyPageSize = 10
const historyInvalid = computed(() => historyPeriod.value === 'custom' && historyStart.value && historyEnd.value && historyStart.value > historyEnd.value)
const filteredWasteLogs = computed(() => historyInvalid.value ? [] : filterFertilizerHistory(wasteLogs.value, { period: historyPeriod.value, start: historyStart.value, end: historyEnd.value, search: historySearch.value }))
const historyPages = computed(() => Math.max(1, Math.ceil(filteredWasteLogs.value.length / historyPageSize)))
const paginatedWasteLogs = computed(() => filteredWasteLogs.value.slice((historyPage.value - 1) * historyPageSize, historyPage.value * historyPageSize))
const historyOutput = computed(() => filteredWasteLogs.value.reduce((sum, log) => sum + (Number(log.fertilizerProducedKg) || 0), 0))
watch([historyPeriod, historyStart, historyEnd, historySearch], () => { historyPage.value = 1 })
watch(historyPages, pages => { historyPage.value = Math.min(historyPage.value, pages) })
const pickups = ref([])
const compostReadings = ref([])
const batchReports = ref([])
const schedules = ref([])
const { state: sensorState, freshness: sensorFreshness, recent: sensorsRecent, connect: connectSensors, availability: sensorAvailability } = useSensorMonitoring()
const latestTelemetry = ref(null)
const houseReading = computed(() => sensorState.reading ? { ...latestTelemetry.value, temperature: sensorState.reading.temperature, humidity: sensorState.reading.humidity } : latestTelemetry.value)
const telemetryHistory = ref([])
const telemetryConnected = ref(false)
const hasRealTelemetry = ref(false)
const telemetryError = ref('')
const telemetryLastReceivedAt = ref(0)
const notificationTimer = ref(null)
const cameraViewport = ref(null)
const cameraImage = ref(null)
const cameraHost = import.meta.env.VITE_ESP32_CAMERA_URL || 'http://10.53.109.188'
const cameraUsesLocalRelay = import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
const cameraBase = cameraUsesLocalRelay ? '/api/esp32' : cameraHost.replace(/\/$/, '')
const streamAddress = new URL(cameraHost)
streamAddress.port = '81'
streamAddress.pathname = '/stream'
const cameraStreamEndpoint = cameraUsesLocalRelay ? '/api/esp32/stream' : (import.meta.env.VITE_ESP32_STREAM_URL || streamAddress.href)
const cameraStreamUrl = ref('')
const cameraExpanded = ref(false)
const cameraCapturing = ref(false)
const flashlightOn = ref(false)
const flashlightBusy = ref(false)
let cameraConnectionTimer
const cameraActive = ref(false)
const cameraError = ref('')

let unsubscribeTelemetry = null

const telemetryRecords = (payload) => {
  if (!payload) return []
  if (Array.isArray(payload)) return payload.filter(Boolean)
  if (typeof payload !== 'object') return []
  const looksLikeReading = ['temperature', 'temperatureC', 'tempC', 'humidity', 'curtainLevel', 'curtainPosition', 'curtain', 'feedLevel', 'feedPercent', 'feedPercentage', 'feederFillPercent', 'feedRemainingPct', 'feedWeight', 'feedAmountKg', 'feedInFeederKg', 'feedRemainingKg', 'feedDispensed', 'feedDispensedKg', 'dispensedFeedKg', 'feeding', 'waterLevel', 'waterTankLevel', 'waterAmountL', 'waterInTankL', 'waterRemainingL', 'watering'].some((key) => payload[key] !== undefined)
  if (looksLikeReading) return [payload]
  return Object.entries(payload).map(([deviceId, reading]) => (
    reading && typeof reading === 'object' ? { deviceId, ...reading } : null
  )).filter(Boolean)
}

const telemetryTimestamp = (reading) => {
  const value = reading.updatedAt || reading.timestamp || reading.readAt || reading.createdAt
  const time = new Date(value || 0).getTime()
  return Number.isNaN(time) ? 0 : time
}

const numericReading = (reading, keys) => {
  const key = keys.find((candidate) => reading?.[candidate] !== undefined && reading?.[candidate] !== null && reading?.[candidate] !== '')
  if (!key) return null
  const value = Number(reading[key])
  return Number.isFinite(value) ? value : null
}

const lastTelemetryAt = computed(() => latestTelemetry.value ? (
  latestTelemetry.value.updatedAt ||
  latestTelemetry.value.timestamp ||
  latestTelemetry.value.readAt ||
  latestTelemetry.value.createdAt
) : null)

const telemetryAge = computed(() => {
  if (!telemetryLastReceivedAt.value) return Infinity
  return Date.now() - telemetryLastReceivedAt.value
})

const deviceOnline = computed(() => !hasRealTelemetry.value || telemetryConnected.value)

const feedLevel = computed(() => numericReading(latestTelemetry.value, [
  'feedLevel', 'feedPercent', 'feedPercentage', 'feedingLevel', 'feeding', 'feederFillPercent', 'feedRemainingPct'
]))

const feedWeight = computed(() => numericReading(latestTelemetry.value, [
  'feedInFeederKg', 'feedRemainingKg', 'feedAmountKg', 'feederFeedKg', 'feedWeight'
]))

const cameraStarting = ref(false)
const cameraConnected = () => {
  clearTimeout(cameraConnectionTimer)
  cameraStarting.value = false
  cameraActive.value = true
}
const cameraConnectionFailed = () => {
  stopCamera()
  cameraError.value = 'Cannot reach ESP32-CAM. Check the camera address and connect to the same Wi-Fi. HTTPS pages may block the HTTP camera; use a secure relay or run the app locally over HTTP.'
}
let cameraAttempt = 0
const startCamera = async () => {
  if (cameraStarting.value || cameraActive.value) return
  cameraError.value = ''
  cameraStarting.value = true
  const attempt = ++cameraAttempt
  try {
    if (!cameraUsesLocalRelay && window.location.protocol === 'https:' && cameraHost.startsWith('http:')) {
      throw new Error('This HTTPS page cannot access the HTTP camera. Open the local app with npm run dev, or configure an HTTPS camera relay.')
    }
    let endpoint = cameraStreamEndpoint
    if (cameraUsesLocalRelay) {
      const response = await cameraRequest('/connection')
      const connection = await response.json()
      endpoint = connection.stream
    }
    if (attempt !== cameraAttempt || tab.value !== 'tabLiveMonitoring') return
    cameraStreamUrl.value = endpoint + '?t=' + Date.now()
    // An MJPEG response never finishes, so some browsers never emit image load.
    cameraConnected()
  } catch (error) {
    if (attempt !== cameraAttempt) return
    stopCamera()
    cameraError.value = `${error.message} Check that ${cameraHost} opens on this computer and the ESP32 is on the same network.`
  }
}
const stopCamera = () => {
  cameraAttempt++
  clearTimeout(cameraConnectionTimer)
  cameraStreamUrl.value = ''
  cameraStarting.value = false
  cameraActive.value = false
  cameraExpanded.value = false
}
const cameraRequest = async (path) => {
  const response = await fetch(cameraBase + path, { cache: 'no-store', signal: AbortSignal.timeout(path === '/connection' ? 15000 : 10000) })
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    throw new Error(detail?.error || ('Camera endpoint ' + path.split('?')[0] + ' returned HTTP ' + response.status))
  }
  return response
}
// Capture the displayed MJPEG frame; this also supports firmware without /capture.
const displayedCameraFrame = () => new Promise((resolve, reject) => {
  try {
    const image = cameraImage.value
    if (!image?.naturalWidth || !image?.naturalHeight) throw new Error('Wait for the first camera frame')
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d').drawImage(image, 0, 0)
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Unable to encode camera frame')), 'image/jpeg', 0.95)
  } catch (error) { reject(error) }
})
const takeCameraSnapshot = async () => {
  if (!cameraActive.value || cameraCapturing.value || flashlightBusy.value) return
  cameraCapturing.value = true
  cameraError.value = ''
  try {
    let blob
    try { blob = await displayedCameraFrame() }
    catch {
      const response = await cameraRequest('/capture?t=' + Date.now())
      blob = await response.blob()
      if (!blob.type.startsWith('image/')) throw new Error('Camera did not return an image. Wait for a live frame and retry.')
    }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = 'poultrack-camera-' + Date.now() + '.jpg'
    link.href = url
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  } catch (error) {
    cameraError.value = 'Snapshot failed: ' + error.message
  } finally { cameraCapturing.value = false }
}
const toggleFlashlight = async () => {
  if (flashlightBusy.value || cameraCapturing.value || !cameraActive.value) return
  flashlightBusy.value = true
  cameraError.value = ''
  const desired = !flashlightOn.value
  const configuredPath = desired ? import.meta.env.VITE_ESP32_FLASH_ON_PATH : import.meta.env.VITE_ESP32_FLASH_OFF_PATH
  const attempt = cameraAttempt
  try {
    await setCameraFlashlight({
      request: path => {
        if (attempt !== cameraAttempt) throw new Error('Camera stopped')
        return cameraRequest(path)
      },
      enabled: desired,
      path: configuredPath,
    })
    if (attempt === cameraAttempt) flashlightOn.value = desired
  } catch (error) {
    if (attempt === cameraAttempt) cameraError.value = 'Flashlight failed: ' + error.message + '. If LED control is unsupported, configure the flashlight paths for your ESP32 firmware in .env.local.'
  } finally {
    flashlightBusy.value = false
  }
}
const toggleCameraFullscreen = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (cameraViewport.value?.requestFullscreen) await cameraViewport.value.requestFullscreen()
    else cameraExpanded.value = !cameraExpanded.value
  } catch { cameraExpanded.value = true }
}

watch(tab, (value) => {
  if (value !== 'tabLiveMonitoring') stopCamera()
})

const monitoringMetrics = computed(() => {
  const reading = displayTelemetry.value
  return [
    { key: 'temperature', label: 'Temperature', icon: '°', unit: '°C', value: numericReading(reading, ['temperature', 'temperatureC', 'tempC']), source: reading?.house || reading?.deviceId },
    { key: 'humidity', label: 'Humidity', icon: '%', unit: '%', value: numericReading(reading, ['humidity', 'humidityPercent']), source: reading?.house || reading?.deviceId },
    { key: 'curtain', label: 'Curtain level', icon: '↕', unit: '%', value: numericReading(reading, ['curtainLevel', 'curtainPosition', 'curtain']), source: reading?.house || reading?.deviceId },
    { key: 'feedDispensed', label: 'Feed dispensed', icon: '↗', unit: ' kg', value: numericReading(reading, ['feedDispensedKg', 'feedDispensed', 'dispensedFeedKg', 'feedAmount', 'feedQuantity']), source: reading?.house || reading?.deviceId },
    { key: 'feedRemaining', label: 'Feed in feeder', icon: '▰', unit: ' kg', value: numericReading(reading, ['feedInFeederKg', 'feedRemainingKg', 'feedAmountKg', 'feederFeedKg', 'feedWeight']), source: reading?.house || reading?.deviceId },
    { key: 'waterRemaining', label: 'Water in tank', icon: '◉', unit: ' L', value: numericReading(reading, ['waterInTankL', 'waterRemainingL', 'waterAmountL', 'tankWaterLiters', 'waterLiters']), source: reading?.house || reading?.deviceId }
  ]
})

const exampleTelemetry = {
  deviceId: 'poultry-house-01',
  house: 'Main poultry house',
  temperature: 28.6,
  humidity: 67,
  curtainLevel: 42,
  feedLevel: 74,
  feedDispensedKg: 16.4,
  feedInFeederKg: 38.5,
  waterLevel: 81,
  waterInTankL: 214.7,
  waterDispensedL: 104.7,
  status: 'online',
  updatedAt: new Date().toISOString()
}

const displayTelemetry = computed(() => latestTelemetry.value || exampleTelemetry)
const automationTelemetry = displayTelemetry
const automationMetrics = computed(() => {
  const reading = automationTelemetry.value
  return [
    { key: 'temperature', label: 'Temperature', icon: '°', unit: '°C', value: numericReading(reading, ['temperature', 'temperatureC', 'tempC']), source: reading.house || reading.deviceId },
    { key: 'humidity', label: 'Humidity', icon: '%', unit: '%', value: numericReading(reading, ['humidity', 'humidityPercent']), source: reading.house || reading.deviceId },
    { key: 'feedDispensed', label: 'Feed dispensed', icon: '↗', unit: ' kg', value: numericReading(reading, ['feedDispensedKg', 'feedDispensed', 'dispensedFeedKg', 'feedAmount', 'feedQuantity']), source: reading.house || reading.deviceId },
    { key: 'feedRemaining', label: 'Feed in feeder', icon: '▰', unit: ' kg', value: numericReading(reading, ['feedInFeederKg', 'feedRemainingKg', 'feedAmountKg', 'feederFeedKg', 'feedWeight']), source: reading.house || reading.deviceId },
    { key: 'waterDispensed', label: 'Water dispensed', icon: '↗', unit: ' L', value: numericReading(reading, ['waterDispensedL', 'waterDispensed', 'dispensedWaterL', 'waterAmount', 'waterQuantity']), source: reading.house || reading.deviceId },
    { key: 'waterRemaining', label: 'Water in tank', icon: '◉', unit: ' L', value: numericReading(reading, ['waterInTankL', 'waterRemainingL', 'waterAmountL', 'tankWaterLiters', 'waterLiters']), source: reading.house || reading.deviceId }
  ]
})

const monitoringCharts = computed(() => {
  const definitions = [
    { key: 'temperature', label: 'Temperature trend', unit: '°C', keys: ['temperature', 'temperatureC', 'tempC'], color: '#0f9f78' },
    { key: 'humidity', label: 'Humidity trend', unit: '%', keys: ['humidity', 'humidityPercent'], color: '#2684d9' },
    { key: 'curtain', label: 'Curtain level trend', unit: '%', keys: ['curtainLevel', 'curtainPosition', 'curtain'], color: '#8b5cf6' },
    { key: 'feeding', label: 'Feed level trend', unit: '%', keys: ['feedLevel', 'feedPercent', 'feedPercentage', 'feedingLevel', 'feeding'], color: '#0d9488' },
    { key: 'watering', label: 'Water level trend', unit: '%', keys: ['waterLevel', 'waterTankLevel', 'waterPercent', 'waterPercentage', 'watering'], color: '#0284c7' },
    { key: 'feedDispensed', label: 'Feed dispensed trend', unit: 'kg', keys: ['feedDispensedKg', 'feedDispensed', 'dispensedFeedKg', 'feedAmount', 'feedQuantity'], color: '#b45309' },
    { key: 'feedRemaining', label: 'Feed in feeder trend', unit: 'kg', keys: ['feedInFeederKg', 'feedRemainingKg', 'feedAmountKg', 'feederFeedKg', 'feedWeight'], color: '#c2410c' },
    { key: 'waterRemaining', label: 'Water in tank trend', unit: 'L', keys: ['waterInTankL', 'waterRemainingL', 'waterAmountL', 'tankWaterLiters', 'waterLiters'], color: '#0369a1' }
  ]

  return definitions.map((definition) => {
    const values = telemetryHistory.value
      .map((reading) => numericReading(reading, definition.keys))
      .filter((value) => value !== null)
    const min = values.length ? Math.min(...values) : 0
    const max = values.length ? Math.max(...values) : 100
    const spread = max - min || 1
    const points = values.length > 1
      ? values.map((value, index) => {
        const x = (index / (values.length - 1)) * 320
        const y = 104 - ((value - min) / spread) * 88
        return `${x.toFixed(1)},${y.toFixed(1)}`
      }).join(' ')
      : ''
    const current = values.length ? values[values.length - 1] : null
    return {
      ...definition,
      current,
      points,
      minLabel: values.length ? `${min.toFixed(1)} ${definition.unit}` : '--',
      maxLabel: values.length ? `${max.toFixed(1)} ${definition.unit}` : '--',
      rangeLabel: values.length > 1 ? `${values.length} readings` : 'Waiting for data',
      historyLabel: values.length > 1 ? 'Recent sensor history' : 'At least two readings are needed for a trend'
    }
  })
})

const automationSampleEntries = computed(() => Object.entries(automationTelemetry.value || {})
  .filter(([key, value]) => !['ownerUid', 'createdAt', 'updatedAt'].includes(key) && value !== null && typeof value !== 'object')
  .sort(([keyA], [keyB]) => keyA.localeCompare(keyB)))

const formatTelemetryKey = (key) => key
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .replace(/[_-]/g, ' ')
  .replace(/^./, (character) => character.toUpperCase())

const formatTelemetryValue = (value) => {
  if (typeof value === 'number') return Number.isInteger(value) ? value : value.toFixed(2)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}

const automationForm = ref({
  system: 'feeding',
  house: '',
  mode: 'auto',
  houseScale: 'small',
  targetTemp: 29,
  targetHumidity: 65
})

const emptyWasteForm = () => ({ recordId: '', batchId: '', weightKg: 0, fertilizerProducedKg: '', photoUrl: '', photoPath: '' })
const wasteForm = ref(emptyWasteForm())

const photoFile = ref(null)
const photoPreview = ref('')
const photoInput = ref(null)
const editingWaste = ref(null)

const pickupForm = ref({
  pickupId: '',
  batchId: '',
  coop: '',
  status: 'scheduled',
  tagScheme: 'qr',
  tagCode: ''
})

const reportForm = ref({
  batchId: '',
  outputKg: 0
})
const analyticsPeriod = ref('week')

const scheduleForm = ref({ house: 'Main poultry house', date: '', time: '', type: 'feeding', recurrence: 'once' })

const wasteSummary = computed(() => ({
  total: wasteLogs.value.reduce((sum, log) => sum + (Number(log.weightKg) || 0), 0),
  fertilizer: wasteLogs.value.reduce((sum, log) => sum + (Number(log.fertilizerProducedKg) || 0), 0)
}))

const collectionSettings = ref({ enabled: false })
const collectionBusy = ref(false)
const collectionSubscriptions = []
const collectionRuns = computed(() => automationLogs.value.filter(log => log.system === 'wasteCollection'))
const automatedWasteStats = computed(() => {
  const completed = collectionRuns.value.filter(run => run.status === 'completed')
  const latest = collectionRuns.value[0]
  const lastCompleted = completed[0]
  const total = wasteLogs.value.filter(log => log.source === 'automatedCollection').reduce((sum, log) => sum + (Number(log.weightKg) || 0), 0)
  const statuses = { pending: 'Queued', running: 'Collecting', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled' }
  return { collected: total.toFixed(1), status: latest ? statuses[latest.status] || latest.status : 'No collection yet', device: latest?.deviceId || latestTelemetry.value?.deviceId || 'Waiting for device', lastCollection: lastCompleted ? formatDate(lastCompleted.completedAt || lastCompleted.updatedAt) : 'No collection yet' }
})
const toggleWasteCollection = async () => {
  if (collectionBusy.value) return
  collectionBusy.value = true
  try {
    const settings = { enabled: !collectionSettings.value.enabled, mode: 'scheduled', timezone: 'Asia/Singapore' }
    const result = await dbService.writeRealtime('automation/wasteCollection', settings)
    if (!result.success) throw new Error(result.error || 'Unable to save collection mode')
    collectionSettings.value = settings
    showMessage(settings.enabled ? 'Scheduled waste collection enabled' : 'Scheduled waste collection disabled')
  } catch (error) { showMessage(error.message, 'error') }
  finally { collectionBusy.value = false }
}

const consumptionValue = (reading, keys) => numericReading(reading, keys) || 0
const withDailyPercentages = (days) => {
  const maxFeed = Math.max(...days.map((day) => day.feed), 1)
  const maxWater = Math.max(...days.map((day) => day.water), 1)
  return days.map((day) => ({
    ...day,
    feedPercent: Math.min((day.feed / maxFeed) * 100, 100),
    waterPercent: Math.min((day.water / maxWater) * 100, 100)
  }))
}

const sampleConsumptionDays = computed(() => {
  const now = new Date()
  if (analyticsPeriod.value === 'day') {
    const label = now.toLocaleDateString(i18n.dateLocale(), { month: 'short', day: 'numeric' })
    return withDailyPercentages([{ key: `${label}-sample`, label, feed: 16.4, water: 104.7 }])
  }

  const template = [14.2, 15.1, 15.9, 14.7, 16.5, 15.4, 16.1]
  const waterTemplate = [92.5, 95.2, 98.4, 94.7, 101.3, 97.6, 103.1]
  const days = template.map((feed, index) => {
    const date = new Date(now)
    date.setDate(now.getDate() - (template.length - 1 - index))
    return {
      key: `sample-${date.toISOString().slice(0, 10)}`,
      label: date.toLocaleDateString(i18n.dateLocale(), { month: 'short', day: 'numeric' }),
      feed,
      water: waterTemplate[index]
    }
  })
  return withDailyPercentages(days)
})

const consumptionAnalytics = computed(() => {
  const now = Date.now()
  const periodMs = analyticsPeriod.value === 'day' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000
  const readings = telemetryHistory.value.filter((reading) => {
    const timestamp = telemetryTimestamp(reading)
    return timestamp > 0 && now - timestamp <= periodMs
  })
  const dayMap = new Map()
  readings.forEach((reading) => {
    const timestamp = telemetryTimestamp(reading)
    const date = new Date(timestamp)
    const key = date.toISOString().slice(0, 10)
    const current = dayMap.get(key) || {
      key,
      timestamp,
      label: date.toLocaleDateString(i18n.dateLocale(), { month: 'short', day: 'numeric' }),
      feed: 0,
      water: 0
    }
    current.feed += consumptionValue(reading, ['feedDispensedKg', 'feedDispensed', 'dispensedFeedKg', 'feedAmount', 'feedQuantity'])
    current.water += consumptionValue(reading, ['waterDispensedL', 'waterDispensed', 'dispensedWaterL', 'waterAmount', 'waterQuantity'])
    dayMap.set(key, current)
  })
  const days = [...dayMap.values()].sort((a, b) => a.timestamp - b.timestamp)
  const feedTotal = days.reduce((total, day) => total + day.feed, 0)
  const waterTotal = days.reduce((total, day) => total + day.water, 0)
  if (days.length === 0) {
    const exampleDays = sampleConsumptionDays.value
    const exampleFeedTotal = exampleDays.reduce((total, day) => total + day.feed, 0)
    const exampleWaterTotal = exampleDays.reduce((total, day) => total + day.water, 0)
    return {
      days: [],
      feedTotal: exampleFeedTotal,
      waterTotal: exampleWaterTotal,
      feedAverage: exampleFeedTotal / Math.max(exampleDays.length, 1),
      waterAverage: exampleWaterTotal / Math.max(exampleDays.length, 1),
      readingsCount: 0
    }
  }

  return {
    days: withDailyPercentages(days),
    feedTotal,
    waterTotal,
    feedAverage: feedTotal / Math.max(days.length, 1),
    waterAverage: waterTotal / Math.max(days.length, 1),
    readingsCount: readings.length
  }
})

const displayedConsumptionDays = computed(() => (
  consumptionAnalytics.value.days.length === 0 ? sampleConsumptionDays.value : consumptionAnalytics.value.days
))

// Helper functions
const getTabIcon = (tab) => {
  const icons = {
    tabDashboard: 'icon-report',
    tabLiveMonitoring: 'icon-camera',
    tabAutomation: 'icon-automation',
    tabResidue: 'icon-waste',
    tabCompost: 'icon-compost',
    tabReports: 'icon-report',
    tabScheduling: 'icon-schedule'
  }
  return icons[tab] || ''
}

const getPickupQrUrl = (pickup) => {
  const source = pickup.tagCode || pickup.pickupId || ''
  if (!source) return ''
  return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(source)}`
}

const getStatusClass = (status) => {
  return `status-${status}`
}

const getStatusTagClass = (status) => {
  const classes = {
    scheduled: 'tag-warning',
    picked: 'tag-info',
    delivered: 'tag-success'
  }
  return classes[status] || 'tag-outline'
}

const getCompostStatusClass = (reading) => {
  if (reading.tempC < 45 || reading.tempC > 65 || reading.moisture < 40 || 
      reading.moisture > 65 || reading.ph < 6 || reading.ph > 8) {
    return 'status-warning'
  }
  return 'status-success'
}

const getGuidanceTagClass = (reading) => {
  const guidance = compostGuidance(reading)
  if (guidance.includes('Optimal')) return 'tag-success'
  return 'tag-warning'
}

const getScheduleTypeClass = (type) => {
  const classes = {
    feeding: 'status-feeding',
    pickup: 'status-pickup',
    compost: 'status-compost'
  }
  return classes[type] || 'status-default'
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

// Rest of the script remains the same...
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
  await Promise.all([
    loadCollection('automationLogs', (data) => (automationLogs.value = data)),
    loadCollection('wasteLogs', (data) => (wasteLogs.value = data)),
    loadCollection('pickups', (data) => (pickups.value = data)),
    loadCollection('compostReadings', (data) => (compostReadings.value = data)),
    loadCollection('batchReports', (data) => (batchReports.value = data)),
    loadCollection('schedules', (data) => (schedules.value = data))
  ])
}

const subscribeToTelemetry = () => {
  unsubscribeTelemetry = dbService.subscribeToRealtime('iotReadings', (payload) => {
    const readings = telemetryRecords(payload).sort((a, b) => telemetryTimestamp(b) - telemetryTimestamp(a))
    latestTelemetry.value = readings[0] || null
    if (readings.length > 0) hasRealTelemetry.value = true
    const nextReadings = readings.length > 1 ? [...readings].reverse() : (
      readings[0] ? [...telemetryHistory.value, readings[0]] : telemetryHistory.value
    )
    telemetryHistory.value = nextReadings
      .filter((reading, index, collection) => {
        const timestamp = telemetryTimestamp(reading)
        return collection.findIndex((candidate) => telemetryTimestamp(candidate) === timestamp) === index
      })

    telemetryConnected.value = readings.length > 0
    telemetryLastReceivedAt.value = readings.length > 0 ? Date.now() : 0
    telemetryError.value = ''
  }, (error) => {
    telemetryConnected.value = false
    telemetryError.value = error?.message || 'Unable to read IoT device data.'
    telemetryLastReceivedAt.value = 0
  })
}

const autoFeeding = ref(null)
let unsubscribeAutoFeeding = null
const recordServoStatus = async state => {
  const uid = auth.currentUser?.uid
  if (!uid || state.requestedBy !== 'poultrack_' + uid || !['pending', 'running', 'completed', 'error'].includes(state.status)) return
  const requestedAt = typeof state.requestedAt === 'number' ? new Date(state.requestedAt).toISOString() : state.requestedAt
  const payload = { system: 'feeding', mode: 'manualOverride', action: 'feed', controller: 'servo-ea61a', requestId: state.requestId, house: 'Main poultry house', status: state.status === 'error' ? 'failed' : state.status, createdAt: requestedAt || new Date().toISOString() }
  if (state.status === 'completed') payload.completedAt = typeof state.completedAt === 'number' ? new Date(state.completedAt).toISOString() : state.completedAt || new Date().toISOString()
  await dbService.updateDocument('automationLogs', 'servo_' + state.requestId, payload)
}

const handleFarmCommand = async ({ system, targetTemp, targetHumidity }) => {
  if (loading.value) return
  automationForm.value = { ...automationForm.value, system, house: latestTelemetry.value?.house || 'Main poultry house', mode: 'manualOverride', targetTemp: targetTemp ?? automationForm.value.targetTemp, targetHumidity: targetHumidity ?? automationForm.value.targetHumidity }
  await sendIoTCommand()
}

const sendIoTCommand = async () => {
  loading.value = true
  
  // Send command with pending status - IoT device will update with response
  const command = {
    system: automationForm.value.system,
    house: automationForm.value.house,
    mode: automationForm.value.mode,
    houseScale: automationForm.value.houseScale,
    targetTemp: Number(automationForm.value.targetTemp || 0),
    targetHumidity: Number(automationForm.value.targetHumidity || 0),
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
      targetHumidity: 65
    }
    
    // Add to top of list optimistically
    automationLogs.value.unshift({
      id: result.id,
      ...command,
      createdAt: new Date().toISOString()
    })
    
  } else {
    showMessage(result.error || 'Failed to send command', 'error')
  }
  loading.value = false
}

// Image compression for faster upload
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
  const file = event.target.files[0]
  if (file) {
    if (file.size > 10 * 1024 * 1024) {
      showMessage('File too large (max 10MB)', 'error')
      event.target.value = ''
      return
    }
    
    // Skip compression for already small files (< 200KB)
    let finalFile = file
    if (file.size > 200 * 1024) {
      showMessage('Compressing...', 'success')
      finalFile = await compressImage(file)
    }
    
    photoFile.value = finalFile
    
    const reader = new FileReader()
    reader.onload = (e) => { 
      photoPreview.value = e.target.result
      const sizeKB = (finalFile.size / 1024).toFixed(0)
      showMessage(`Photo ready! (${sizeKB}KB)`, 'success')
    }
    reader.readAsDataURL(finalFile)
  }
}

const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(new Error('Unable to read the selected photo.'))
  reader.readAsDataURL(file)
})

const clearPhoto = () => {
  photoFile.value = null
  photoPreview.value = ''
  wasteForm.value.photoUrl = ''
  wasteForm.value.photoPath = ''
  if (photoInput.value) {
    photoInput.value.value = ''
  }
}

const editWasteLog = (log) => {
  clearPhoto()
  editingWaste.value = log.id
  wasteForm.value = { recordId: log.id, batchId: log.batchId || '', weightKg: log.weightKg, fertilizerProducedKg: log.fertilizerProducedKg ?? '', photoUrl: log.photoUrl || '', photoPath: log.photoPath || '' }
  photoPreview.value = log.photoUrl || ''
}
const cancelEdit = () => {
  clearPhoto()
  editingWaste.value = null
  wasteForm.value = emptyWasteForm()
}
const addWasteLog = async () => {
  if (loading.value) return
  const record = wasteLogs.value.find(log => log.id === wasteForm.value.recordId)
  const rawOutput = wasteForm.value.fertilizerProducedKg
  const output = Number(rawOutput)
  const isNew = editingWaste.value === 'new'
  const batchId = wasteForm.value.batchId.trim()
  if ((!isNew && !record) || !batchId || rawOutput === '' || rawOutput === null || !Number.isFinite(output) || output < 0) {
    showMessage('Enter a batch and valid fertilizer output.', 'error')
    return
  }
  loading.value = true
  try {
    const photoUrl = photoFile.value ? await fileToDataUrl(photoFile.value) : wasteForm.value.photoUrl
    if (photoUrl && (typeof photoUrl !== 'string' || photoUrl.length > 900000)) throw new Error('Photo is too large. Please choose a smaller image.')
    // Update the original collection rather than adding its waste weight again.
    const payload = { batchId, fertilizerProducedKg: output, photoUrl: photoUrl || '', photoPath: wasteForm.value.photoPath || '' }
    const result = isNew
      ? await dbService.addDocument('wasteLogs', { ...payload, source: 'fertilizerReport' })
      : await dbService.updateDocument('wasteLogs', record.id, payload)
    if (!result.success) throw new Error(result.error || 'Save failed')
    if (isNew) {
      if (!wasteLogs.value.some(log => log.id === result.id)) wasteLogs.value.unshift({ ...payload, id: result.id, source: 'fertilizerReport', createdAt: new Date().toISOString() })
    } else {
      const current = wasteLogs.value.find(log => log.id === record.id)
      if (current) Object.assign(current, payload)
    }
    showMessage('Fertilizer output saved')
    cancelEdit()
  } catch (error) {
    showMessage(error.message || 'Unable to save fertilizer output', 'error')
  } finally { loading.value = false }
}

const downloadWasteReport = (format) => {
  if (!filteredWasteLogs.value.length) return
  try {
    const content = format === 'pdf' ? wasteReportPdf(filteredWasteLogs.value) : wasteReportCsv(filteredWasteLogs.value)
    const blob = new Blob([content], { type: format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'PoulTrack-Fertilizer-' + new Date().toISOString().slice(0, 10) + '.' + format
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) { showMessage('Unable to download report: ' + error.message, 'error') }
}

const deleteWasteLog = async (logId) => {
  if (!confirm('Delete this fertilizer report?')) return
  
  loading.value = true
  const result = await dbService.deleteDocument('wasteLogs', logId)
  if (result.success) {
    // Remove from array (optimistic update)
    wasteLogs.value = wasteLogs.value.filter(log => log.id !== logId)
    showMessage('Deleted!')
  } else {
    showMessage(result.error || 'Delete failed', 'error')
  }
  
  loading.value = false
}

const openPhotoModal = (url) => {
  window.open(url, '_blank')
}

const addPickup = async () => {
  loading.value = true
  const result = await dbService.addDocument('pickups', pickupForm.value)
  if (result.success) {
    showMessage(i18n.t('pickupSaved'))
    pickupForm.value = {
      pickupId: '',
      batchId: '',
      coop: '',
      status: 'scheduled',
      tagScheme: 'qr',
      tagCode: ''
    }
    await loadCollection('pickups', (data) => (pickups.value = data))
  } else {
    showMessage(result.error || i18n.t('failedSave'), 'error')
  }
  loading.value = false
}

const addBatchReport = async () => {
  loading.value = true
  const payload = {
    ...reportForm.value,
    outputKg: Number(reportForm.value.outputKg || 0)
  }
  const result = await dbService.addDocument('batchReports', payload)
  if (result.success) {
    showMessage(i18n.t('reportSaved'))
    reportForm.value = {
      batchId: '',
      outputKg: 0
    }
    await loadCollection('batchReports', (data) => (batchReports.value = data))
  } else {
    showMessage(result.error || i18n.t('failedSave'), 'error')
  }
  loading.value = false
}

const exportBatchReportsToExcel = () => {
  if (batchReports.value.length === 0) {
    showMessage('No reports to export', 'error')
    return
  }
  
  try {
    // Prepare data for Excel
    const exportData = batchReports.value.map(report => ({
      'Batch ID': report.batchId,
      'Output (kg)': report.outputKg,
      'Date Created': formatDate(report.createdAt)
    }))

    const analyticsSummary = [
      { 'Report period': analyticsPeriod.value === 'day' ? 'Today' : 'Last 7 days', Metric: 'Feed dispensed (kg)', Value: consumptionAnalytics.value.feedTotal.toFixed(2) },
      { 'Report period': analyticsPeriod.value === 'day' ? 'Today' : 'Last 7 days', Metric: 'Water dispensed (L)', Value: consumptionAnalytics.value.waterTotal.toFixed(2) }
    ]

    const consumptionHistoryRows = displayedConsumptionDays.value.map((day) => ({
      Date: day.label,
      'Feed dispensed (kg)': day.feed.toFixed(2),
      'Water dispensed (L)': day.water.toFixed(2)
    }))
    
    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(exportData)
    
    // Auto-size columns
    const maxWidth = {}
    exportData.forEach(row => {
      Object.keys(row).forEach(key => {
        const value = String(row[key] || '')
        maxWidth[key] = Math.max(maxWidth[key] || 10, value.length)
      })
    })
    worksheet['!cols'] = Object.keys(maxWidth).map(key => ({ 
      wch: Math.min(maxWidth[key] + 2, 50) 
    }))
    
    // Create workbook
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Batch Reports')
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(analyticsSummary), 'Consumption Analytics')
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(consumptionHistoryRows), 'Consumption History')
    
    // Generate filename with current date
    const today = new Date().toISOString().split('T')[0]
    const filename = `Batch_Reports_${today}.xlsx`
    
    // Download file
    XLSX.writeFile(workbook, filename)
    
    showMessage('✓ Excel file downloaded successfully!')
  } catch (error) {
    console.error('Export error:', error)
    showMessage('Failed to export file', 'error')
  }
}

const addSchedule = async () => {
  if (loading.value) return
  loading.value = true
  try {
    const payload = { ...scheduleForm.value, recurrence: scheduleForm.value.recurrence || 'once', date: scheduleForm.value.recurrence === 'daily' ? '' : scheduleForm.value.date }
    const result = await dbService.addDocument('schedules', payload)
    if (result.success) {
      showMessage(i18n.t('scheduleSaved'))
      scheduleForm.value = { house: 'Main poultry house', date: '', time: '', type: 'feeding', recurrence: 'once' }
      await loadCollection('schedules', (data) => (schedules.value = data))
    } else {
      showMessage(result.error || i18n.t('failedSave'), 'error')
    }
  } catch (error) {
    showMessage(error?.message || i18n.t('failedSave'), 'error')
  } finally {
    loading.value = false
  }
}

const compostGuidance = (reading) => {
  if (reading.tempC < 45) return i18n.t('guidanceIncreaseHeat')
  if (reading.tempC > 65) return i18n.t('guidanceCoolDown')
  if (reading.moisture < 40) return i18n.t('guidanceAddMoisture')
  if (reading.moisture > 65) return i18n.t('guidanceAddDry')
  if (reading.ph < 6) return i18n.t('guidanceRaisePh')
  if (reading.ph > 8) return i18n.t('guidanceLowerPh')
  return i18n.t('guidanceOptimal')
}

const taskTypeLabel = (type) => {
  if (type === 'feeding') return i18n.t('feeding')
  if (type === 'pickup') return i18n.t('pickup')
  if (type === 'compost') return i18n.t('compostTurning')
  return type
}

const formatDate = (value) => {
  if (!value) return i18n.t('na')
  return new Date(value).toLocaleString(i18n.dateLocale(), { timeZone: 'Asia/Singapore' })
}

const getCompostAlerts = () => {
  const alerts = []
  const issues = {
    tempLow: [],
    tempHigh: [],
    moistureLow: [],
    moistureHigh: [],
    phLow: [],
    phHigh: []
  }
  
  // Only check completed readings for alerts
  compostReadings.value.forEach((reading) => {
    if (reading.status !== 'completed') return
    
    if (reading.tempC < 45) issues.tempLow.push(reading.site)
    if (reading.tempC > 65) issues.tempHigh.push(reading.site)
    if (reading.moisture < 40) issues.moistureLow.push(reading.site)
    if (reading.moisture > 65) issues.moistureHigh.push(reading.site)
    if (reading.ph < 6) issues.phLow.push(reading.site)
    if (reading.ph > 8) issues.phHigh.push(reading.site)
  })
  
  if (issues.tempLow.length > 0) {
    alerts.push({
      type: 'temp-low',
      message: `Temperature too low at ${issues.tempLow.join(', ')} - Increase aeration`,
      count: issues.tempLow.length
    })
  }
  if (issues.tempHigh.length > 0) {
    alerts.push({
      type: 'temp-high',
      message: `Temperature too high at ${issues.tempHigh.join(', ')} - Cool down`,
      count: issues.tempHigh.length
    })
  }
  if (issues.moistureLow.length > 0) {
    alerts.push({
      type: 'moisture-low',
      message: `Moisture too low at ${issues.moistureLow.join(', ')} - Add water`,
      count: issues.moistureLow.length
    })
  }
  if (issues.moistureHigh.length > 0) {
    alerts.push({
      type: 'moisture-high',
      message: `Moisture too high at ${issues.moistureHigh.join(', ')} - Add dry material`,
      count: issues.moistureHigh.length
    })
  }
  if (issues.phLow.length > 0) {
    alerts.push({
      type: 'ph-low',
      message: `pH too low at ${issues.phLow.join(', ')} - Raise pH`,
      count: issues.phLow.length
    })
  }
  if (issues.phHigh.length > 0) {
    alerts.push({
      type: 'ph-high',
      message: `pH too high at ${issues.phHigh.join(', ')} - Lower pH`,
      count: issues.phHigh.length
    })
  }
  
  return alerts
}

onMounted(async () => {
  tabsOpen.value = window.innerWidth >= 1024
  document.addEventListener('keydown', closeTabsOnEscape)
  window.addEventListener('resize', syncNavigationViewport)
  subscribeToTelemetry()
  unsubscribeAutoFeeding = dbService.subscribeToRealtime('automation/feeding', value => { autoFeeding.value = value || { enabled: false } })
  notificationTimer.value = window.setInterval(() => {
    if (telemetryConnected.value && telemetryAge.value >= 120000) telemetryConnected.value = false
  }, 30000)
  collectionSubscriptions.push(dbService.subscribeToRealtime('activityHistory', value => {
    activityHistory.value = Object.entries(value || {}).map(([id, event]) => ({ ...event, id }))
    activityHistoryError.value = ''
  }, error => { activityHistoryError.value = 'Unable to load archived history: ' + error.message }))
  await refreshAll()
  collectionSubscriptions.push(dbService.subscribeToRealtime('automation/wasteCollection', value => { collectionSettings.value = value || { enabled: false } }))
  for (const [path, target] of [['automationLogs', automationLogs], ['wasteLogs', wasteLogs], ['compostReadings', compostReadings], ['schedules', schedules], ['pickups', pickups], ['batchReports', batchReports]]) {
    collectionSubscriptions.push(dbService.subscribeToRealtime(path, value => {
      target.value = Object.entries(value || {}).map(([id, record]) => ({ ...record, id })).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    }))
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', closeTabsOnEscape)
  window.removeEventListener('resize', syncNavigationViewport)
  if (tabsOpen.value && mobileNavigation.value) document.body.style.overflow = savedBodyOverflow
  collectionSubscriptions.forEach(unsubscribe => unsubscribe())
  if (unsubscribeTelemetry) unsubscribeTelemetry()
  if (unsubscribeAutoFeeding) unsubscribeAutoFeeding()
  if (notificationTimer.value) window.clearInterval(notificationTimer.value)
  stopCamera()
})
</script>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: min(1200px, 100%);
  margin: 0 auto;
  padding: 24px;
  background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 50%, #f0fdfa 100%);
  min-height: 100vh;
}

.monitoring-panel {
  padding: 28px;
  border: 1px solid rgba(16, 185, 129, .18);
  border-radius: 24px;
  background: rgba(255, 255, 255, .86);
  box-shadow: 0 14px 34px rgba(15, 118, 110, .08);
}

.automated-waste-panel {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 18px;
  padding: 18px;
  border: 1px solid #a7f3d0;
  border-radius: 16px;
  background: linear-gradient(135deg, #ecfdf5, #f0fdfa);
}

.automated-waste-icon {
  display: grid;
  flex: 0 0 42px;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #10b981;
  color: #fff;
  font-size: 1.4rem;
}

.automated-waste-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #047857;
  font-size: .75rem;
  font-weight: 800;
  letter-spacing: .05em;
  text-transform: uppercase;
}

.connection-dot.is-active {
  background: #10b981;
  box-shadow: 0 0 0 4px rgba(16, 185, 129, .13);
}

.automated-waste-panel h3 {
  margin: 5px 0;
  color: #064e3b;
}

.automated-waste-panel p {
  margin: 0;
  color: #64748b;
  font-size: .88rem;
  line-height: 1.5;
}

.compost-overview-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 22px;
}

.compost-overview-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  border: 1px solid #d1fae5;
  border-radius: 14px;
  background: #f8fffc;
}

.compost-overview-card strong {
  color: #064e3b;
  font-size: 1.35rem;
}

.compost-overview-card strong small {
  font-size: .8rem;
}

.compost-overview-card > span:last-child {
  color: #64748b;
  font-size: .76rem;
}

.monitoring-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
}

.monitoring-header h2 {
  margin: 4px 0 6px;
  color: #064e3b;
  font-size: clamp(1.35rem, 2vw, 1.8rem);
}

.monitoring-description {
  margin: 0;
  color: #64748b;
}

.connection-state {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 13px;
  border: 1px solid #fde68a;
  border-radius: 999px;
  background: #fffbeb;
  color: #92400e;
  font-size: .82rem;
  font-weight: 800;
  white-space: nowrap;
}

.connection-state.is-live {
  border-color: #a7f3d0;
  background: #ecfdf5;
  color: #047857;
}

.connection-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 0 4px rgba(245, 158, 11, .13);
}

.is-live .connection-dot {
  background: #10b981;
  box-shadow: 0 0 0 4px rgba(16, 185, 129, .13);
}

.monitoring-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.monitoring-metric {
  min-height: 130px;
  padding: 16px;
  border: 1px solid #d1fae5;
  border-radius: 16px;
  background: linear-gradient(145deg, #f8fffc, #ecfdf5);
}

.monitoring-metric-top {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #047857;
}

.monitoring-metric-icon {
  display: inline-grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 8px;
  background: #d1fae5;
  color: #047857;
  font-size: .75rem;
  font-weight: 900;
}

.monitoring-metric-label {
  font-size: .76rem;
  font-weight: 800;
  letter-spacing: .06em;
  text-transform: uppercase;
}

.monitoring-metric-value {
  display: block;
  margin-top: 12px;
  color: #064e3b;
  font-size: 2rem;
  line-height: 1;
}

.monitoring-metric-value small {
  margin-left: 3px;
  font-size: .85rem;
  font-weight: 700;
}

.monitoring-empty {
  color: #94a3b8;
}

.monitoring-metric-meta,
.monitoring-footer {
  display: block;
  margin-top: 10px;
  overflow: hidden;
  color: #64748b;
  font-size: .78rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.monitoring-chart-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 16px;
}

.monitoring-chart-card {
  min-width: 0;
  padding: 16px;
  border: 1px solid #dbeafe;
  border-radius: 16px;
  background: #fff;
}

.monitoring-chart-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.monitoring-chart-label {
  display: block;
  color: #64748b;
  font-size: .75rem;
  font-weight: 800;
  letter-spacing: .06em;
  text-transform: uppercase;
}

.monitoring-chart-header strong {
  display: block;
  margin-top: 5px;
  color: #0f172a;
  font-size: 1.4rem;
}

.monitoring-chart-header strong small {
  margin-left: 3px;
  color: #64748b;
  font-size: .75rem;
}

.monitoring-chart-range {
  color: #94a3b8;
  font-size: .76rem;
  white-space: nowrap;
}

.monitoring-chart {
  position: relative;
  height: 126px;
  margin-top: 10px;
  padding-left: 32px;
}

.monitoring-chart svg {
  display: block;
  width: 100%;
  height: 120px;
  overflow: visible;
  border-bottom: 1px solid #cbd5e1;
}

.chart-grid-line {
  stroke: #e2e8f0;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

.chart-line {
  fill: none;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.chart-axis {
  position: absolute;
  left: 0;
  color: #94a3b8;
  font-size: .65rem;
  line-height: 1;
}

.chart-axis-top {
  top: 4px;
}

.chart-axis-bottom {
  bottom: 8px;
}

.monitoring-chart-caption {
  display: block;
  margin-top: 7px;
  color: #94a3b8;
  font-size: .75rem;
}

.monitoring-notice,
.monitoring-footer {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 18px;
  padding-top: 15px;
  border-top: 1px solid #d1fae5;
  color: #64748b;
  font-size: .85rem;
}

.monitoring-notice-error {
  color: #b91c1c;
}

.monitoring-footer {
  justify-content: space-between;
}

@media (max-width: 760px) {
  .monitoring-panel {
    padding: 20px;
  }

  .monitoring-header {
    flex-direction: column;
  }

  .monitoring-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .monitoring-chart-grid {
    grid-template-columns: 1fr;
  }

  .compost-overview-grid {
    grid-template-columns: 1fr;
  }
}

/* Side navigation and system theme */
.tabs-rail {
  position: fixed;
  top: 92px;
  left: 18px;
  z-index: 120;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.tabs-rail-label {
  color: var(--muted);
  font-size: .9rem;
  font-weight: 700;
  font-size: .65rem;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.tabs-burger {
  width: 48px;
  height: 48px;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--brand-600);
  box-shadow: var(--shadow-md);
}

.tabs-burger span {
  width: 18px;
  height: 2px;
  border-radius: 99px;
  background: currentColor;
}

.tabs-backdrop {
  position: fixed;
  inset: 0;
  z-index: 500;
  background: rgba(15, 23, 42, .46);
  backdrop-filter: blur(2px);
}

.tabs-drawer {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 510;
  display: flex;
  flex-direction: column;
  width: min(330px, 88vw);
  height: 100dvh;
  padding-top: 72px;
  background: var(--surface);
  border-right: 1px solid var(--line);
  box-shadow: 18px 0 42px rgba(15, 23, 42, .18);
}

.tabs-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 20px 16px;
  color: var(--ink);
  font-size: 1rem;
  border-bottom: 1px solid var(--line);
}

.tabs-drawer-close {
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: transparent;
  color: var(--muted);
  font-size: 1.4rem;
  line-height: 1;
  box-shadow: none;
}

.tabs-drawer-body {
  display: grid;
  gap: 6px;
  padding: 18px 14px;
  overflow-y: auto;
}

.tabs-mobile-item {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 12px 14px;
  border: 1px solid transparent;
  border-radius: 11px;
  background: transparent;
  color: var(--muted);
  text-align: left;
  box-shadow: none;
}

.tabs-mobile-item:hover {
  background: var(--brand-50);
  color: var(--brand-700);
  transform: none;
}

.tabs-mobile-item.active {
  background: var(--brand-600);
  color: #fff;
  box-shadow: 0 6px 14px rgba(5, 150, 105, .18);
}

@media (min-width: 769px) {
  .dashboard {
    padding-left: clamp(84px, 8vw, 120px);
  }
}

@media (prefers-color-scheme: dark) {
  .app {
    background: #10191e;
  }

  .card,
  .status-card,
  .list-item,
  .analytics-card,
  .report-analytics-card {
    background: var(--surface);
    border-color: var(--line);
  }

  .form-input {
    background: #111c21;
    border-color: var(--line);
    color: var(--ink);
  }

  .card-header {
    border-color: var(--line);
  }
}

/* Hero Section */
.hero {
  background: linear-gradient(135deg, #e0f2fe 0%, #d1fae5 50%, #c8fac8 100%);
  border-radius: 24px;
  padding: 48px;
  color: #059669;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 40px;
  align-items: center;
  box-shadow: 0 16px 48px rgba(16, 185, 129, 0.15), 0 0 1px rgba(0, 0, 0, 0.05);
  border: 2px solid rgba(16, 185, 129, 0.3);
  position: relative;
  overflow: hidden;
}

.hero::before {
  content: '';
  position: absolute;
  top: -50%;
  right: -10%;
  width: 400px;
  height: 400px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
  border-radius: 50%;
  pointer-events: none;
}

.hero-content h1 {
  font-size: 2.8rem;
  font-weight: 800;
  margin: 0 0 16px;
  letter-spacing: -0.5px;
  color: #059669;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.hero-description {
  font-size: 1.15rem;
  opacity: 1;
  margin: 0 0 24px;
  line-height: 1.8;
  font-weight: 400;
  color: #047857;
}

.hero-stats {
  display: flex;
  gap: 24px;
}

.stat-card {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(12px);
  border-radius: 16px;
  padding: 28px 20px;
  min-width: 130px;
  text-align: center;
  border: 2px solid rgba(16, 185, 129, 0.4);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  color: #059669;
}

.stat-card:hover {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.2);
}

.stat-value {
  font-size: 2.8rem;
  font-weight: 800;
  margin-bottom: 8px;
  font-family: 'Courier New', monospace;
  color: #059669;
}

.stat-label {
  font-size: 0.85rem;
  opacity: 1;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #047857;
}

/* Badges */
.badges {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.badge {
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 600;
  border: none;
}

.badge-green {
  background: linear-gradient(135deg, #10b981, #34d399);
  color: white;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
}

.badge-blue {
  background: linear-gradient(135deg, #3b82f6, #60a5fa);
  color: white;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.badge-purple {
  background: linear-gradient(135deg, #8b5cf6, #a78bfa);
  color: white;
  box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3);
}

.badge-amber {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: white;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
}

.badge-gray {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(16, 185, 129, 0.05));
  color: #059669;
  padding: 6px 14px;
  font-size: 0.8rem;
  border: 1px solid rgba(16, 185, 129, 0.2);
  font-weight: 700;
}

/* Tabs */
.tabs-container {
  position: sticky;
  top: 0;
  z-index: 10;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(240, 253, 250, 0.98) 100%);
  border-bottom: 2px solid rgba(16, 185, 129, 0.1);
  margin: -8px -24px 0;
  padding: 0 24px;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
}

.tabs-scroll {
  display: flex;
  gap: 8px;
  padding: 12px 0;
  flex-wrap: wrap;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 10px;
  border: 2px solid rgba(16, 185, 129, 0.1);
  background: rgba(255, 255, 255, 0.7);
  color: #059669;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  font-size: 0.95rem;
}

.tab:hover {
  background: rgba(16, 185, 129, 0.05);
  border-color: rgba(16, 185, 129, 0.3);
  transform: translateY(-2px);
}

.tab.active {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  border-color: transparent;
  box-shadow: 0 6px 20px rgba(16, 185, 129, 0.35);
}

.tab-icon {
  width: 16px;
  height: 16px;
  background-size: contain;
  background-repeat: no-repeat;
}

.icon-automation { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M13 10V3L4 14h7v7l9-11h-7z'/%3E%3C/svg%3E"); }
.icon-waste { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'/%3E%3C/svg%3E"); }
.icon-pickup { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath d='M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z'/%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0'/%3E%3C/svg%3E"); }
.icon-coop { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M17 20h5V9H2v11h5m10 0v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6m10 0H7'/%3E%3C/svg%3E"); }
.icon-compost { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10'/%3E%3C/svg%3E"); }
.icon-report { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'/%3E%3C/svg%3E"); }
.icon-schedule { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z'/%3E%3C/svg%3E"); }

/* Main Content */
.main-content {
  position: relative;
}

/* Cards */
.card {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(240, 253, 250, 0.98) 100%);
  border-radius: 20px;
  padding: 36px;
  box-shadow: 0 8px 32px rgba(16, 185, 129, 0.1), 0 0 1px rgba(0, 0, 0, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.08);
  backdrop-filter: blur(10px);
}

.card-header {
  margin-bottom: 36px;
}

.card-title {
  font-size: 1.85rem;
  font-weight: 800;
  background: linear-gradient(135deg, #059669, #10b981);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0 0 8px;
  display: flex;
  align-items: center;
  gap: 12px;
  letter-spacing: -0.3px;
}

.card-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  color: white;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}

.automation { background: linear-gradient(135deg, #10b981, #34d399); }
.waste { background: linear-gradient(135deg, #f59e0b, #fbbf24); }
.pickup { background: linear-gradient(135deg, #3b82f6, #60a5fa); }
.compost { background: linear-gradient(135deg, #8b5cf6, #a78bfa); }
.report { background: linear-gradient(135deg, #ec4899, #f472b6); }
.schedule { background: linear-gradient(135deg, #6366f1, #818cf8); }

.card-subtitle {
  color: #059669;
  font-size: 1.05rem;
  line-height: 1.6;
  margin: 0;
  font-weight: 500;
}

/* Forms */
.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 24px;
  margin-bottom: 40px;
}

.form-grid-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  margin-bottom: 40px;
  max-width: 600px;
  margin-left: auto;
  margin-right: auto;
}

.form-grid-center .form-group {
  width: 100%;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}

.status-card {
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid rgba(16, 185, 129, 0.14);
  border-radius: 12px;
  padding: 14px;
}

.status-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.status-top h3 {
  margin: 0;
  color: #059669;
  font-size: 1rem;
}

.form-group.form-full {
  grid-column: 1 / -1;
}

.form-group label {
  font-size: 0.95rem;
  font-weight: 700;
  color: #059669;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}

.help-text {
  font-size: 0.85rem;
  color: #6b7280;
  margin: 6px 0 0 0;
  padding: 10px 14px;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(16, 185, 129, 0.02));
  border-left: 3px solid rgba(16, 185, 129, 0.3);
  border-radius: 8px;
  line-height: 1.6;
}

.help-text strong {
  color: #059669;
  font-weight: 700;
}

.form-input {
  padding: 14px 18px;
  border-radius: 12px;
  border: 2px solid rgba(16, 185, 129, 0.15);
  font-size: 0.95rem;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  background: rgba(255, 255, 255, 0.6);
  color: #1f2937;
}

.form-input:focus {
  outline: none;
  border-color: #10b981;
  background: white;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15);
  transform: translateY(-2px);
}

.form-input::placeholder {
  color: #b0b9c3;
}

/* Buttons */
.btn {
  padding: 14px 32px;
  border-radius: 12px;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.btn-primary {
  background: linear-gradient(135deg, #10b981, #059669);
  color: white;
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-3px);
  box-shadow: 0 12px 36px rgba(16, 185, 129, 0.4);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(-1px);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.btn-secondary {
  background: linear-gradient(135deg, #6b7280, #4b5563);
  color: white;
  padding: 14px 32px;
  border-radius: 12px;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s ease;
  border: none;
}

.btn-secondary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(107, 114, 128, 0.3);
}

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-command {
  background: linear-gradient(135deg, #8b5cf6, #7c3aed);
  color: white;
  padding: 14px 32px;
  border-radius: 12px;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s ease;
  border: none;
  box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3);
}

.btn-command:hover:not(:disabled) {
  transform: translateY(-3px);
  box-shadow: 0 12px 36px rgba(139, 92, 246, 0.5);
  background: linear-gradient(135deg, #7c3aed, #6d28d9);
}

.btn-command:active:not(:disabled) {
  transform: translateY(-1px);
}

.btn-command:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.btn-export {
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: white;
  padding: 10px 20px;
  border-radius: 10px;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s ease;
  border: none;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.btn-export:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(59, 130, 246, 0.4);
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
}

.btn-export:active:not(:disabled) {
  transform: translateY(0);
}

.btn-export:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.file-input {
  cursor: pointer;
  padding: 12px;
}

.file-input::-webkit-file-upload-button {
  background: linear-gradient(135deg, #10b981, #059669);
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
  margin-right: 12px;
}

.photo-preview {
  margin-top: 12px;
  position: relative;
  display: inline-block;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.photo-preview img {
  max-width: 300px;
  max-height: 200px;
  display: block;
  border-radius: 12px;
}

.btn-remove-photo {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(239, 68, 68, 0.95);
  color: white;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-size: 1.5rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s ease;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  padding: 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

.btn-remove-photo:hover {
  background: #dc2626;
  transform: scale(1.15);
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.5);
}

.btn-remove-photo:active {
  transform: scale(0.95);
}

.waste-photo {
  margin: 12px 0;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.waste-photo img {
  width: 100%;
  max-width: 300px;
  height: auto;
  cursor: pointer;
  transition: transform 0.3s ease;
  border-radius: 12px;
}

.waste-photo img:hover {
  transform: scale(1.05);
}

.qr-preview {
  margin-top: 10px;
  border-radius: 10px;
  border: 1px solid rgba(16, 185, 129, 0.2);
  background: white;
  padding: 6px;
  width: 120px;
  height: 120px;
}

.list-item-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(16, 185, 129, 0.1);
}

.btn-action {
  flex: 1;
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-edit {
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: white;
}

.btn-edit:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.btn-delete {
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: white;
}

.btn-delete:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
}

.btn-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Section Divider */
.section-divider {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 44px 0 28px;
  padding-bottom: 20px;
  border-bottom: 2px solid rgba(16, 185, 129, 0.1);
  gap: 16px;
  flex-wrap: wrap;
}

.section-divider > div {
  display: flex;
  align-items: center;
  gap: 12px;
}

.section-title {
  font-size: 1.35rem;
  font-weight: 800;
  background: linear-gradient(135deg, #059669, #10b981);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0;
}

/* Lists */
.list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.list-item {
  background: linear-gradient(135deg, rgba(240, 253, 250, 0.8), rgba(255, 255, 255, 0.9));
  border-radius: 16px;
  padding: 24px;
  border: 1px solid rgba(16, 185, 129, 0.1);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  backdrop-filter: blur(10px);
}

.list-item:hover {
  border-color: rgba(16, 185, 129, 0.3);
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.12);
  transform: translateY(-2px);
}

.list-item-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;
}

.list-item-title {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.list-item-title h3 {
  font-size: 1.2rem;
  font-weight: 700;
  color: #059669;
  margin: 0;
}

.list-item-subtitle {
  color: #10b981;
  font-size: 0.95rem;
  font-weight: 500;
}

.timestamp {
  font-size: 0.85rem;
  color: #94a3b8;
  white-space: nowrap;
  font-weight: 500;
}

.list-item-content {
  margin-top: 12px;
}

/* Status Indicators */
.status-indicator {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}

.status-auto { background: #10b981; }
.status-manual { background: #f59e0b; }
.status-waste { background: #ef4444; }
.status-scheduled { background: #f59e0b; }
.status-picked { background: #3b82f6; }
.status-delivered { background: #10b981; }
.status-warning { background: #ef4444; }
.status-success { background: #10b981; }
.status-report { background: #ec4899; }
.status-feeding { background: #10b981; }
.status-pickup { background: #3b82f6; }
.status-compost { background: #8b5cf6; }
.status-default { background: #9ca3af; }

/* Tags */
.tags {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.tag {
  padding: 7px 14px;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.tag-outline {
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.2);
  color: #059669;
}

.tag-success {
  background: linear-gradient(135deg, #dcfce7, #c8fac8);
  color: #166534;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.tag-warning {
  background: linear-gradient(135deg, #fef3c7, #fce7b8);
  color: #92400e;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.tag-info {
  background: linear-gradient(135deg, #dbeafe, #bfdbfe);
  color: #1e40af;
  border: 1px solid rgba(59, 130, 246, 0.3);
}

.tag-pending {
  background: linear-gradient(135deg, #fef3c7, #fde68a);
  color: #92400e;
  border: 1px solid rgba(251, 191, 36, 0.4);
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

/* IoT Response Display */
.iot-response {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.08), rgba(16, 185, 129, 0.04));
  border: 2px solid rgba(16, 185, 129, 0.2);
  border-radius: 12px;
  padding: 16px;
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.response-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.response-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: #059669;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.response-value {
  font-size: 0.95rem;
  color: #374151;
  line-height: 1.6;
  font-weight: 500;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.7);
  border-radius: 8px;
  border-left: 3px solid #10b981;
}

.status-pending {
  background: #fbbf24;
  animation: pulse 2s ease-in-out infinite;
}

/* Metrics */
.metrics {
  display: flex;
  gap: 24px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.metric {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.metric-label {
  font-size: 0.85rem;
  color: #059669;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.metric-value {
  font-size: 1.3rem;
  font-weight: 800;
  color: #059669;
  font-family: 'Courier New', monospace;
}

/* List Item Text */
.list-item-text {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: #374151;
}

.text-muted {
  color: #6b7280;
}

/* Links */
.link {
  color: #10b981;
  text-decoration: none;
  font-weight: 700;
  transition: all 0.2s ease;
}

.link:hover {
  color: #059669;
  text-decoration: underline;
}

/* Empty State */
.empty-state {
  text-align: center;
  padding: 56px 32px;
  color: #9ca3af;
  font-size: 1.1rem;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.05), rgba(16, 185, 129, 0.02));
  border-radius: 16px;
  border: 3px dashed rgba(16, 185, 129, 0.2);
  font-weight: 500;
}

/* Toast */
.toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  padding: 16px 28px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  gap: 14px;
  font-weight: 700;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.16);
  z-index: 1000;
  max-width: 420px;
  animation: slideIn 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  backdrop-filter: blur(10px);
}

.toast.success {
  background: linear-gradient(135deg, #10b981, #059669);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.toast.error {
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.toast-icon {
  width: 20px;
  height: 20px;
  background-size: contain;
  background-repeat: no-repeat;
  flex-shrink: 0;
}

.icon-check { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='white'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M5 13l4 4L19 7'/%3E%3C/svg%3E"); }
.icon-error { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='white'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M6 18L18 6M6 6l12 12'/%3E%3C/svg%3E"); }

/* Animations */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(20px);
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(100%);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* Responsive Design */
@media (max-width: 1024px) {
  .hero {
    grid-template-columns: 1fr;
    text-align: center;
  }
  
  .hero-stats {
    justify-content: center;
  }
}

/* Alert Banner */
.alert-banner {
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(220, 38, 38, 0.05) 100%);
  border: 2px solid #ef4444;
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 28px;
  backdrop-filter: blur(10px);
}

.alert-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 18px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(239, 68, 68, 0.2);
}

.alert-icon {
  font-size: 1.8rem;
  flex-shrink: 0;
}

.alert-title-section {
  flex: 1;
}

.alert-title {
  font-size: 1.2rem;
  font-weight: 800;
  color: #dc2626;
  margin: 0 0 4px;
  letter-spacing: -0.3px;
}

.alert-subtitle {
  font-size: 0.9rem;
  color: #7f1d1d;
  margin: 0;
  font-weight: 500;
}

.alert-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.alert-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  background: rgba(239, 68, 68, 0.06);
  border-radius: 10px;
  border-left: 3px solid #ef4444;
}

.alert-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  flex-shrink: 0;
  margin-top: 6px;
}

.alert-message {
  margin: 0;
  font-size: 0.95rem;
  color: #7f1d1d;
  font-weight: 600;
  line-height: 1.5;
}

@media (max-width: 768px) {
  .dashboard {
    padding: 16px;
  }
  
  .alert-banner {
    padding: 18px;
  }
  
  .alert-header {
    flex-direction: column;
  }
  
  .alert-title {
    font-size: 1.1rem;
  }
  
  .hero {
    padding: 32px;
    gap: 32px;
  }

  .tabs-container {
    margin: -4px -16px 0;
    padding: 0 16px;
  }

  .tabs-scroll {
    gap: 6px;
    padding: 10px 0;
  }

  .tab {
    flex: 1 1 calc(25% - 6px);
    min-width: 0;
    min-height: 58px;
    padding: 8px 4px;
    flex-direction: column;
    justify-content: center;
    gap: 5px;
    font-size: 0.68rem;
    line-height: 1.15;
    text-align: center;
    white-space: normal;
  }

  .tab-icon {
    width: 18px;
    height: 18px;
    flex: 0 0 18px;
  }

  .hero-content h1 {
    font-size: 2rem;
  }
  
  .hero-stats {
    flex-direction: column;
    align-items: center;
    width: 100%;
  }
  
  .stat-card {
    width: 100%;
    max-width: 220px;
  }
  
  .form-grid {
    grid-template-columns: 1fr;
  }
  
  .metrics {
    flex-direction: column;
    gap: 12px;
  }
  
  .toast {
    left: 16px;
    right: 16px;
    max-width: none;
  }
  
  .card {
    padding: 24px;
  }
}

/* Navigation must remain consistent with the shell at every breakpoint. */
.tabs-rail {
  top: 92px;
  left: 18px;
}

.tabs-rail .tabs-burger {
  width: 48px;
  height: 48px;
  min-width: 48px;
  padding: 0;
  background: var(--surface);
  color: var(--brand-600);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-md);
}

.tabs-rail .tabs-burger span {
  width: 18px;
  height: 2px;
}

.tabs-drawer {
  top: 0;
  height: 100dvh;
  padding-top: 76px;
  background: var(--surface);
  border-color: var(--line);
}

.tabs-mobile-item {
  width: 100%;
  min-height: 48px;
  padding: 12px 14px;
  background: transparent;
  color: var(--muted);
  box-shadow: none;
}

@media (max-width: 768px) {
  .tabs-rail {
    top: 92px;
    bottom: auto;
    left: 18px;
  }

  .tabs-rail-label {
    display: none;
  }
}

@media (prefers-color-scheme: dark) {
  .tabs-rail .tabs-burger,
  .tabs-drawer-close {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--line);
  }
}

/* Final responsive product styling */
.dashboard {
  width: min(1280px, 100%);
  gap: clamp(16px, 2.4vw, 28px);
  padding: clamp(16px, 3vw, 34px) clamp(14px, 3vw, 34px) 56px;
  background: transparent;
}

.hero {
  position: relative;
  isolation: isolate;
  grid-template-columns: minmax(220px, .9fr) minmax(440px, 1.1fr);
  gap: clamp(28px, 5vw, 72px);
  padding: clamp(30px, 5vw, 56px);
  border-radius: 26px;
  background:
    radial-gradient(circle at 90% 10%, rgba(110, 231, 183, .28), transparent 28%),
    linear-gradient(120deg, #064e3b 0%, #047857 45%, #0f766e 100%);
  box-shadow: 0 22px 48px rgba(6, 78, 59, .22);
}

.hero::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg, rgba(255,255,255,.05), transparent 50%);
  pointer-events: none;
}

.hero-content {
  position: relative;
  z-index: 1;
}

.hero-kicker {
  display: inline-flex;
  margin-bottom: 14px;
  padding: 6px 10px;
  border: 1px solid rgba(255,255,255,.22);
  border-radius: 999px;
  background: rgba(255,255,255,.1);
  color: rgba(255,255,255,.86);
  font-size: .68rem;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
}

.hero-content h1 {
  color: #fff;
  max-width: 520px;
  margin-bottom: 14px;
  font-size: clamp(2rem, 4vw, 3.25rem);
  letter-spacing: -.04em;
  line-height: 1.06;
}

.hero-description {
  max-width: 600px;
  margin-bottom: 0;
  color: rgba(255, 255, 255, .82);
  font-size: 1rem;
  line-height: 1.7;
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.stat-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  min-height: 142px;
  padding: 18px 16px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, .2);
  background: rgba(255, 255, 255, .12);
  box-shadow: none;
  text-align: left;
  backdrop-filter: blur(10px);
}

.stat-card:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, .2);
  box-shadow: none;
}

.stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: #064e3b;
  background: #a7f3d0;
  font-size: 1.2rem;
  font-weight: 900;
}

.stat-icon-waste {
  color: #78350f;
  background: #fde68a;
}

.stat-icon-pickup {
  color: #1e3a8a;
  background: #bfdbfe;
}

.stat-content {
  min-width: 0;
}

.stat-label {
  margin-bottom: 8px;
  color: rgba(255,255,255,.78);
  font-size: .72rem;
  font-weight: 750;
  letter-spacing: .04em;
  line-height: 1.25;
  text-transform: uppercase;
}

.stat-value {
  margin-bottom: 3px;
  font-family: inherit;
  color: #fff;
  font-size: clamp(2rem, 3vw, 2.7rem);
  line-height: 1;
}

.stat-caption {
  display: block;
  color: rgba(255,255,255,.62);
  font-size: .68rem;
  line-height: 1.3;
}

.tabs-rail {
  top: 82px;
  left: 16px;
}

.tabs-rail .tabs-burger {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  background: var(--brand-600);
  color: #fff;
  border-color: var(--brand-600);
  box-shadow: 0 8px 18px rgba(5, 150, 105, .25);
}

.tabs-rail .tabs-burger:hover {
  background: var(--brand-700);
  border-color: var(--brand-700);
  box-shadow: 0 10px 22px rgba(5, 150, 105, .3);
  transform: translateY(-1px);
}

.tabs-rail-label {
  padding: 3px 7px;
  border-radius: 6px;
  background: var(--surface);
  color: var(--muted);
  font-size: .58rem;
  letter-spacing: .1em;
  box-shadow: var(--shadow-sm);
}

.card {
  padding: clamp(20px, 3vw, 34px);
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}

.card-header {
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--line);
}

.card-title {
  color: var(--ink);
  font-size: clamp(1.25rem, 2.5vw, 1.75rem);
  background: none;
  -webkit-text-fill-color: initial;
}

.card-subtitle {
  color: var(--muted);
  font-size: .92rem;
}

.form-group label {
  color: var(--ink);
  font-size: .8rem;
  letter-spacing: .01em;
}

.form-input {
  min-height: 44px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--surface) 92%, var(--brand-50));
  color: var(--ink);
  box-shadow: none;
}

.form-input:focus {
  border-color: var(--brand-500);
  box-shadow: 0 0 0 3px rgba(16, 185, 129, .14);
}

.status-card,
.list-item,
.analytics-card,
.report-analytics-card {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: color-mix(in srgb, var(--surface) 96%, var(--brand-50));
  box-shadow: none;
}

.list-item {
  padding: 20px;
}

.list-item:hover {
  border-color: var(--brand-500);
  box-shadow: 0 8px 22px rgba(15, 23, 42, .07);
  transform: translateY(-1px);
}

.list-item-title h3,
.metric-value {
  color: var(--ink);
}

.list-item-subtitle,
.timestamp,
.metric-label,
.text-muted {
  color: var(--muted);
}

.section-divider {
  margin: 34px 0 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}

.section-title {
  color: var(--ink);
  background: none;
  -webkit-text-fill-color: initial;
}

.tag {
  padding: 6px 10px;
  border-radius: 8px;
  font-size: .7rem;
}

.empty-state {
  padding: 28px 18px;
  color: var(--muted);
  background: color-mix(in srgb, var(--surface) 94%, var(--brand-50));
  border: 1px dashed var(--line);
  border-radius: 12px;
}

@media (max-width: 768px) {
  .dashboard {
    padding: 14px 12px 40px;
  }

  .hero {
    grid-template-columns: 1fr;
    gap: 20px;
    padding: 24px 20px;
    border-radius: 18px;
  }

  .hero-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .stat-card {
    min-width: 0;
    padding: 14px 6px;
    flex-direction: column;
    gap: 10px;
    min-height: 132px;
  }

  .stat-value {
    font-size: 1.7rem;
  }

  .stat-label {
    font-size: .68rem;
  }

  .stat-caption {
    font-size: .62rem;
  }

  .tabs-rail {
    top: 84px;
    left: 12px;
  }

  .card {
    padding: 20px 16px;
    border-radius: 16px;
  }

  .card-header {
    margin-bottom: 20px;
  }
}

@media (max-width: 480px) {
  .hero {
    padding: 22px 16px;
  }

  .hero-content h1 {
    font-size: 1.7rem;
  }

  .hero-description {
    font-size: .86rem;
    line-height: 1.65;
  }

  .hero-stats {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .stat-card {
    flex-direction: row;
    align-items: center;
    min-height: 0;
    padding: 14px;
  }

  .stat-value {
    font-size: 1.8rem;
  }

  .stat-label {
    line-height: 1.2;
  }

  .list-item {
    padding: 16px;
  }
}

/* Professional responsive sidebar */
.dashboard {
  min-width: 0;
}

.tabs-drawer {
  width: 248px;
  top: 68px;
  height: calc(100dvh - 68px);
  padding: 0;
  background: var(--surface);
  border-right: 1px solid var(--line);
  box-shadow: 8px 0 24px rgba(15, 23, 42, .06);
}

.tabs-drawer-header {
  justify-content: flex-start;
  min-height: 76px;
  padding: 18px 20px;
  border-bottom: 1px solid var(--line);
}

.tabs-drawer-header > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tabs-drawer-header strong {
  color: var(--ink);
  font-size: 1rem;
  letter-spacing: -.01em;
}

.drawer-kicker {
  color: var(--brand-600);
  font-size: .62rem;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
}

.tabs-drawer-body {
  gap: 4px;
  padding: 18px 12px;
}

.tabs-mobile-item {
  position: relative;
  min-height: 56px;
  padding: 14px 16px;
  border-radius: 10px;
  font-size: .9rem;
  font-weight: 700;
  transition: background .18s ease, color .18s ease, transform .18s ease;
}

.tabs-mobile-item .tab-icon {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
}

.tabs-mobile-item.active {
  background: var(--brand-50);
  color: var(--brand-700);
  box-shadow: none;
}

.tabs-mobile-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 3px;
  border-radius: 99px;
  background: var(--brand-600);
}

.tabs-mobile-item:hover {
  background: var(--brand-50);
  color: var(--brand-700);
}

.tabs-drawer-close {
  display: none;
}

.tabs-rail {
  display: none;
}

@media (min-width: 1024px) {
  .dashboard {
    width: min(1280px, 100%);
    padding-left: 34px;
    transition: padding-left .22s ease;
  }

  .dashboard.sidebar-open {
    padding-left: 280px;
  }

  .tabs-backdrop {
    display: none;
  }

  .tabs-rail {
    display: flex;
    top: 84px;
    left: 16px;
  }

  .tabs-drawer {
    transform: translateX(-105%);
    visibility: hidden;
    transition: transform .22s ease, visibility .22s ease;
  }

  .tabs-drawer.is-open {
    transform: translateX(0);
    visibility: visible;
  }
}

@media (max-width: 1023px) {
  .tabs-drawer {
    top: 0;
    width: min(320px, 88vw);
    height: 100dvh;
    padding-top: 72px;
    transform: translateX(-105%);
    visibility: hidden;
    transition: transform .22s ease, visibility .22s ease;
    box-shadow: 18px 0 42px rgba(15, 23, 42, .18);
  }

  .tabs-drawer.is-open {
    transform: translateX(0);
    visibility: visible;
  }

  .tabs-drawer-close {
    display: inline-flex;
    margin-left: auto;
  }

  .tabs-rail {
    display: flex;
  }
}

@media (max-width: 768px) {
  .tabs-drawer {
    padding-top: 62px;
  }
}

/* Prevent wide content from pushing the layout outside the viewport. */
.main-content,
.card,
.form-grid,
.status-grid,
.analytics-grid,
.list,
.list-item {
  min-width: 0;
  max-width: 100%;
}

.card {
  overflow: hidden;
}

.form-grid {
  width: 100%;
}

.form-group {
  min-width: 0;
}

.form-input,
textarea,
select,
input {
  max-width: 100%;
}

@media (min-width: 1024px) {
  .tabs-drawer-body {
    gap: 6px;
    padding: 20px 14px;
  }

  .tabs-mobile-item {
    min-height: 58px;
    padding: 16px 18px;
    font-size: .92rem;
  }

  .tabs-mobile-item .tab-icon {
    width: 20px;
    height: 20px;
    flex-basis: 20px;
  }
}
.phone-alert-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 18px 0;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--surface) 92%, var(--brand-50));
  color: var(--ink);
}

.phone-alert-controls > div {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.phone-alert-status {
  color: var(--muted);
  font-size: .82rem;
}

.phone-alert-status.is-enabled {
  color: var(--brand-700);
  font-weight: 700;
}

.phone-alert-button {
  padding: 9px 14px;
  border: 1px solid var(--brand-600);
  border-radius: 9px;
  background: var(--brand-600);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.phone-alert-button:hover {
  background: var(--brand-700);
}

.device-alerts {
  display: grid;
  gap: 10px;
  margin: 18px 0;
}

.device-alert {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #f59e0b;
  border-radius: 12px;
  background: #fffbeb;
  color: #78350f;
}

.device-alert-icon {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border-radius: 50%;
  background: #f59e0b;
  color: #fff;
  font-weight: 800;
}

.device-alert p {
  margin: 4px 0 0;
  line-height: 1.45;
}

@media (max-width: 520px) {
  .phone-alert-controls {
    align-items: flex-start;
    flex-direction: column;
  }

  .phone-alert-button {
    width: 100%;
  }
}

.consumption-analytics {
  margin-bottom: 28px;
  padding: clamp(18px, 3vw, 28px);
  border: 1px solid var(--line);
  border-radius: 16px;
  background: color-mix(in srgb, var(--surface) 94%, var(--brand-50));
}

.analytics-heading,
.consumption-history-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}

.analytics-heading h3 {
  margin: 4px 0 6px;
  color: var(--ink);
}

.analytics-heading p {
  margin: 0;
  color: var(--muted);
  font-size: .9rem;
}

.analytics-period {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 10px;
  background: var(--line);
}

.analytics-period button {
  border: 0;
  border-radius: 7px;
  padding: 8px 12px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  font-weight: 700;
}

.analytics-period button.active {
  background: var(--surface);
  color: var(--brand-700);
  box-shadow: var(--shadow-sm);
}

.consumption-stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.consumption-stat {
  display: grid;
  gap: 6px;
  padding: 16px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
}

.consumption-stat > span,
.consumption-stat em {
  color: var(--muted);
  font-size: .82rem;
  font-style: normal;
}

.consumption-stat strong {
  color: var(--ink);
  font-size: 1.45rem;
}

.consumption-stat small {
  font-size: .8rem;
  font-weight: 600;
}

.consumption-history {
  margin-top: 24px;
}

.consumption-history-header {
  align-items: center;
  margin-bottom: 12px;
}

.consumption-history-header h4 {
  margin: 0;
  color: var(--ink);
}

.consumption-history-header span {
  color: var(--muted);
  font-size: .8rem;
}

.consumption-days {
  display: grid;
  gap: 10px;
}

.consumption-day {
  padding: 12px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--line);
}

.consumption-day-label {
  margin-bottom: 8px;
  color: var(--ink);
  font-size: .84rem;
  font-weight: 800;
}

.consumption-bar-row {
  display: grid;
  grid-template-columns: 44px minmax(80px, 1fr) 70px;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  color: var(--muted);
  font-size: .78rem;
}

.consumption-bar-row strong {
  color: var(--ink);
  text-align: right;
  font-size: .78rem;
}

.consumption-bar-track {
  height: 8px;
  overflow: hidden;
  border-radius: 99px;
  background: var(--line);
}

.consumption-bar {
  height: 100%;
  min-width: 2px;
  border-radius: inherit;
}

.consumption-bar.feed {
  background: #c2410c;
}

.consumption-bar.water {
  background: #0284c7;
}

.automation-readings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin: 8px 0 16px;
}

.automation-readings-header h3 {
  margin: 0 0 4px;
  color: var(--ink);
}

.automation-readings-header p {
  margin: 0;
  color: var(--muted);
  font-size: .88rem;
}

.automation-reading-count,
.automation-output-caption {
  color: var(--muted);
  font-size: .78rem;
}

.automation-reading-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.automation-reading-card,
.automation-output-card {
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}

.automation-reading-card {
  display: grid;
  gap: 6px;
  padding: 14px;
}

.automation-reading-label {
  color: var(--muted);
  font-size: .8rem;
  font-weight: 700;
}

.automation-reading-card strong {
  color: var(--ink);
  font-size: 1.4rem;
}

.automation-reading-card strong small,
.automation-output-card-header strong small {
  margin-left: 3px;
  color: var(--muted);
  font-size: .75rem;
  font-weight: 600;
}

.automation-reading-card > span:last-child {
  overflow: hidden;
  color: var(--muted);
  font-size: .75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-sample-panel {
  margin-top: 16px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--surface) 96%, var(--brand-50));
}

.device-sample-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.device-sample-header h4 {
  margin: 0 0 4px;
  color: var(--ink);
}

.device-sample-header p,
.device-sample-header > span {
  margin: 0;
  color: var(--muted);
  font-size: .78rem;
}

.device-sample-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.device-sample-value {
  display: grid;
  gap: 3px;
  padding: 9px 10px;
  border-radius: 8px;
  background: var(--surface);
}

.device-sample-value span {
  color: var(--muted);
  font-size: .72rem;
}

.device-sample-value strong {
  overflow: hidden;
  color: var(--ink);
  font-size: .84rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.automation-output-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.automation-output-card {
  padding: 14px;
}

.automation-output-card-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
  color: var(--muted);
  font-size: .8rem;
  font-weight: 700;
}

.automation-output-card-header strong {
  color: var(--ink);
  font-size: 1.05rem;
}

.automation-output-card svg {
  display: block;
  width: 100%;
  height: 90px;
  overflow: visible;
}

.automation-grid-line {
  stroke: var(--line);
  stroke-width: 1;
}

.automation-chart-line {
  fill: none;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

@media (max-width: 640px) {
  .analytics-heading,
  .automation-readings-header,
  .consumption-history-header {
    flex-direction: column;
  }

  .analytics-period {
    width: 100%;
  }

  .analytics-period button {
    flex: 1;
  }

  .consumption-stat-grid,
  .automation-reading-grid,
  .automation-output-grid,
  .device-sample-grid {
    grid-template-columns: 1fr;
  }
}

.camera-monitor {
  margin-top: 24px;
  padding: clamp(16px, 3vw, 24px);
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface);
}

.camera-monitor-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.camera-monitor-header h3 {
  margin: 4px 0;
  color: var(--ink);
}

.camera-monitor-header p {
  margin: 0;
  color: var(--muted);
  font-size: .88rem;
}

.camera-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--muted);
  font-size: .8rem;
  font-weight: 700;
  white-space: nowrap;
}

.camera-status.active {
  color: var(--brand-700);
}

.camera-viewport {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 280px;
  overflow: hidden;
  border-radius: 12px;
  background: #0f172a;
}

.camera-viewport img {
  display: block;
  width: 100%;
  max-height: 520px;
  object-fit: contain;
}

.camera-empty {
  position: absolute;
  display: grid;
  gap: 7px;
  justify-items: center;
  padding: 20px;
  color: #cbd5e1;
  text-align: center;
}

.camera-empty-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border: 1px solid #475569;
  border-radius: 50%;
  color: #93c5fd;
  font-size: 1.4rem;
}

.camera-empty strong {
  color: #f8fafc;
}

.camera-empty span:last-child {
  font-size: .82rem;
}

.camera-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}

.camera-error {
  margin: 10px 0 0;
  color: #b91c1c;
  font-size: .85rem;
}

.camera-canvas {
  display: none;
}

@media (max-width: 640px) {
  .camera-monitor-header {
    flex-direction: column;
  }

  .camera-controls .btn {
    flex: 1 1 calc(50% - 10px);
  }
}

.workspace-heading { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:8px 0 28px; }
.workspace-heading h1 { margin:8px 0; color:var(--ink); font-size:clamp(1.8rem,3vw,2.4rem); letter-spacing:-.035em; }
.workspace-heading p { margin:0; color:var(--muted); font-size:.95rem; }
.workspace-heading .hero-kicker { color:var(--brand-600); font-size:.67rem; letter-spacing:.15em; }
.workspace-status { display:flex; align-items:center; gap:8px; flex-shrink:0; padding:10px 15px; border-radius:30px; background:#e9eeeb; color:#56645e; font-size:.75rem; font-weight:700; }
.workspace-status > span { width:8px; height:8px; border-radius:50%; background:#94a39a; }
.workspace-status > span.online { background:#568b42; }
.dashboard .card, .dashboard .monitoring-panel { border-radius:24px; box-shadow:0 10px 32px #334d3c08; }
@media(min-width:1024px) { .tabs-drawer { top:80px; height:calc(100dvh - 80px); } .dashboard { width:100%; max-width:1550px; } }
@media(max-width:640px) { .workspace-heading { align-items:flex-start; flex-direction:column; padding:8px 8px 24px; gap:12px; } }
.live-camera-panel { margin-top:0; }
.icon-camera { background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Crect x='3' y='6' width='13' height='12' rx='2'/%3E%3Cpath d='m16 10 5-3v10l-5-3z'/%3E%3C/svg%3E"); }

/* Keep the title and actions together without a separate toolbar row. */
.dashboard { gap:18px; padding-top:12px; }
.workspace-heading { padding:0 0 4px; gap:16px; }
.workspace-heading .hero-kicker { margin:0 0 5px; padding:0; border:0; background:none; font-size:.62rem; }
.workspace-heading h1 { margin:0 0 5px; font-size:clamp(1.6rem,2.5vw,2rem); line-height:1.2; }
.workspace-heading p { font-size:.85rem; }
.workspace-heading-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:10px; }
.workspace-status { padding:8px 12px; }
.workspace-camera-button { display:inline-flex; align-items:center; gap:12px; padding:10px 15px; min-height:36px; background:var(--brand-600); color:white; border:0; border-radius:10px; font-size:.78rem; font-weight:700; box-shadow:none; cursor:pointer; }
.workspace-camera-button:hover { background:var(--brand-700); transform:none; }
.workspace-camera-button:focus-visible { outline:3px solid var(--brand-500); outline-offset:3px; }
@media(max-width:640px) { .workspace-heading { padding:4px 8px 0; gap:12px; } .workspace-heading-actions { justify-content:flex-start; gap:8px; } }

/* Compact waste and compost workspaces, aligned with scheduling. */
.operations-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-bottom:20px; }
.operations-stat { display:flex; align-items:center; gap:16px; padding:20px 24px; background:var(--surface); border:1px solid var(--line); border-radius:20px; min-width:0; }
.operations-symbol { display:grid; place-items:center; width:50px; height:50px; flex-shrink:0; border-radius:14px; color:white; font-size:25px; background:#355e31; }
.operations-symbol.leaf { background:#648e39; }.operations-symbol.earth { background:#a14d22; }
.operations-stat strong { display:block; font-size:28px; line-height:1.2; color:var(--ink); }.operations-stat strong small { font-size:14px; font-weight:500; }.operations-stat div > span { display:block; margin-top:5px; color:var(--muted); font-size:12px; }
.operations-columns { display:grid; grid-template-columns:minmax(280px,.95fr) minmax(0,1.35fr); gap:20px; align-items:start; }
.operations-panel { background:var(--surface); border:1px solid var(--line); border-radius:22px; padding:24px; min-width:0; box-shadow:0 8px 24px #33553a05; }
.operations-heading { margin-bottom:22px; }.operations-heading h2 { font-size:19px; letter-spacing:-.02em; margin:0; color:var(--ink); }.operations-heading p { margin:6px 0 0; font-size:12px; color:var(--muted); line-height:1.6; }
.operations-workspace .form-grid { gap:16px; margin:0; grid-template-columns:repeat(2,minmax(0,1fr)); }.operations-workspace .form-group { margin:0; gap:8px; }.operations-workspace .form-group label { font-size:12px; }.operations-workspace .form-input { padding:11px 12px; min-height:42px; font-size:13px; background:var(--surface); border-color:var(--line); }.operations-workspace .btn { min-height:42px; padding:11px 16px; font-size:12px; box-shadow:none; border-radius:10px; }
.operations-workspace .section-divider { margin:0 0 20px; padding:0; border:0; display:flex; align-items:center; justify-content:space-between; gap:12px; }.operations-workspace .section-title { margin:0; font-size:19px; }.operations-workspace .badge { font-size:11px; padding:5px 10px; background:var(--brand-50); color:var(--brand-700); }
.operations-workspace .list { display:grid; gap:12px; max-height:650px; overflow-y:auto; }.operations-workspace .list-item { padding:16px; border:1px solid var(--line); background:var(--brand-50); border-radius:14px; box-shadow:none; }.operations-workspace .list-item:hover { transform:none; box-shadow:none; }.operations-workspace .list-item-title h3 { font-size:14px; }.operations-workspace .list-item-header { margin-bottom:12px; gap:10px; flex-wrap:wrap; }.operations-workspace .timestamp { font-size:10px; }.operations-workspace .metric-value { font-size:20px; }.operations-workspace .metric-label { font-size:11px; }.operations-workspace .metrics { margin:8px 0 12px; gap:16px; }.operations-workspace .tag { font-size:10px; padding:6px 9px; }.operations-workspace .list-item-actions { margin-top:12px; padding-top:10px; }.operations-workspace .btn-action { font-size:11px; padding:7px 12px; min-height:32px; border-radius:8px; }.operations-workspace .empty-state { margin:0; padding:40px 20px; font-size:13px; line-height:1.7; border-radius:14px; }
.operations-workspace .waste-photo img { width:100%; max-height:140px; object-fit:cover; border-radius:10px; }.operations-workspace .photo-preview img { max-height:150px; object-fit:contain; }.operations-workspace .file-input { border-style:dashed; background:var(--brand-50); }
.compost-workspace .compost-overview-grid { gap:16px; margin:0 0 20px; grid-template-columns:repeat(2,minmax(0,1fr)); }.compost-workspace .compost-overview-card { border:1px solid var(--line); border-radius:20px; background:var(--surface); padding:20px 24px; gap:8px; min-width:0; box-shadow:none; }.compost-workspace .compost-overview-card strong { color:var(--ink); font-size:22px; line-height:1.35; overflow-wrap:anywhere; }.compost-workspace .compost-overview-card > span { font-size:11px; color:var(--muted); }
.compost-workspace .automated-waste-panel { display:block; padding:16px; margin:0 0 20px; background:var(--brand-50); border:1px solid var(--brand-100); border-radius:14px; box-shadow:none; }.compost-workspace .automated-waste-icon { display:none; }.compost-workspace .automated-waste-status { font-size:10px; }.compost-workspace .automated-waste-panel h3 { font-size:14px; margin:10px 0 6px; }.compost-workspace .automated-waste-panel p { font-size:12px; line-height:1.7; margin:0; }.compost-range-list h3 { font-size:14px; margin:0 0 14px; color:var(--ink); }.compost-range-list > div { display:flex; justify-content:space-between; gap:16px; padding:12px 0; border-top:1px solid var(--line); font-size:12px; }.compost-range-list span { color:var(--muted); }.compost-workspace .alert-banner { margin:0 0 16px; padding:16px; border-radius:14px; }.compost-workspace .alert-title { font-size:15px; }.compost-workspace .alert-subtitle,.compost-workspace .alert-message { font-size:12px; }
@media(max-width:1100px) { .operations-columns { grid-template-columns:1fr; } }
@media(max-width:600px) { .operations-summary,.compost-workspace .compost-overview-grid { gap:8px; }.operations-stat { padding:14px 10px; flex-direction:column; align-items:flex-start; gap:10px; border-radius:16px; }.operations-symbol { width:36px; height:36px; font-size:21px; border-radius:10px; }.operations-stat strong { font-size:23px; }.operations-stat div > span { font-size:10px; }.operations-panel { padding:18px; }.compost-workspace .compost-overview-card { padding:14px 10px; border-radius:16px; }.compost-workspace .compost-overview-card strong { font-size:16px; }.compost-workspace .compost-overview-card > span { font-size:10px; }.operations-workspace .metrics { flex-direction:row; flex-wrap:wrap; }.operations-workspace .list-item-title { flex-wrap:wrap; } }

.collection-controls { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:18px 0 10px; }.collection-controls strong { font-size:13px; }.collection-controls p { font-size:11px; color:var(--muted); margin:5px 0; }
.collection-switch { display:flex; align-items:center; flex-shrink:0; width:48px; min-height:28px; height:28px; padding:3px; background:#a7b1ac; border:0; border-radius:30px; box-shadow:none; cursor:pointer; }.collection-switch > span { display:block; width:22px; height:22px; border-radius:50%; background:white; }.collection-switch.enabled { background:var(--brand-600); }.collection-switch.enabled > span { transform:translateX(20px); }.collection-switch:disabled { opacity:.5; }
.collection-schedule-link { background:var(--brand-50); color:var(--brand-700); border:1px solid var(--brand-100); border-radius:10px; width:100%; padding:12px; font-size:12px; box-shadow:none; cursor:pointer; margin-bottom:20px; }
.collection-history { margin-bottom:20px; }.collection-history h3 { font-size:14px; }.collection-history > div { display:flex; justify-content:space-between; gap:10px; padding:10px 0; border-bottom:1px solid var(--line); font-size:11px; color:var(--muted); }

.waste-workspace > .operations-columns { grid-template-columns:1fr; }
.fertilizer-inline-form { margin-top:14px; padding-top:14px; border-top:1px solid var(--line); }
.fertilizer-inline-form label { display:block; margin-bottom:8px; font-size:12px; color:var(--muted); }
.fertilizer-inline-fields { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
.fertilizer-inline-fields input { flex:1; min-width:130px; width:auto; }

/* Focused camera workspace. */
.dashboard .live-camera-panel { margin:0; padding:0; overflow:hidden; background:var(--surface); border:1px solid var(--line); border-radius:22px; box-shadow:0 8px 30px #24443508; }
.live-view-heading { display:flex; justify-content:space-between; align-items:center; gap:16px; padding:20px 24px; }.live-view-title { display:flex; align-items:center; gap:12px; }.live-view-icon { display:grid; place-items:center; width:44px; height:44px; background:var(--brand-50); color:var(--brand-600); border-radius:13px; flex-shrink:0; }.live-view-icon svg { width:24px; height:24px; }.live-view-title h2 { margin:0; font-size:18px; letter-spacing:-.025em; color:var(--ink); }.live-view-title p { margin:5px 0 0; color:var(--muted); font-size:12px; }
.live-view-status { display:flex; align-items:center; gap:7px; padding:7px 11px; border-radius:20px; background:#f0f2f1; color:#69756e; font-size:11px; font-weight:600; white-space:nowrap; }.live-view-status > span,.live-view-source-dot { width:7px; height:7px; border-radius:50%; background:#9ca8a0; }.live-view-status.active { color:var(--brand-700); background:var(--brand-50); }.live-view-status.active > span,.live-view-source-dot.active { background:var(--brand-600); }
.live-view-viewport { margin:0 16px; border-radius:16px; min-height:320px; aspect-ratio:16/8; max-height:65vh; background:radial-gradient(ellipse at center,#223c36 0%,#101e20 75%); }.live-view-viewport img { height:100%; max-height:65vh; width:100%; object-fit:contain; }.live-view-overlay { position:absolute; top:16px; left:16px; right:16px; display:flex; justify-content:space-between; align-items:center; gap:12px; pointer-events:none; }.live-view-overlay > span { background:#07141180; border:1px solid #ffffff12; color:#d6e4dd; padding:7px 10px; border-radius:8px; font-size:10px; font-weight:600; }.live-view-live { display:flex; align-items:center; gap:6px; letter-spacing:.1em; }.live-view-live > span { background:#52d291; width:6px; height:6px; border-radius:50%; }
.live-view-empty { gap:12px; }.live-view-empty-icon { width:68px; height:68px; display:grid; place-items:center; background:#ffffff09; border:1px solid #ffffff1a; border-radius:20px; color:#a4cdb8; margin-bottom:4px; }.live-view-empty-icon svg { width:32px; height:32px; }.live-view-empty strong { font-size:19px; font-weight:600; color:#edf5f0; }.live-view-empty p { margin:0; max-width:290px; color:#a2b7af; font-size:12px; line-height:1.7; }.live-view-start { display:flex; align-items:center; gap:18px; margin-top:6px; border:1px solid #ffffff18; border-radius:10px; background:var(--brand-600); color:white; font-size:12px; font-weight:600; padding:11px 17px; box-shadow:none; cursor:pointer; }
.live-view-toolbar { display:flex; justify-content:space-between; align-items:center; gap:16px; padding:18px 24px; }.live-view-source { display:flex; align-items:center; gap:10px; }.live-view-source strong { display:block; font-size:12px; font-weight:600; color:var(--ink); }.live-view-source div > span { display:block; font-size:10px; color:var(--muted); margin-top:4px; }.live-view-actions { display:flex; flex-wrap:wrap; gap:8px; }.live-view-button { display:inline-flex; align-items:center; justify-content:center; gap:7px; min-height:38px; padding:10px 13px; border:1px solid var(--line); border-radius:10px; background:var(--surface); color:var(--ink); font-size:11px; font-weight:600; box-shadow:none; cursor:pointer; }.live-view-button svg { width:15px; height:15px; }.live-view-button.primary { background:var(--brand-600); color:white; border-color:var(--brand-600); }.live-view-button.stop { color:#b04444; background:#fff6f5; border-color:#f4dcd8; }.live-view-button:hover,.live-view-start:hover { transform:none; box-shadow:none; }.live-view-button:disabled { opacity:.4; cursor:not-allowed; }.live-view-footnote { margin:0; padding:12px 24px; border-top:1px solid var(--line); color:var(--muted); font-size:10px; line-height:1.6; background:var(--brand-50); }.live-view-error { margin:0 16px 16px; padding:12px 16px; background:#fff1f1; color:#ab3434; border-radius:10px; font-size:12px; }
.live-camera-panel button:focus-visible { outline:3px solid var(--brand-500); outline-offset:3px; }
@media(max-width:640px) { .live-view-heading { padding:16px; align-items:flex-start; flex-wrap:wrap; gap:12px; }.live-view-title h2 { font-size:16px; }.live-view-status { margin-left:56px; }.live-view-viewport { margin:0 10px; aspect-ratio:auto; min-height:310px; }.live-view-toolbar { padding:16px; flex-direction:column; align-items:stretch; }.live-view-actions { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; }.live-view-button { font-size:10px; padding:9px 6px; }.live-view-button svg { width:13px; height:13px; }.live-view-footnote { padding:12px 16px; } }

.waste-report-toolbar { display:flex; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:18px; }
.new-waste-report { margin:0 0 20px; padding:16px; background:var(--brand-50); border:1px solid var(--line); border-radius:14px; }
.new-waste-report label { flex:1; min-width:170px; }.new-waste-report label input { display:block; width:100%; margin-top:8px; }.fertilizer-inline-form > .form-input { margin-bottom:12px; }

/* Waste reports: compact toolbar and readable record cards. */
.waste-report-header { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:18px; padding-bottom:20px; margin-bottom:18px; border-bottom:1px solid var(--line); }
.waste-report-heading h2 { display:flex; align-items:center; gap:10px; margin:0; font-size:18px; letter-spacing:-.025em; color:var(--ink); }.waste-report-heading h2 > span { padding:4px 8px; border-radius:8px; font-size:11px; font-weight:600; background:var(--brand-50); color:var(--brand-700); }.waste-report-heading p { font-size:12px; color:var(--muted); margin:6px 0 0; }
.waste-workspace .waste-report-toolbar { margin:0; gap:10px; }.waste-workspace .waste-report-toolbar .btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; min-height:36px; padding:9px 13px; text-transform:none; letter-spacing:0; font-size:12px; border-radius:9px; font-weight:600; box-shadow:none; }.waste-report-toolbar .btn-primary > span { font-size:18px; line-height:1; }.waste-export-actions { display:flex; gap:6px; }.waste-workspace .waste-export-actions .btn-secondary { background:var(--surface); color:var(--muted); border:1px solid var(--line); }.waste-export-actions svg { width:14px; height:14px; }.waste-report-toolbar .btn:disabled { opacity:.45; }
.waste-workspace .list { gap:12px; }.waste-workspace .list-item { padding:18px 20px; background:var(--surface); border:1px solid var(--line); border-radius:16px; }.waste-workspace .list-item:hover { border-color:var(--brand-100); }.waste-workspace .list-item-header { margin:0 0 16px; align-items:center; }.waste-workspace .list-item-title { display:flex; gap:12px; align-items:center; }.report-record-icon { display:grid; place-items:center; flex-shrink:0; width:40px; height:42px; border-radius:12px; background:var(--brand-50); color:var(--brand-600); }.report-record-icon svg { width:21px; height:21px; }.report-batch-heading > span { display:block; margin-bottom:4px; color:var(--muted); font-size:10px; text-transform:uppercase; letter-spacing:.08em; }.waste-workspace .report-batch-heading h3 { margin:0; font-size:15px; font-weight:700; overflow-wrap:anywhere; }.waste-workspace .timestamp { font-size:11px; color:var(--muted); }
.waste-workspace .list-item-content { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:14px; }.waste-workspace .metrics { display:flex; flex-wrap:wrap; gap:30px; margin:0; padding:0; }.waste-workspace .metric { min-width:0; }.waste-workspace .metric-label { display:block; margin-bottom:5px; color:var(--muted); font-size:11px; letter-spacing:0; text-transform:none; }.waste-workspace .metric-value { color:var(--ink); font-family:inherit; font-size:22px; font-weight:700; line-height:1.3; }.waste-workspace .list-item-actions { display:flex; justify-content:flex-end; gap:8px; padding:0; margin:0; border:0; }.waste-workspace .list-item-actions .btn-action { flex:0 0 auto; width:auto; min-width:0; padding:8px 12px; min-height:34px; font-size:11px; font-weight:600; border-radius:8px; box-shadow:none; text-transform:none; }.waste-workspace .btn-edit { color:var(--brand-700); background:var(--brand-50); border:1px solid var(--brand-100); }.waste-workspace .btn-delete { color:#bc4141; background:transparent; border:1px solid #f0d9d9; }.waste-workspace .btn-action:hover { transform:none; box-shadow:none; }.waste-workspace .fertilizer-inline-form,.waste-workspace .waste-photo { grid-column:1/-1; }.waste-workspace .fertilizer-inline-form { padding:16px; background:var(--brand-50); border:1px solid var(--brand-100); border-radius:12px; margin:0; }
@media(max-width:600px) { .waste-workspace .operations-history { padding:16px; }.waste-report-heading h2 { font-size:16px; }.waste-workspace .list-item { padding:16px; }.waste-workspace .list-item-content { grid-template-columns:1fr; }.waste-workspace .list-item-actions { justify-content:flex-start; }.waste-workspace .timestamp { font-size:10px; } }

.fertilizer-history-filters { display:flex; flex-wrap:wrap; align-items:flex-end; gap:12px; padding:16px; background:var(--brand-50); border-radius:14px; margin-bottom:12px; }
.fertilizer-history-filters label { display:grid; gap:7px; color:var(--muted); font-size:11px; font-weight:600; min-width:140px; }.fertilizer-history-filters select,.fertilizer-history-filters input { width:100%; padding:10px 12px; min-height:38px; border:1px solid var(--line); border-radius:9px; background:var(--surface); color:var(--ink); font:inherit; }.fertilizer-history-filters .history-search { margin-left:auto; flex:1; max-width:260px; }.history-range-summary { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin:0 0 16px; font-size:11px; color:var(--muted); }.history-range-summary strong { color:var(--brand-700); font-weight:600; }
.history-pagination { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding-top:18px; color:var(--muted); font-size:11px; }.history-pagination > div { display:flex; align-items:center; gap:12px; }.history-pagination button { padding:8px 12px; min-height:34px; border:1px solid var(--line); border-radius:8px; background:var(--surface); color:var(--ink); font-size:11px; box-shadow:none; cursor:pointer; }.history-pagination button:disabled { opacity:.4; cursor:default; }.history-filter-error { color:#b94141; font-size:12px; }
@media(max-width:600px) { .fertilizer-history-filters label { flex:1; min-width:120px; }.fertilizer-history-filters .history-search { max-width:none; margin:0; flex-basis:100%; } }

.mobile-workspace-bar { display:none; }
.tabs-drawer-close svg { width:20px; height:20px; }
@media(max-width:1023px) {
  .dashboard { width:100%; padding:0 14px 28px; gap:18px; }
  .tabs-rail { display:none; }
  .mobile-workspace-bar { display:flex; justify-content:space-between; align-items:center; gap:12px; min-height:48px; padding:0 0 12px; border-bottom:1px solid var(--line); }
  .mobile-workspace-menu { display:inline-flex; align-items:center; gap:9px; min-height:44px; padding:8px 12px; border:1px solid var(--line); border-radius:11px; color:var(--brand-700); background:var(--surface); font-size:13px; font-weight:600; box-shadow:none; }
  .mobile-workspace-menu svg { width:20px; height:20px; }.mobile-current-page { color:var(--muted); font-size:11px; }
  .tabs-backdrop { z-index:2000; backdrop-filter:blur(3px); }
  .tabs-drawer { z-index:2010; top:0; bottom:0; height:100dvh; max-height:100dvh; width:min(320px,calc(100vw - 44px)); padding:max(16px,env(safe-area-inset-top)) 0 max(16px,env(safe-area-inset-bottom)); border-radius:0 22px 22px 0; box-sizing:border-box; overflow:hidden; }
  .tabs-drawer-header { min-height:76px; padding:12px 18px 18px; flex-shrink:0; justify-content:space-between; }
  .tabs-drawer-close { display:grid; place-items:center; margin:0; width:44px; height:44px; min-height:44px; padding:0; flex-shrink:0; border:1px solid var(--line); background:var(--surface); color:var(--ink); border-radius:12px; box-shadow:none; }
  .tabs-drawer-body { display:flex; flex-direction:column; min-height:0; overflow-y:auto; padding:14px 12px; gap:6px; overscroll-behavior:contain; }
  .tabs-mobile-item { flex-shrink:0; min-height:52px; padding:14px; font-size:14px; }
  .workspace-heading { padding:0; gap:14px; }.workspace-heading h1 { font-size:27px; }.workspace-heading p { font-size:13px; line-height:1.6; }.workspace-heading .hero-kicker { font-size:9px; }
  .workspace-heading-actions { width:100%; justify-content:space-between; gap:8px; }.workspace-camera-button { min-height:42px; font-size:12px; padding:10px 13px; }.workspace-status { font-size:11px; padding:9px 11px; }
}
@media(prefers-reduced-motion:reduce) { .tabs-drawer { transition:none; } }
</style>

<style scoped>
.camera-viewport:fullscreen, .camera-viewport.expanded { background:#101e20; width:100vw; height:100dvh; max-height:none; margin:0; border-radius:0; }
.camera-viewport.expanded { position:fixed; inset:0; z-index:10000; }
.camera-viewport:fullscreen img, .camera-viewport.expanded img { width:100%; height:100%; max-height:none; object-fit:contain; }
.camera-viewport.expanded > button { position:absolute; bottom:16px; right:16px; z-index:2; }
</style>
