<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import AuthPanel from './components/AuthPanel.vue'
import PoulTrackDashboard from './components/PoultryDashboard.vue'
import { authService } from './firebase/auth'
import { i18n } from './i18n'

const user = ref(null)
const loading = ref(true)
let stopAuthListener = null
const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 0)

const isMobileHeader = () => viewportWidth.value <= 640

const updateViewportWidth = () => {
  viewportWidth.value = window.innerWidth
}

onMounted(() => {
  updateViewportWidth()
  window.addEventListener('resize', updateViewportWidth)

  stopAuthListener = authService.onAuthStateChanged((currentUser) => {
    user.value = currentUser
    loading.value = false
  })
})

const handleSignOut = async () => {
  await authService.signOut()
}

const toggleDashboardTabs = () => {
  window.dispatchEvent(new CustomEvent('toggle-dashboard-tabs'))
}

onUnmounted(() => {
  window.removeEventListener('resize', updateViewportWidth)
  if (typeof stopAuthListener === 'function') {
    stopAuthListener()
  }
})
</script>

<template>
  <div class="app">
    <header class="topbar" v-if="user">
      <div class="brand">
        <button v-if="isMobileHeader()" class="brand-menu" type="button" aria-label="Toggle navigation menu" @click="toggleDashboardTabs">
          <span></span>
          <span></span>
          <span></span>
        </button>
        <img src="/logoo.png" alt="PoulTrack Logo" class="logo" />
        <div class="brand-text">
          <h1>{{ i18n.t('appTitle') }}</h1>
          <p>{{ i18n.t('appSubtitle') }}</p>
        </div>
      </div>

      <div class="actions">
        <label class="lang">
          {{ i18n.t('language') }}
          <select v-model="i18n.locale.value">
            <option value="en">{{ i18n.t('english') }}</option>
            <option value="tl">{{ i18n.t('tagalog') }}</option>
          </select>
        </label>

        <div v-if="user" class="user-info">
          <span>{{ user.displayName || user.email }}</span>
          <button class="ghost" @click="handleSignOut">
            {{ i18n.t('signOut') }}
          </button>
        </div>
      </div>
    </header>

    <main class="content">
      <div v-if="loading" class="loading">{{ i18n.t('checkingSession') }}</div>
      <AuthPanel v-else-if="!user" />
      <PoulTrackDashboard v-else />
    </main>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 50%, #f0fdfa 100%);
  color: #0f172a;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0px 20px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(240, 253, 250, 0.98) 100%);
  border-bottom: 2px solid rgba(16, 185, 129, 0.1);
  gap: 10px;
  box-shadow: 0 4px 20px rgba(16, 185, 129, 0.08);
  backdrop-filter: blur(10px);
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  width: 100%;
  box-sizing: border-box;
  z-index: 100;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-menu {
  display: none;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 4px;
  width: 42px;
  height: 42px;
  border: 2px solid rgba(16, 185, 129, 0.14);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.92);
  color: #059669;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
  flex: 0 0 auto;
}

.brand-menu span {
  display: block;
  width: 18px;
  height: 2px;
  border-radius: 999px;
  background: currentColor;
}

.brand-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  text-align: left;
}

.logo {
  width: 120px;
  height: 120px;
  object-fit: contain;
  filter: drop-shadow(0 4px 12px rgba(16, 185, 129, 0.2));
}

.logo {
  font-size: 1.8rem;
}

h1 {
  margin: 0;
  font-size: 1.35rem;
  background: linear-gradient(135deg, #059669, #10b981);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-weight: 700;
}

.brand p {
  margin: 2px 0 0;
  color: #10b981;
  font-size: 0.9rem;
  font-weight: 500;
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
  justify-content: flex-end;
}

.lang {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 6px;
  color: #059669;
  font-weight: 500;
}

.lang select {
  border: 2px solid rgba(16, 185, 129, 0.2);
  border-radius: 8px;
  padding: 6px 12px;
  background: white;
  color: #059669;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.lang select:hover {
  border-color: #10b981;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.1);
}

.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #059669;
  font-weight: 500;
}

.user-info span {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ghost {
  border: 2px solid rgba(16, 185, 129, 0.3);
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.05), rgba(16, 185, 129, 0.02));
  padding: 8px 16px;
  border-radius: 8px;
  cursor: pointer;
  color: #059669;
  font-weight: 600;
  transition: all 0.2s ease;
}

.ghost:hover {
  background: rgba(16, 185, 129, 0.1);
  border-color: #10b981;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.15);
}

.content {
  padding: 180px 26px 60px;
  display: flex;
  justify-content: center;
}

.loading {
  color: #059669;
  font-weight: 600;
  font-size: 1.1rem;
}

/* Mobile Responsive Styles */
@media (max-width: 768px) {
  .topbar {
    flex-wrap: wrap;
    padding: 12px 14px;
    gap: 10px;
  }

  .brand {
    gap: 8px;
    width: 100%;
    min-width: 0;
  }

  .brand-menu {
    display: inline-flex;
  }

  .logo {
    width: 50px;
    height: 50px;
  }

  h1 {
    font-size: 1rem;
  }

  .brand p {
    font-size: 0.7rem;
  }

  .actions {
    width: 100%;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px;
    align-items: center;
  }

  .lang {
    gap: 4px;
    font-size: 0.85rem;
    white-space: nowrap;
  }

  .lang select {
    font-size: 0.85rem;
    padding: 4px 8px;
  }

  .user-info {
    gap: 8px;
    font-size: 0.85rem;
    width: 100%;
    justify-content: flex-end;
    flex-wrap: wrap;
  }

  .ghost {
    padding: 6px 10px;
    font-size: 0.8rem;
    border-radius: 999px;
    min-height: 34px;
    line-height: 1;
  }

  .content {
    padding: 140px 16px 40px;
  }
}

@media (max-width: 480px) {
  .topbar {
    flex-direction: column;
    align-items: stretch;
    padding: 12px 12px 10px;
  }

  .brand {
    width: 100%;
    justify-content: flex-start;
  }

  .brand-menu {
    display: inline-flex;
  }

  .logo {
    width: 45px;
    height: 45px;
  }

  h1 {
    font-size: 0.95rem;
  }

  .actions {
    width: 100%;
    grid-template-columns: 1fr;
  }

  .lang,
  .user-info {
    width: 100%;
    font-size: 0.8rem;
    justify-content: space-between;
  }

  .ghost {
    width: auto;
    min-width: 96px;
    padding: 6px 10px;
    font-size: 0.75rem;
  }

  .content {
    padding: 130px 10px 28px;
  }
}
</style>
