<script setup>
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { onIdTokenChanged } from 'firebase/auth'
import AuthPanel from './components/AuthPanel.vue'
import NotificationCenter from './components/NotificationCenter.vue'
import PoulTrackDashboard from './components/PoultryDashboard.vue'
import { authService } from './firebase/auth'
import { auth, emulatorDemo } from './firebase/config'
import { i18n } from './i18n'

const AdminConsole = defineAsyncComponent(() => import('./components/AdminConsole.vue'))
const user = ref(null)
const loading = ref(true)
const profileOpen = ref(false)
const isAdmin = ref(false)
const adminOpen = ref(false)
let unsubscribe
let sessionRevision = 0

const closeProfile = (event) => {
  if (!event.target.closest('.profile-menu')) profileOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', closeProfile)
  unsubscribe = onIdTokenChanged(auth, async currentUser => {
    const revision = ++sessionRevision
    if (user.value?.uid !== currentUser?.uid) {
      isAdmin.value = false
      adminOpen.value = false
    }
    user.value = currentUser
    const token = await currentUser?.getIdTokenResult().catch(() => null)
    if (revision !== sessionRevision) return
    isAdmin.value = token?.claims.poultrackAdmin === true
    if (!isAdmin.value) adminOpen.value = false
    loading.value = false
  })
})

onBeforeUnmount(() => {
  sessionRevision++
  unsubscribe?.()
  document.removeEventListener('click', closeProfile)
})

const handleSignOut = async () => {
  profileOpen.value = false
  await authService.signOut()
}
</script>

<template>
  <div class="app">
    <p v-if="emulatorDemo" class="emulator-label">Local demo · Sample accounts and farm data</p>
    <header class="topbar" v-if="user">
      <div class="brand">
        <img src="/logoo.png" :alt="i18n.tr('PoulTrack Logo')" class="logo" />
        <div>
          <h1>{{ i18n.tr("PoulTrack") }}</h1><p>{{ i18n.tr("Smart Farm Management") }}</p>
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

        <NotificationCenter />
        <div v-if="user" class="profile-menu">
          <button
            class="profile-button"
            type="button"
            :aria-label="i18n.tr('Open account information')"
            :aria-expanded="profileOpen"
            @click.stop="profileOpen = !profileOpen"
          >
            <span class="profile-icon" aria-hidden="true"></span>
          </button>

          <div v-if="profileOpen" class="profile-popover" @click.stop>
            <p class="profile-heading">{{ i18n.t('appTitle') }}</p>
            <p class="profile-name">{{ i18n.tr(user.displayName || 'User') }}</p>
            <p class="profile-email">{{ i18n.tr(user.email) }}</p>
            <button v-if="isAdmin" class="ghost admin-menu-button" type="button"
              @click="adminOpen = !adminOpen; profileOpen = false">
              {{ i18n.tr(adminOpen ? 'Farm dashboard' : 'Administration') }}
            </button>
            <button class="ghost" type="button" @click="handleSignOut">
              {{ i18n.t('signOut') }}
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="content" :class="{ 'content-auth': !user && !loading }">
      <div v-if="loading" class="loading">{{ i18n.t('checkingSession') }}</div>
      <AuthPanel v-else-if="!user" />
      <AdminConsole v-else-if="isAdmin && adminOpen" :key="user.uid" />
      <PoulTrackDashboard v-else />
    </main>
  </div>
</template>

<style scoped>
.emulator-label { margin: 0; padding: 6px 16px; color: #064e3b; background: #d1fae5; text-align: center; }
.app {
  min-height: 100vh;
  background: #f4f7f5;
  color: #0f172a;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px clamp(16px, 4vw, 48px);
  background: rgba(255, 255, 255, 0.92);
  border-bottom: 1px solid #e2e8f0;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  backdrop-filter: blur(16px);
  position: sticky;
  top: 0;
  z-index: 1000;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border-radius: 10px;
  background: #ecfdf5;
  padding: 3px;
  box-shadow: none;
}

.logo {
  font-size: 1.8rem;
}

h1 {
  margin: 0;
  font-size: 1.35rem;
  background: none;
  -webkit-background-clip: text;
  -webkit-text-fill-color: initial;
  background-clip: text;
  color: #172033;
  font-weight: 800;
}

.brand p {
  margin: 2px 0 0;
  color: #64748b;
  font-size: 0.78rem;
  font-weight: 500;
}

.actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.lang {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #64748b;
  font-size: .82rem;
  font-weight: 600;
}

.lang select {
  border: 1px solid #d7e0e5;
  border-radius: 8px;
  padding: 7px 10px;
  background: white;
  color: #334155;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.lang select:hover {
  border-color: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
}

.profile-menu {
  position: relative;
}

.profile-button {
  width: 42px;
  height: 42px;
  padding: 0;
  border: 1px solid #d7e0e5;
  border-radius: 50%;
  background: #f8fafc;
  color: #047857;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: none;
}

.profile-button:hover {
  background: #d1fae5;
  border-color: #10b981;
  transform: none;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.18);
}

.profile-icon {
  position: relative;
  width: 19px;
  height: 19px;
  border: 2px solid currentColor;
  border-radius: 50%;
}

.profile-icon::before {
  content: '';
  position: absolute;
  top: 3px;
  left: 5px;
  width: 5px;
  height: 5px;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

.profile-icon::after {
  content: '';
  position: absolute;
  bottom: 2px;
  left: 3px;
  width: 9px;
  height: 5px;
  border: 1.5px solid currentColor;
  border-radius: 8px 8px 5px 5px;
}

.profile-popover {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 30;
  width: min(280px, calc(100vw - 32px));
  padding: 18px;
  border: 1px solid rgba(16, 185, 129, 0.18);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 14px 36px rgba(15, 118, 110, 0.18);
}

.profile-heading,
.profile-name,
.profile-email {
  margin: 0;
}

.profile-heading {
  color: #047857;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.profile-name {
  margin-top: 8px;
  color: #064e3b;
  font-size: 1rem;
  font-weight: 700;
}

.profile-email {
  margin-top: 3px;
  margin-bottom: 16px;
  color: #64748b;
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

.profile-popover .ghost {
  width: 100%;
}

.admin-menu-button {
  margin-bottom: 8px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 16px;
  color: #059669;
  font-weight: 500;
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
  padding: clamp(22px, 4vw, 44px) clamp(12px, 3vw, 36px) 60px;
  display: flex;
  justify-content: center;
}

@media (max-width: 768px) {
  .topbar {
    min-height: 68px;
    padding: 10px 14px;
    gap: 8px;
  }

  .brand {
    min-width: 0;
    padding-right: 0;
  }

  .logo {
    width: 42px;
    height: 42px;
    flex: 0 0 auto;
  }

  h1 {
    font-size: 1.15rem;
  }

  .brand p {
    font-size: 0.78rem;
    line-height: 1.25;
  }

  .actions {
    flex: 0 0 auto;
    gap: 7px;
  }

  .lang {
    gap: 0;
    font-size: 0;
  }

  .lang select {
    min-width: 74px;
    min-height: 38px;
    padding: 6px 8px;
    font-size: .78rem;
  }

  .profile-popover {
    right: 0;
  }

  .content {
    padding: 16px 0 32px;
  }
}

.loading {
  color: #059669;
  font-weight: 600;
  font-size: 1.1rem;
}

@media (max-width: 480px) {
  .topbar {
    min-height: 62px;
    padding: 9px 10px;
  }

  .logo {
    width: 38px;
    height: 38px;
  }

  h1 {
    font-size: 1rem;
  }

  .brand p {
    display: none;
  }

  .lang select {
    min-width: 70px;
    min-height: 36px;
    padding: 5px 6px;
    font-size: .74rem;
  }

  .profile-button {
    width: 38px;
    height: 38px;
  }

  .profile-popover {
    right: -4px;
    width: min(280px, calc(100vw - 20px));
  }

  .content {
    padding-top: 12px;
  }

  .lang label {
    display: none;
  }

  .brand p {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .lang {
    font-size: .75rem;
  }

  .lang select {
    padding: 6px 7px;
  }
}

@media (prefers-color-scheme: dark) {
  .topbar {
    background: rgba(23, 34, 41, .94);
    border-color: #2b3b43;
  }

  h1 {
    color: #e5edf0;
  }

  .brand p,
  .lang {
    color: #9cafbb;
  }

  .lang select,
  .profile-button {
    background: #111c21;
    border-color: #2b3b43;
    color: #e5edf0;
  }

  .profile-popover {
    background: #172229;
    border-color: #2b3b43;
  }

  .profile-name {
    color: #e5edf0;
  }
}

.topbar { min-height:80px; }
.app { background:#f3f6f4; }
.content { padding-top:16px; }
@media(max-width:768px) { .topbar { min-height:72px; } }

@media(max-width:1023px) {
  .topbar { min-height:68px; padding:10px 14px; gap:10px; }
  .brand { gap:8px; min-width:0; }.brand .logo { width:36px; height:36px; padding:2px; flex-shrink:0; }.brand h1 { font-size:18px; white-space:nowrap; }.brand p { display:none; }
  .actions { gap:8px; }.lang { font-size:0; gap:0; }.lang select { min-width:74px; min-height:40px; padding:8px; font-size:12px; }.profile-button { width:40px; height:40px; min-height:40px; flex-shrink:0; }
  .content { padding:14px 0 max(24px,env(safe-area-inset-bottom)); min-width:0; }
  .content-auth { padding: max(16px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom)); min-height:100svh; align-items:center; box-sizing:border-box; }
}
@media(max-width:360px) { .topbar { padding:10px; gap:6px; }.brand h1 { font-size:16px; }.actions { gap:6px; }.brand .logo { width:32px; height:32px; } }
</style>
