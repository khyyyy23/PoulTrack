<template>
  <div class="auth-card">
    <div class="logo-container">
      <img src="/logoo.png" alt="PoulTrack Logo" class="logo" />
    </div>
    <h2>PoulTrack</h2>
    <p class="subtitle">Sign in or create your PoulTrack account.</p>

    <form @submit.prevent="handleSubmit">
      <div v-if="isSignUp" class="field">
        <label>{{ i18n.t('fullName') }}</label>
        <input v-model="fullName" type="text" placeholder="Juan Dela Cruz" />
      </div>

      <div class="field">
        <label>{{ i18n.t('email') }}</label>
        <input v-model="email" type="email" placeholder="name@farm.com" required />
      </div>

      <div class="field">
        <label>{{ i18n.t('password') }}</label>
        <input v-model="password" type="password" placeholder="password" required />
      </div>

      <button class="primary" type="submit" :disabled="loading">
        {{ loading ? i18n.t('pleaseWait') : (isSignUp ? i18n.t('signUp') : i18n.t('signIn')) }}
      </button>
    </form>

    <button class="link" @click="toggleMode" type="button">
      {{ isSignUp ? i18n.t('hasAccount') : i18n.t('noAccount') }}
    </button>

    <p v-if="error" class="error">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { authService } from '../firebase/auth'
import { i18n } from '../i18n'

const isSignUp = ref(false)
const loading = ref(false)
const error = ref('')

const fullName = ref('')
const email = ref('')
const password = ref('')

const toggleMode = () => {
  isSignUp.value = !isSignUp.value
  error.value = ''
}

const handleSubmit = async () => {
  error.value = ''
  loading.value = true

  try {
    if (isSignUp.value) {
      await authService.signUp(email.value, password.value, fullName.value)
    } else {
      await authService.signIn(email.value, password.value)
    }
  } catch (err) {
    error.value = err?.message || i18n.t('authFailed')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.auth-card {
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.98) 0%, rgba(236, 253, 245, 0.94) 55%, rgba(240, 253, 250, 0.98) 100%);
  backdrop-filter: blur(18px);
  border-radius: 28px;
  padding: 44px 40px;
  box-shadow: 0 18px 50px rgba(16, 185, 129, 0.12), 0 0 0 1px rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.12);
  width: min(100%, 440px);
  position: relative;
  overflow: hidden;
}

.auth-card::before {
  content: '';
  position: absolute;
  top: -50%;
  right: -20%;
  width: 300px;
  height: 300px;
  background: radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, transparent 70%);
  border-radius: 50%;
  pointer-events: none;
}

.auth-card::after {
  content: '';
  position: absolute;
  bottom: -30%;
  left: -10%;
  width: 250px;
  height: 250px;
  background: radial-gradient(circle, rgba(10, 179, 156, 0.08) 0%, transparent 70%);
  border-radius: 50%;
  pointer-events: none;
}

.logo-container {
  display: flex;
  justify-content: center;
  margin-bottom: 24px;
  position: relative;
  z-index: 1;
}

.logo {
  width: 128px;
  height: 128px;
  object-fit: contain;
  filter: drop-shadow(0 4px 12px rgba(16, 185, 129, 0.2));
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-8px); }
}

h2 {
  text-align: center;
  margin: 10px 0 6px;
  color: #059669;
  font-size: 1.9rem;
  font-weight: 800;
  position: relative;
  z-index: 1;
  letter-spacing: -0.4px;
}

.subtitle {
  margin: 0 0 18px;
  color: #6b7280;
  text-align: center;
  font-size: 0.92rem;
  line-height: 1.5;
  position: relative;
  z-index: 1;
}

.field {
  display: flex;
  flex-direction: column;
  margin: 16px 0;
  position: relative;
  z-index: 1;
}

label {
  font-size: 0.9rem;
  color: #059669;
  margin-bottom: 8px;
  text-align: left;
  font-weight: 600;
  letter-spacing: 0.3px;
}

input {
  padding: 13px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  font-size: 16px;
  background: rgba(255, 255, 255, 0.9);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  color: #1f2937;
  font-family: inherit;
  box-sizing: border-box;
}

input:focus {
  outline: none;
  border-color: #10b981;
  background: white;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.08), 0 0 0 1px rgba(16, 185, 129, 0.4);
}

input::placeholder {
  color: #d1d5db;
}

.primary {
  width: 100%;
  margin-top: 20px;
  padding: 14px 20px;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  border: none;
  border-radius: 12px;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  position: relative;
  z-index: 1;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.primary:hover:not(:disabled) {
  transform: translateY(-3px);
  box-shadow: 0 12px 32px rgba(16, 185, 129, 0.4);
}

.primary:active:not(:disabled) {
  transform: translateY(-1px);
}

.primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.link {
  margin-top: 14px;
  padding: 12px;
  background: none;
  border: 2px solid rgba(16, 185, 129, 0.2);
  color: #059669;
  cursor: pointer;
  font-weight: 600;
  border-radius: 10px;
  position: relative;
  z-index: 1;
  transition: all 0.3s ease;
  font-size: 0.95rem;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.link:hover {
  background: rgba(16, 185, 129, 0.1);
  border-color: #10b981;
  transform: translateY(-2px);
}

.error {
  margin-top: 14px;
  padding: 12px 16px;
  color: #991b1b;
  background: rgba(239, 68, 68, 0.1);
  border-left: 4px solid #ef4444;
  border-radius: 8px;
  position: relative;
  z-index: 1;
  font-weight: 500;
}

/* Mobile Responsive Styles */
@media (max-width: 425px) {
  .auth-card {
    width: 100%;
    padding: 28px 18px 24px;
    border-radius: 18px;
    max-width: 100%;
    box-shadow: 0 10px 28px rgba(16, 185, 129, 0.12), 0 0 0 1px rgba(16, 185, 129, 0.08);
  }

  .auth-card::before,
  .auth-card::after {
    display: none;
  }

  .logo-container {
    margin-bottom: 18px;
  }

  .logo {
    width: 92px;
    height: 92px;
    animation: none;
  }

  h2 {
    font-size: 1.5rem;
    margin: 8px 0 4px;
  }

  .subtitle {
    font-size: 0.82rem;
    margin-bottom: 14px;
  }

  .field {
    margin: 12px 0;
  }

  label {
    font-size: 0.75rem;
    margin-bottom: 5px;
  }

  input {
    font-size: 16px;
    padding: 11px 12px;
  }

  .primary {
    margin-top: 14px;
    padding: 12px 14px;
    font-size: 0.9rem;
  }

  .link {
    margin-top: 10px;
    padding: 11px 12px;
    font-size: 0.82rem;
  }

  .error {
    margin-top: 10px;
    padding: 10px 12px;
    font-size: 0.8rem;
  }
}

@media (max-width: 375px) {
  .auth-card {
    padding: 24px 16px 22px;
    border-radius: 16px;
    box-shadow: 0 8px 22px rgba(16, 185, 129, 0.1), 0 0 0 1px rgba(16, 185, 129, 0.06);
  }

  .logo-container {
    margin-bottom: 16px;
  }

  .logo {
    width: 82px;
    height: 82px;
  }

  h2 {
    font-size: 1.35rem;
    margin: 6px 0 4px;
  }

  .subtitle {
    font-size: 0.8rem;
    margin-bottom: 12px;
  }

  .field {
    margin: 10px 0;
  }

  label {
    font-size: 0.72rem;
    margin-bottom: 4px;
  }

  input {
    font-size: 16px;
    padding: 10px 12px;
    border-radius: 10px;
  }

  input::placeholder {
    font-size: 0.78rem;
  }

  .primary,
  .link {
    padding: 11px 12px;
    font-size: 0.8rem;
    border-radius: 10px;
  }

  .primary {
    margin-top: 12px;
    width: 100%;
  }

  .link {
    width: 100%;
    margin-top: 8px;
  }

  .error {
    margin-top: 8px;
    padding: 9px 12px;
    font-size: 0.8rem;
    border-left-width: 3px;
  }
}

@media (max-width: 320px) {
  .auth-card {
    padding: 20px 14px 18px;
    border-radius: 14px;
  }

  .logo-container {
    margin-bottom: 14px;
  }

  .logo {
    width: 72px;
    height: 72px;
  }

  h2 {
    font-size: 1.2rem;
  }

  .subtitle {
    font-size: 0.75rem;
    margin-bottom: 10px;
  }

  .field {
    margin: 8px 0;
  }

  label {
    font-size: 0.7rem;
  }

  input {
    padding: 10px 11px;
  }

  .primary,
  .link {
    font-size: 0.76rem;
    padding: 10px 11px;
  }

  .error {
    font-size: 0.74rem;
  }
}
</style>
