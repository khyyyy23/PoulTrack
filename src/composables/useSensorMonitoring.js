import {computed,onBeforeUnmount,onMounted,reactive,ref,watch} from 'vue'
import {onValue,ref as databaseRef} from 'firebase/database'
import {auth,rtdb} from '../firebase/config'
import {normalizeSensorData,sensorAvailabilityInterval,sensorFreshness} from '../utils/sensorData'

// Monitoring only: this module never writes commands or imports the servo service.
export const useSensorMonitoring = () => {
  const state = reactive({reading:null,loading:true,connected:false,error:''})
  const now = ref(Date.now())
  const observedMs = ref(0)
  const onlineMs = ref(0)
  let observedAt = now.value
  let previousReading = null
  let previouslyConnected = false
  const sampleAvailability = () => {
    const sampledAt = Date.now()
    const interval = sensorAvailabilityInterval(previousReading, previouslyConnected, observedAt, sampledAt)
    if (interval) {
      observedMs.value += interval.observedMs
      onlineMs.value += interval.onlineMs
    }
    observedAt = sampledAt
    previousReading = state.reading
    previouslyConnected = state.connected && !state.error && !state.loading
  }
  watch(() => [state.reading, state.connected, state.error, state.loading], sampleAvailability, { flush: 'sync' })
  const availability = computed(() => observedMs.value ? onlineMs.value / observedMs.value * 100 : null)
  let stopReading,stopConnection,timer
  const fail = error => {
    state.loading = false
    state.error = ['PERMISSION_DENIED','permission-denied'].includes(error?.code)
      ? 'Sensor access denied. Authorize your user in the sensorData database rules.'
      : 'Sensor readings are unavailable. Check your connection and retry.'
  }
  const connect = () => {
    stopReading?.(); stopConnection?.()
    state.loading = true; state.error = ''; state.connected = false
    if (!auth.currentUser) { fail(); return }
    stopConnection = onValue(databaseRef(rtdb,'.info/connected'),snapshot => {
      state.connected = snapshot.val() === true
    },fail)
    stopReading = onValue(databaseRef(rtdb,'sensorData'),snapshot => {
      state.reading = normalizeSensorData(snapshot.val())
      state.loading = false; state.error = ''; now.value = Date.now()
    },fail)
  }
  const freshness = computed(() => state.error ? 'unavailable' : sensorFreshness(state.reading,state.connected,now.value))
  const recent = computed(() => freshness.value === 'recent')
  onMounted(() => { connect(); timer = window.setInterval(() => { now.value = Date.now(); sampleAvailability() },5000) })
  onBeforeUnmount(() => { stopReading?.(); stopConnection?.(); window.clearInterval(timer) })
  return {state,freshness,recent,connect,availability}
}
