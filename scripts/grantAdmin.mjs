import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const [identifier] = process.argv.slice(2)
if (!identifier || process.argv.length !== 3) {
  console.error('Usage: node scripts/grantAdmin.mjs <existing-account-email-or-uid>')
  process.exitCode = 1
} else {
  try {
    const app = initializeApp({ credential: applicationDefault(), projectId: 'servo-ea61a' })
    const auth = getAuth(app)
    const account = await (identifier.includes('@') ? auth.getUserByEmail(identifier) : auth.getUser(identifier))
    if (account.disabled || !account.email || account.uid.startsWith('poultrack_') ||
        account.customClaims?.servoDevice === true || account.customClaims?.servoController === true) {
      throw new Error('Select an active account with an email address.')
    }
    await auth.setCustomUserClaims(account.uid, { ...account.customClaims, poultrackAdmin: true })
    const saved = await auth.getUser(account.uid)
    if (saved.customClaims?.poultrackAdmin !== true) throw new Error('The administrator claim could not be verified.')
    console.log('Administrator access verified for ' + saved.email + '. Sign out and back in to refresh the session.')
  } catch (error) {
    console.error('Administrator grant failed:', error.code || error.message)
    process.exitCode = 1
  }
}
