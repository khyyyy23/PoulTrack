import { db, rtdb } from './config'
import { auth } from './config'
import { ref as rtdbRef, set as rtdbSet, push as rtdbPush, onValue as rtdbOnValue, update as rtdbUpdate, remove as rtdbRemove, get as rtdbGet } from 'firebase/database'

const getCurrentUserUid = () => auth.currentUser?.uid || ''

const userPath = (p) => {
  const uid = getCurrentUserUid()
  if (!uid) return p
  if (!p) return `users/${uid}`
  // if path already starts with users/, assume explicit
  if (p.startsWith('users/')) return p
  // prefix collection with users/{uid}
  return `users/${uid}/${p}`
}

// Database service for Firestore operations
export const dbService = {
  // Compatibility CRUD methods (use Realtime Database under the hood)
  // Add a new item under a path (collectionName -> path)
  async addDocument(collectionName, data) {
    try {
      const ownerUid = getCurrentUserUid()
      const newRef = await rtdbPush(rtdbRef(rtdb, userPath(collectionName)))
      await rtdbSet(newRef, {
        ...data,
        ownerUid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      return { success: true, id: newRef.key }
    } catch (error) {
      console.error('Error adding document (RTDB):', error)
      return { success: false, error: error.message }
    }
  },

  // Get all items from a path
  async getDocuments(collectionName, conditions = null) {
    try {
      const ownerUid = getCurrentUserUid()

      if (!ownerUid) {
        return { success: true, data: [] }
      }

      const snap = await rtdbGet(rtdbRef(rtdb, userPath(collectionName)))
      const val = snap.val()
      if (!val) return { success: true, data: [] }
      const documents = Object.keys(val).map((k) => ({ id: k, ...val[k] }))
      // basic owner filtering to mirror previous Firestore behavior
      const filtered = documents.filter((d) => d.ownerUid === ownerUid)
      return { success: true, data: filtered }
    } catch (error) {
      console.error('Error getting documents (RTDB):', error)
      return { success: false, error: error.message }
    }
  },

  // Get a single item by ID
  async getDocument(collectionName, documentId) {
    try {
      const snap = await rtdbGet(rtdbRef(rtdb, userPath(`${collectionName}/${documentId}`)))
      const val = snap.val()
      if (val) {
        return { success: true, data: { id: documentId, ...val } }
      } else {
        return { success: false, error: 'Document not found' }
      }
    } catch (error) {
      console.error('Error getting document (RTDB):', error)
      return { success: false, error: error.message }
    }
  },

  // Update an item by ID
  async updateDocument(collectionName, documentId, data) {
    try {
      await rtdbUpdate(rtdbRef(rtdb, userPath(`${collectionName}/${documentId}`)), {
        ...data,
        ownerUid: getCurrentUserUid(),
        updatedAt: new Date().toISOString()
      })
      return { success: true }
    } catch (error) {
      console.error('Error updating document (RTDB):', error)
      return { success: false, error: error.message }
    }
  },

  // Delete an item by ID
  async deleteDocument(collectionName, documentId) {
    try {
      await rtdbRemove(rtdbRef(rtdb, userPath(`${collectionName}/${documentId}`)))
      return { success: true }
    } catch (error) {
      console.error('Error deleting document (RTDB):', error)
      return { success: false, error: error.message }
    }
  },
  
  // --- Realtime Database helpers (for IoT / streaming data) ---
  // Push a new node under a path and return the generated key
  async pushRealtime(path, data) {
    try {
      const ownerUid = getCurrentUserUid()
      const newRef = rtdbPush(rtdbRef(rtdb, userPath(path)))
      await rtdbSet(newRef, {
        ...data,
        ownerUid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      return { success: true, key: newRef.key }
    } catch (error) {
      console.error('Error pushing realtime data:', error)
      return { success: false, error: error.message }
    }
  },

  // Write (set) data at a specific path (overwrites)
  async writeRealtime(path, data) {
    try {
      const ownerUid = getCurrentUserUid()
      await rtdbSet(rtdbRef(rtdb, userPath(path)), {
        ...data,
        ownerUid,
        updatedAt: new Date().toISOString()
      })
      return { success: true }
    } catch (error) {
      console.error('Error writing realtime data:', error)
      return { success: false, error: error.message }
    }
  },

  // Update partial data at a path
  async updateRealtime(path, data) {
    try {
      await rtdbUpdate(rtdbRef(rtdb, userPath(path)), {
        ...data,
        updatedAt: new Date().toISOString()
      })
      return { success: true }
    } catch (error) {
      console.error('Error updating realtime data:', error)
      return { success: false, error: error.message }
    }
  },

  // Remove data at a path
  async removeRealtime(path) {
    try {
      await rtdbRemove(rtdbRef(rtdb, userPath(path)))
      return { success: true }
    } catch (error) {
      console.error('Error removing realtime data:', error)
      return { success: false, error: error.message }
    }
  },

  // Subscribe to realtime updates at a path. Returns an unsubscribe function.
  subscribeToRealtime(path, callback, onError) {
    try {
      const listener = rtdbOnValue(rtdbRef(rtdb, userPath(path)), (snapshot) => {
        callback(snapshot.val())
      }, (error) => {
        console.error(`Error reading realtime path "${path}":`, error)
        if (onError) onError(error)
      })
      // rtdbOnValue returns an unsubscribe function
      return () => listener()
    } catch (error) {
      console.error('Error subscribing to realtime path:', error)
      return () => {}
    }
  }
}

// (Firestore query helpers removed — using Realtime Database now)
