import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from './config'

export const storageService = {
  async uploadFile(file, path) {
    try {
      const timestamp = Date.now()
      const fileName = `${timestamp}_${file.name.replace(/\s/g, '_')}`
      const fileRef = storageRef(storage, `${path}/${fileName}`)
      
      // Upload with metadata
      const snapshot = await uploadBytes(fileRef, file, {
        contentType: file.type,
        cacheControl: 'public,max-age=31536000'
      })
      
      const downloadURL = await getDownloadURL(snapshot.ref)
      
      return {
        success: true,
        url: downloadURL,
        path: snapshot.ref.fullPath
      }
    } catch (error) {
      console.error('Upload error:', error)
      return {
        success: false,
        error: error.message
      }
    }
  },

  async uploadWastePhoto(file) {
    return this.uploadFile(file, 'waste-photos')
  },

  async deleteFile(filePath) {
    try {
      if (!filePath) return { success: true }
      
      const fileRef = storageRef(storage, filePath)
      await deleteObject(fileRef)
      
      return { success: true }
    } catch (error) {
      console.error('Delete error:', error)
      return {
        success: false,
        error: error.message
      }
    }
  }
}
