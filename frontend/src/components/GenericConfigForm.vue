<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import Input from './ui/Input.vue'
import Button from './ui/Button.vue'
import { PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'

const props = defineProps<{
  initialData?: {
    name: string
    rawConfig: Record<string, string>
  } | null
}>()

const emit = defineEmits(['submit', 'cancel'])

const name = ref('')
const configPairs = ref<{ key: string, value: string }[]>([])

// Initialize or Reset
watch(() => props.initialData, (newVal) => {
  if (newVal) {
    name.value = newVal.name // Read-only in edit mode usually, but we control via disabled prop
    configPairs.value = Object.entries(newVal.rawConfig).map(([k, v]) => ({
      key: k,
      value: v
    })).sort((a, b) => a.key.localeCompare(b.key))
  } else {
    name.value = ''
    configPairs.value = [{ key: '', value: '' }]
  }
}, { immediate: true })

const addPair = () => {
  configPairs.value.push({ key: '', value: '' })
}

const removePair = (index: number) => {
  configPairs.value.splice(index, 1)
}

const handleSubmit = () => {
  if (!name.value) return

  const config: Record<string, string> = {}
  configPairs.value.forEach(pair => {
    if (pair.key.trim()) {
      config[pair.key.trim()] = pair.value
    }
  })

  emit('submit', { name: name.value, config })
}
</script>

<template>
  <form @submit.prevent="handleSubmit" class="space-y-6">
    <!-- Name Field -->
    <div class="space-y-2">
      <Input
        v-model="name"
        label="Config Name"
        placeholder="my-config"
        :disabled="!!props.initialData"
        required
      />
      <p class="text-xs text-gray-500">
        The name used to group these configuration keys (e.g. middleware name).
      </p>
    </div>

    <!-- Key-Value Pairs -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <label class="block text-sm font-medium text-gray-300">Configuration Keys</label>
        <Button size="sm" variant="ghost" type="button" @click="addPair">
          <PlusIcon class="w-4 h-4 mr-1" />
          Add Key
        </Button>
      </div>

      <div class="space-y-3 bg-[#0f1115] p-4 rounded-lg border border-gray-800 max-h-[60vh] overflow-y-auto">
        <div 
          v-for="(pair, index) in configPairs" 
          :key="index" 
          class="flex items-start space-x-2 group"
        >
          <div class="flex-grow grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Input
              v-model="pair.key"
              placeholder="Key (e.g. traefik/http/middlewares/...)"
              class="font-mono text-xs"
            />
            <Input
              v-model="pair.value"
              placeholder="Value"
              class="font-mono text-xs"
            />
          </div>
          <button 
            type="button"
            class="mt-2 text-gray-500 hover:text-red-400 focus:outline-none transition-colors"
            @click="removePair(index)"
            title="Remove key"
          >
            <TrashIcon class="w-5 h-5" />
          </button>
        </div>
        
        <div v-if="configPairs.length === 0" class="text-center text-gray-500 py-4 text-xs">
          No keys defined. Click "Add Key" to start.
        </div>
      </div>
    </div>

    <div class="flex justify-end space-x-3 pt-4 border-t border-gray-800">
      <Button variant="ghost" type="button" @click="emit('cancel')">
        Cancel
      </Button>
      <Button variant="primary" type="submit">
        Save Config
      </Button>
    </div>
  </form>
</template>
