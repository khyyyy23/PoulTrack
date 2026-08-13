<template>
  <div class="firebase-demo">
    <h2>Firebase Database Example</h2>
    
    <!-- Add New Item -->
    <div class="form-section">
      <h3>Add Poultry Record</h3>
      <input v-model="newItem.name" placeholder="Poultry Name" />
      <input v-model="newItem.type" placeholder="Type (e.g., Chicken, Duck)" />
      <input v-model.number="newItem.quantity" type="number" placeholder="Quantity" />
      <button @click="addItem">Add Record</button>
    </div>

    <!-- Display Items -->
    <div class="items-section">
      <h3>Poultry Records</h3>
      <button @click="fetchItems">Refresh List</button>
      
      <div v-if="loading" class="loading">Loading...</div>
      
      <div v-else-if="items.length === 0" class="empty">
        No records yet. Add your first poultry record!
      </div>
      
      <div v-else class="items-list">
        <div v-for="item in items" :key="item.id" class="item-card">
          <div class="item-info">
            <strong>{{ item.name }}</strong>
            <p>Type: {{ item.type }}</p>
            <p>Quantity: {{ item.quantity }}</p>
            <small>Added: {{ formatDate(item.createdAt) }}</small>
          </div>
          <div class="item-actions">
            <button @click="updateItem(item.id)" class="btn-update">Update</button>
            <button @click="deleteItem(item.id)" class="btn-delete">Delete</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Status Messages -->
    <div v-if="message" :class="['message', messageType]">
      {{ message }}
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { dbService } from '../firebase/database'

const items = ref([])
const loading = ref(false)
const message = ref('')
const messageType = ref('success')

const newItem = ref({
  name: '',
  type: '',
  quantity: 0
})

// Fetch all items from Firebase
const fetchItems = async () => {
  loading.value = true
  const result = await dbService.getDocuments('poultry')
  
  if (result.success) {
    items.value = result.data
    showMessage('Records loaded successfully!', 'success')
  } else {
    showMessage('Error loading records: ' + result.error, 'error')
  }
  loading.value = false
}

// Add a new item
const addItem = async () => {
  if (!newItem.value.name || !newItem.value.type) {
    showMessage('Please fill in all fields', 'error')
    return
  }

  const result = await dbService.addDocument('poultry', newItem.value)
  
  if (result.success) {
    showMessage('Record added successfully!', 'success')
    newItem.value = { name: '', type: '', quantity: 0 }
    fetchItems()
  } else {
    showMessage('Error adding record: ' + result.error, 'error')
  }
}

// Update an item
const updateItem = async (id) => {
  const newQuantity = prompt('Enter new quantity:')
  if (newQuantity === null) return

  const result = await dbService.updateDocument('poultry', id, {
    quantity: parseInt(newQuantity)
  })
  
  if (result.success) {
    showMessage('Record updated successfully!', 'success')
    fetchItems()
  } else {
    showMessage('Error updating record: ' + result.error, 'error')
  }
}

// Delete an item
const deleteItem = async (id) => {
  if (!confirm('Are you sure you want to delete this record?')) return

  const result = await dbService.deleteDocument('poultry', id)
  
  if (result.success) {
    showMessage('Record deleted successfully!', 'success')
    fetchItems()
  } else {
    showMessage('Error deleting record: ' + result.error, 'error')
  }
}

// Show message helper
const showMessage = (msg, type) => {
  message.value = msg
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 3000)
}

// Format date
const formatDate = (dateString) => {
  if (!dateString) return 'N/A'
  return new Date(dateString).toLocaleString()
}

// Load items on component mount
onMounted(() => {
  fetchItems()
})
</script>

<style scoped>
.firebase-demo {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.form-section {
  background: #f5f5f5;
  padding: 20px;
  border-radius: 8px;
  margin-bottom: 30px;
}

.form-section input {
  margin: 5px;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  width: 200px;
}

.form-section button {
  margin: 5px;
  padding: 10px 20px;
  background: #42b983;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.form-section button:hover {
  background: #369970;
}

.items-section {
  margin-top: 20px;
}

.items-section > button {
  margin-bottom: 15px;
  padding: 10px 20px;
  background: #646cff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.items-list {
  display: grid;
  gap: 15px;
}

.item-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 15px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.item-info {
  flex: 1;
}

.item-info strong {
  font-size: 1.2em;
  color: #333;
}

.item-info p {
  margin: 5px 0;
  color: #666;
}

.item-info small {
  color: #999;
}

.item-actions {
  display: flex;
  gap: 10px;
}

.btn-update {
  padding: 8px 16px;
  background: #ffa500;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-delete {
  padding: 8px 16px;
  background: #ff4444;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.loading {
  text-align: center;
  padding: 20px;
  color: #666;
}

.empty {
  text-align: center;
  padding: 40px;
  color: #999;
  background: #f9f9f9;
  border-radius: 8px;
}

.message {
  position: fixed;
  bottom: 20px;
  right: 20px;
  padding: 15px 25px;
  border-radius: 4px;
  color: white;
  animation: slideIn 0.3s ease;
}

.message.success {
  background: #42b983;
}

.message.error {
  background: #ff4444;
}

@keyframes slideIn {
  from {
    transform: translateX(400px);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}
</style>
