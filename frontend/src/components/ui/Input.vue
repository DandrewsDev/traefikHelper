<script setup lang="ts">
import { computed } from 'vue'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ''
  },
  label: {
    type: String,
    default: ''
  },
  type: {
    type: String,
    default: 'text'
  },
  placeholder: {
    type: String,
    default: ''
  },
  error: {
    type: String,
    default: ''
  },
  clearable: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const hasNativePicker = computed(() => {
  return ['date', 'datetime-local', 'month', 'week', 'time'].includes(props.type)
})
</script>

<template>
  <div class="w-full">
    <label v-if="label" class="block text-xs font-medium text-gray-400 mb-1.5 ml-1">
      {{ label }}
    </label>
    <div class="relative group">
      <input
        :type="type"
        :value="modelValue"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @change="$emit('change', ($event.target as HTMLInputElement).value)"
        :placeholder="placeholder"
        class="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        :class="{ 
            'border-red-500 focus:ring-red-500/50 focus:border-red-500': error,
            'pr-10': ($slots.icon || (clearable && modelValue)) && !hasNativePicker,
            'pr-16': ($slots.icon || (clearable && modelValue)) && hasNativePicker
        }"
      />
      
      <!-- Icon Slot -->
      <div v-if="$slots.icon && !(clearable && modelValue)" class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
        <slot name="icon" />
      </div>

      <!-- Clear Button -->
      <button 
        v-if="clearable && modelValue" 
        @click="$emit('update:modelValue', ''); $emit('change', '')"
        class="absolute top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-white hover:bg-white/10 rounded-full transition-colors z-10"
        :class="hasNativePicker ? 'right-8' : 'right-2'"
        type="button"
      >
        <XMarkIcon class="w-4 h-4" />
      </button>
    </div>
    <p v-if="error" class="mt-1 text-xs text-red-500 ml-1">{{ error }}</p>
  </div>
</template>
