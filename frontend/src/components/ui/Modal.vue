<script setup>
import { computed } from 'vue'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  show: Boolean,
  title: String,
  size: {
    type: String,
    default: '2xl'
  }
})

const emit = defineEmits(['close'])

const maxWidthClass = computed(() => {
  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-6xl',
    '5xl': 'max-w-8xl',
    '6xl': 'max-w-8xl',
    '7xl': 'max-w-8xl',
    full: 'max-w-full'
  }
  return sizes[props.size] || 'max-w-2xl'
})
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div v-if="show" class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-12" role="dialog" aria-modal="true">
      <!-- Backdrop -->
      <div class="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" @click="emit('close')"></div>

      <!-- Panel -->
      <div
        class="relative w-full transform overflow-hidden rounded-xl bg-surface border border-white/10 p-6 shadow-2xl transition-all"
        :class="maxWidthClass"
      >
        <!-- Close Button -->
        <button
          @click="emit('close')"
          class="absolute top-4 right-4 p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <XMarkIcon class="w-6 h-6" />
        </button>

        <!-- Header -->
        <h3 v-if="title" class="text-xl font-semibold text-white mb-4 pr-8">{{ title }}</h3>

        <!-- Content -->
        <div class="text-gray-300">
           <slot></slot>
        </div>
      </div>
    </div>
  </Transition>
</template>
