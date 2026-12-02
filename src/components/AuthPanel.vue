<script setup>
import { computed, ref } from 'vue'
import { authService } from '../firebase/auth'
import { i18n } from '../i18n'

const isSignUp = ref(false)
const loading = ref(false)
const error = ref('')
const fullName = ref('')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const copy = computed(() => i18n.locale.value === 'tl' ? {
  title: isSignUp.value ? 'Gumawa ng account' : 'Maligayang pagbabalik',
  intro: isSignUp.value ? 'Simulan ang pamamahala ng iyong poultry farm.' : 'Mag-sign in para makita ang iyong farm.',
  tagline: 'Alagaan ang iyong farm. Bantayan ang bawat detalye.',
  description: 'Pagsubaybay, awtomasyon, at mga tala ng produksyon sa iisang workspace.',
  show: 'Ipakita ang password', hide: 'Itago ang password',
  features: ['Live na pagsubaybay', 'Awtomatikong operasyon', 'Mga ulat ng produksyon']
} : {
  title: isSignUp.value ? 'Create your account' : 'Welcome back',
  intro: isSignUp.value ? 'Start managing your poultry farm in one place.' : 'Sign in to your farm workspace.',
  tagline: 'Care for your farm. Keep every detail in view.',
  description: 'Monitoring, automation, and production records, together in one workspace.',
  show: 'Show password', hide: 'Hide password',
  features: ['Live monitoring', 'Farm automation', 'Production reports']
})
const setMode = (signUp) => {
  if (loading.value || isSignUp.value === signUp) return
  isSignUp.value = signUp
  error.value = ''
  showPassword.value = false
  password.value = ''
}
const handleSubmit = async () => {
  if (loading.value) return
  error.value = ''
  loading.value = true
  try {
    if (isSignUp.value) await authService.signUp(email.value.trim(), password.value, fullName.value.trim())
    else await authService.signIn(email.value.trim(), password.value)
  } catch (err) {
    error.value = err?.message || i18n.t('authFailed')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="auth-layout" :aria-label="i18n.tr('PoulTrack account access')">
    <aside class="auth-brand-panel">
      <div class="auth-brand"><img src="/logoo.png" :alt="i18n.tr('PoulTrack logo')" /><div><strong>{{ i18n.tr("PoulTrack") }}</strong><span>{{ i18n.tr("Smart Farm Management") }}</span></div></div>
      <div class="auth-brand-message"><span class="auth-eyebrow">{{ i18n.tr("YOUR FARM, CONNECTED") }}</span><h1>{{ i18n.tr(copy.tagline) }}</h1><p>{{ i18n.tr(copy.description) }}</p><div class="auth-features"><span v-for="feature in copy.features" :key="feature"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 4 4L19 6"/></svg>{{ i18n.tr(feature) }}</span></div></div>
      <span class="auth-brand-footer">{{ i18n.tr("PoulTrack · Poultry House Management") }}</span>
    </aside>
    <div class="auth-form-panel">
      <label class="auth-language-row"><span>{{ i18n.t('language') }}</span><select v-model="i18n.locale.value" :aria-label="i18n.t('language')"><option value="en">English</option><option value="tl">Tagalog</option></select></label>
      <div class="auth-mode-picker" :aria-label="i18n.tr('Account access options')">
        <button type="button" :class="{ active: !isSignUp }" :aria-pressed="!isSignUp" :disabled="loading" @click="setMode(false)">{{ i18n.t('signIn') }}</button>
        <button type="button" :class="{ active: isSignUp }" :aria-pressed="isSignUp" :disabled="loading" @click="setMode(true)">{{ i18n.t('signUp') }}</button>
      </div>
      <div class="auth-form-heading"><h2>{{ i18n.tr(copy.title) }}</h2><p>{{ i18n.tr(copy.intro) }}</p></div>
      <form @submit.prevent="handleSubmit" :aria-busy="loading">
        <div v-if="isSignUp" class="auth-field"><label for="auth-full-name">{{ i18n.t('fullName') }}</label><input id="auth-full-name" v-model="fullName" name="name" autocomplete="name" type="text" :placeholder="i18n.tr('Juan Dela Cruz')" required :disabled="loading" /></div>
        <div class="auth-field"><label for="auth-email">{{ i18n.t('email') }}</label><input id="auth-email" v-model="email" name="email" autocomplete="username" type="email" inputmode="email" autocapitalize="none" spellcheck="false" :placeholder="i18n.tr('name@farm.com')" required :disabled="loading" /></div>
        <div class="auth-field"><label for="auth-password">{{ i18n.t('password') }}</label><div class="auth-password-field"><input id="auth-password" v-model="password" name="password" :type="showPassword ? 'text' : 'password'" :autocomplete="isSignUp ? 'new-password' : 'current-password'" :placeholder="i18n.t('password')" :minlength="isSignUp ? 6 : undefined" required :disabled="loading" /><button type="button" class="auth-password-toggle" :aria-label="i18n.tr(showPassword ? copy.hide : copy.show)" :title="i18n.tr(showPassword ? copy.hide : copy.show)" :aria-pressed="showPassword" aria-controls="auth-password" :disabled="loading" @click="showPassword = !showPassword"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path v-if="showPassword" d="m3 3 18 18"/></svg></button></div></div>
        <p v-if="error" id="auth-error" class="auth-error" role="alert">{{ i18n.tr(error) }}</p>
        <button class="auth-submit" type="submit" :disabled="loading"><span v-if="loading" class="auth-spinner" aria-hidden="true"></span>{{ i18n.tr(loading ? i18n.t('pleaseWait') : isSignUp ? i18n.t('signUp') : i18n.t('signIn')) }}<span v-if="!loading" aria-hidden="true">&rarr;</span></button>
      </form>
      <button class="auth-mode-link" type="button" :disabled="loading" @click="setMode(!isSignUp)">{{ i18n.tr(isSignUp ? i18n.t('hasAccount') : i18n.t('noAccount')) }}</button>
    </div>
  </section>
</template>

<style scoped>
.auth-layout { display:grid; grid-template-columns:1fr 1fr; width:min(900px,100%); margin:clamp(8px,5vh,48px) auto; border:1px solid var(--line); border-radius:28px; overflow:hidden; background:var(--surface); box-shadow:0 24px 70px #183c2810; }
.auth-brand-panel { position:relative; display:flex; flex-direction:column; gap:36px; justify-content:space-between; padding:36px; color:#eff8f3; background:radial-gradient(ellipse at 100% 100%,#5b8a5c66,transparent 65%),linear-gradient(150deg,#163e35,#2b6652); overflow:hidden; }.auth-brand { display:flex; align-items:center; gap:12px; }.auth-brand img { width:48px; height:48px; object-fit:contain; border-radius:50%; background:#ffffff12; padding:4px; }.auth-brand strong { display:block; font-size:22px; font-weight:800; letter-spacing:-.03em; }.auth-brand div > span { display:block; margin-top:3px; color:#c1d9ce; font-size:10px; }.auth-brand-message { padding:14px 0; }.auth-eyebrow { color:#a0cfb5; letter-spacing:.14em; font-size:9px; font-weight:700; }.auth-brand-message h1 { margin:16px 0; font-size:clamp(1.8rem,3vw,2.4rem); line-height:1.2; letter-spacing:-.04em; font-weight:700; color:#f1f8f3; }.auth-brand-message p { color:#c1d6cb; line-height:1.8; font-size:12px; max-width:290px; margin:0; }.auth-features { display:grid; gap:12px; margin-top:27px; }.auth-features > span { display:flex; align-items:center; gap:9px; font-size:11px; color:#d9eade; }.auth-features svg { width:17px; height:17px; padding:2px; border-radius:50%; background:#ffffff12; color:#abdab8; }.auth-brand-footer { font-size:9px; color:#a3c2b2; }
.auth-form-panel { padding:36px 38px; display:flex; flex-direction:column; justify-content:center; }.auth-mode-picker { display:grid; grid-template-columns:1fr 1fr; gap:4px; padding:4px; background:var(--brand-50); border:1px solid var(--line); border-radius:12px; margin-bottom:28px; }.auth-mode-picker button { border:0; border-radius:8px; padding:9px 8px; min-height:36px; color:var(--muted); background:transparent; font-size:12px; font-weight:600; box-shadow:none; cursor:pointer; }.auth-mode-picker button.active { color:var(--brand-700); background:var(--surface); box-shadow:0 2px 6px #173c2910; }.auth-form-heading h2 { margin:0; color:var(--ink); font-size:26px; letter-spacing:-.035em; font-weight:750; }.auth-form-heading p { margin:8px 0 24px; color:var(--muted); font-size:12px; line-height:1.7; }form { display:grid; gap:18px; }.auth-field { display:grid; gap:8px; min-width:0; }.auth-field label { font-size:12px; font-weight:600; color:var(--ink); }.auth-field input { width:100%; min-width:0; min-height:46px; padding:12px 14px; color:var(--ink); background:var(--surface); border:1px solid var(--line); border-radius:11px; font:inherit; font-size:13px; transition:border-color .15s,box-shadow .15s; }.auth-field input::placeholder { color:var(--muted); opacity:.65; }.auth-field input:focus { outline:none; border-color:var(--brand-500); box-shadow:0 0 0 3px color-mix(in srgb,var(--brand-500) 14%,transparent); }.auth-password-field { position:relative; }.auth-password-field input { padding-right:50px; }.auth-password-toggle { position:absolute; top:3px; right:4px; width:40px; height:40px; min-height:40px; display:grid; place-items:center; padding:0; border:0; border-radius:8px; background:transparent; color:var(--muted); box-shadow:none; cursor:pointer; }.auth-password-toggle svg { width:20px; height:20px; }.auth-password-toggle:hover { color:var(--brand-700); background:var(--brand-50); }
.auth-submit { display:flex; align-items:center; justify-content:center; gap:10px; min-height:46px; margin-top:4px; padding:12px 18px; background:var(--brand-600); color:white; border:0; border-radius:11px; font-size:13px; font-weight:700; box-shadow:0 5px 14px #05966915; cursor:pointer; }.auth-submit > span:last-child:not(.auth-spinner) { margin-left:auto; }.auth-submit:hover:not(:disabled) { background:var(--brand-700); }.auth-submit:disabled { opacity:.65; cursor:wait; }.auth-mode-link { padding:0; margin-top:22px; border:0; background:transparent; color:var(--brand-700); font-size:11px; line-height:1.8; box-shadow:none; cursor:pointer; }.auth-layout button:hover { transform:none; }.auth-layout button:focus-visible { outline:3px solid var(--brand-500); outline-offset:2px; }.auth-layout button:disabled { cursor:default; }.auth-error { padding:12px; margin:0; border:1px solid #e9bebe; border-radius:10px; color:#b13a3a; background:#fff4f4; font-size:12px; line-height:1.7; overflow-wrap:anywhere; }.auth-spinner { width:15px; height:15px; border:2px solid #ffffff55; border-top-color:white; border-radius:50%; animation:auth-spin .8s linear infinite; }@keyframes auth-spin { to { transform:rotate(360deg); } }
@media(max-width:700px) { .auth-layout { grid-template-columns:1fr; max-width:450px; margin:8px auto; border-radius:22px; }.auth-brand-panel { padding:22px 26px; gap:0; }.auth-brand-message,.auth-brand-footer { display:none; }.auth-brand img { width:42px; height:42px; }.auth-brand strong { font-size:20px; }.auth-form-panel { padding:26px; }.auth-mode-picker { margin-bottom:23px; } }
@media(max-width:400px) { .auth-form-panel { padding:24px 20px; }.auth-form-heading h2 { font-size:24px; } }
@media(prefers-reduced-motion:reduce) { .auth-spinner { animation:none; }.auth-field input { transition:none; } }

@media(max-width:700px) {
  .auth-layout { margin:0 auto; width:100%; min-width:0; border-radius:24px; box-shadow:0 14px 44px #183c2810; }
  .auth-brand-panel { padding:24px; background:linear-gradient(125deg,#163e35,#2f6c54); }
  .auth-brand { gap:12px; }.auth-brand img { width:46px; height:46px; }.auth-brand strong { font-size:24px; }.auth-brand div > span { font-size:11px; margin-top:4px; }
  .auth-form-panel { padding:24px; }.auth-mode-picker { margin-bottom:26px; padding:5px; border-radius:13px; }.auth-mode-picker button { min-height:42px; padding:10px; font-size:14px; }
  .auth-form-heading h2 { font-size:28px; line-height:1.2; }.auth-form-heading p { font-size:14px; margin:10px 0 24px; }form { gap:20px; }.auth-field { gap:9px; }.auth-field label { font-size:14px; }.auth-field input { font-size:16px; min-height:50px; padding:13px 14px; border-radius:12px; }.auth-password-field input { padding-right:54px; }.auth-password-toggle { top:3px; right:3px; width:44px; height:44px; min-height:44px; }.auth-submit { min-height:50px; font-size:15px; margin-top:2px; }.auth-mode-link { font-size:13px; padding:8px 0; margin-top:18px; min-height:44px; }.auth-error { font-size:13px; }
}
@media(max-width:360px) { .auth-brand-panel,.auth-form-panel { padding:20px; }.auth-form-heading h2 { font-size:26px; } }
.auth-language-row { display:flex; align-items:center; justify-content:flex-end; gap:8px; margin-bottom:16px; color:var(--muted); font-size:11px; }.auth-language-row select { padding:7px 9px; min-height:34px; font-size:12px; border:1px solid var(--line); border-radius:8px; background:var(--surface); color:var(--ink); }
@media(max-width:700px) { .auth-language-row { font-size:12px; margin-bottom:16px; }.auth-language-row select { min-height:40px; font-size:14px; } }
</style>
