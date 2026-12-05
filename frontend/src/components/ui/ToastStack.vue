<script setup lang="ts">
import { CheckCircleIcon, ExclamationCircleIcon, XMarkIcon } from '@heroicons/vue/20/solid'
import { useToast } from '@/composables/useToast'

const { toasts, dismiss } = useToast()
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 sm:top-auto sm:bottom-0 sm:items-start sm:p-6"
    aria-live="polite"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="-translate-y-2 opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-for="t in toasts"
        :key="t.id"
        :role="t.tone === 'danger' ? 'alert' : 'status'"
        class="pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg border border-line bg-surface py-2.5 pr-2 pl-3 text-sm text-ink shadow-lg shadow-[#07101c]/10"
      >
        <CheckCircleIcon v-if="t.tone === 'ok'" class="mt-px size-5 shrink-0 text-ok" />
        <ExclamationCircleIcon v-else class="mt-px size-5 shrink-0 text-danger" />
        <p class="flex-1 py-px">{{ t.message }}</p>
        <button
          type="button"
          class="rounded p-0.5 text-faint hover:bg-ink/5 hover:text-ink"
          aria-label="Dismiss"
          @click="dismiss(t.id)"
        >
          <XMarkIcon class="size-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
