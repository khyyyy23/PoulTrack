<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { onValue, ref as databaseRef, runTransaction } from 'firebase/database'
import { auth, rtdb } from '../firebase/config'
import { servoIsBusy } from '../utils/servoController'
import { i18n } from '../i18n'

const props = defineProps({ wasteCollectionOnly: Boolean })
const motors = [
  { id: 'servo4', name: 'Curtain 1', unit: 'seconds', min: 1, max: 60, step: 1, value: 20 },
  { id: 'servo5', name: 'Curtain 2', unit: 'seconds', min: 1, max: 60, step: 1, value: 20 },
  { id: 'servo6', name: 'Curtain 3', unit: 'seconds', min: 1, max: 60, step: 1, value: 20 },
  { id: 'stepper2', name: 'Waste Collection', unit: 'meters', min: 0.1, max: 20, step: 0.1, value: 5 },
]
const visibleMotors = computed(() => motors.filter(motor =>
  (motor.id === 'stepper2') === props.wasteCollectionOnly
))
const directions = [
  { value: 'FORWARD', label: 'Forward' },
  { value: 'BACKWARD', label: 'Reverse' },
]
const values = reactive(Object.fromEntries(motors.map(motor => [motor.id, motor.value])))
const servoSeconds = ref(20)
const stepperSeconds = ref(50)
const states = ref({})
const connected = ref(false)
const loaded = ref(false)
const clockOffset = ref(null)
const sending = ref('')
const connectionError = ref('')
const commandError = ref('')
const ready = computed(() => connected.value && loaded.value && clockOffset.value !== null && !connectionError.value)
const tr = text => i18n.tr(text)
const isBusy = id => servoIsBusy(states.value[id])
const blocked = id => !ready.value || Boolean(sending.value) || isBusy(id) ||
  (id === 'allMotors' ? isBusy('stepper1') || motors.some(motor => isBusy(motor.id)) : isBusy('allMotors'))
const status = id => ({
  pending: 'Waiting for ESP32', running: 'Running', completed: 'Completed', error: 'Execution error',
})[states.value[id]?.status] || (ready.value ? 'Ready' : 'Status unavailable')

const subscriptions = []
function subscribe() {
  subscriptions.splice(0).forEach(stop => stop())
  connectionError.value = ''
  loaded.value = false
  connected.value = false
  clockOffset.value = null
  subscriptions.push(
    onValue(databaseRef(rtdb, 'motorControl'), snapshot => {
      states.value = snapshot.val() || {}
      loaded.value = true
    }, () => {
      loaded.value = false
      connectionError.value = 'Unable to read motor status. Check your Firebase permissions.'
    }),
    onValue(databaseRef(rtdb, '.info/connected'), snapshot => { connected.value = snapshot.val() === true }),
    onValue(databaseRef(rtdb, '.info/serverTimeOffset'), snapshot => { clockOffset.value = snapshot.val() }),
  )
}
onMounted(subscribe)
onUnmounted(() => subscriptions.forEach(stop => stop()))

async function send(event, id) {
  const user = auth.currentUser
  const direction = event.submitter?.value
  if (!user || blocked(id) || !directions.some(option => option.value === direction)) return

  const motor = motors.find(item => item.id === id)
  const payload = id === 'allMotors'
    ? { servoDurationMs: servoSeconds.value * 1000, stepperDurationMs: stepperSeconds.value * 1000 }
    : motor.unit === 'seconds'
      ? { durationMs: values[id] * 1000 }
      : { distanceMeters: values[id] }
  sending.value = id
  commandError.value = ''
  try {
    const request = {
      ...payload,
      command: 'RUN',
      direction,
      status: 'pending',
      requestId: crypto.randomUUID(),
      requestedBy: user.uid,
      requestedAt: Math.round(Date.now() + clockOffset.value),
    }
    const result = await runTransaction(databaseRef(rtdb, 'motorControl/' + id), current => {
      if (!connected.value || auth.currentUser?.uid !== user.uid || servoIsBusy(current)) return undefined
      return request
    }, { applyLocally: false })
    if (!result.committed) commandError.value = 'Command was not accepted. Check the connection and motor status.'
  } catch {
    commandError.value = 'Command was rejected. Check operator permissions and whether another motor command is active.'
  } finally {
    sending.value = ''
  }
}
</script>

<template>
  <section class="motor-section" aria-labelledby="additional-motors-heading">
    <header>
      <h2 id="additional-motors-heading">{{ tr(wasteCollectionOnly ? 'Waste Collection' : 'Additional Motor Controls') }}</h2>
      <span class="status" :class="{ ready }" role="status">{{ tr(ready ? 'Firebase connected' : 'Motor controls unavailable') }}</span>
    </header>
    <p v-if="connectionError" role="alert">{{ tr(connectionError) }}</p>
    <button v-if="connectionError" type="button" class="secondary" @click="subscribe">{{ tr('Retry connection') }}</button>
    <p v-if="commandError" role="alert">{{ tr(commandError) }}</p>
    <form v-if="!wasteCollectionOnly" class="motor-card" @submit.prevent="send($event, 'allMotors')">
      <div class="card-heading">
        <h3>{{ tr('Combined Motor Control') }}</h3>
        <span class="status" role="status">{{ tr(sending === 'allMotors' ? 'Sending command' : status('allMotors')) }}</span>
      </div>
      <div class="motor-grid">
        <label>{{ tr('Servo duration (seconds)') }}<input v-model.number="servoSeconds" type="number" min="1" max="60" step="1" required></label>
        <label>{{ tr('Stepper duration (seconds)') }}<input v-model.number="stepperSeconds" type="number" min="1" max="120" step="1" required></label>
      </div>
      <div class="buttons">
        <button v-for="direction in directions" :key="direction.value" type="submit" :value="direction.value" :disabled="blocked('allMotors')" :class="{ secondary: direction.value === 'BACKWARD' }">
          {{ tr(direction.value === 'FORWARD' ? 'Start all forward' : 'Start all reverse') }}
        </button>
      </div>
    </form>
    <div class="motor-grid">
      <form v-for="motor in visibleMotors" :key="motor.id" class="motor-card" @submit.prevent="send($event, motor.id)">
        <div class="card-heading">
          <h3 v-if="!wasteCollectionOnly">{{ tr(motor.name) }}</h3>
          <span class="status" role="status">{{ tr(sending === motor.id ? 'Sending command' : status(motor.id)) }}</span>
        </div>
        <label>{{ tr(motor.unit === 'seconds' ? 'Duration (seconds)' : 'Distance (meters)') }}
          <input v-model.number="values[motor.id]" type="number" :min="motor.min" :max="motor.max" :step="motor.step" required>
        </label>
        <div class="buttons">
          <button v-for="direction in directions" :key="direction.value" type="submit" :value="direction.value" :disabled="blocked(motor.id)" :class="{ secondary: direction.value === 'BACKWARD' }">
            {{ tr(direction.label) }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.motor-section { padding: clamp(18px, 4vw, 32px); margin-bottom: 24px; border: 1px solid var(--line); border-radius: 24px; background: var(--surface); }
header, .card-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
header { margin-bottom: 18px; }
h2, h3 { margin: 0; color: var(--ink); }
h2 { font-size: 20px; }
h3 { font-size: 15px; }
.motor-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 14px; }
.motor-card { display: grid; gap: 14px; padding: 16px; border: 1px solid var(--line); border-radius: 14px; }
.motor-section > .motor-card { margin-bottom: 14px; }
.status { padding: 5px 9px; border-radius: 20px; background: var(--brand-50); color: var(--muted); font-size: 12px; }
.status.ready { color: var(--brand-700); }
label { display: grid; gap: 6px; color: var(--muted); font-size: 13px; }
input { width: 100%; padding: 9px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--ink); }
.buttons { display: flex; flex-wrap: wrap; gap: 8px; }
button { padding: 9px 12px; border: 1px solid var(--brand-600); border-radius: 9px; background: var(--brand-600); color: white; font-weight: 600; cursor: pointer; }
button.secondary { border-color: var(--line); background: var(--surface); color: var(--ink); }
button:disabled { opacity: .55; cursor: not-allowed; }
[role=alert] { color: #b33a3a; }
</style>
