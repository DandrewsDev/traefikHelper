<script setup lang="ts">
import { MoonIcon, SunIcon } from '@heroicons/vue/20/solid'
import RouterConfigs from './views/RouterConfigs.vue'
import ToastStack from './components/ui/ToastStack.vue'
import { useTheme } from './composables/useTheme'

const { theme, toggle } = useTheme()
</script>

<template>
  <div class="min-h-screen">
    <header class="border-b border-line bg-surface/80 backdrop-blur">
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div class="flex items-center gap-2.5">
          <!-- One path splitting in two: a request routed to a backend. -->
          <svg class="size-6 text-accent" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="5" cy="12" r="2.5" fill="currentColor" />
            <path
              d="M7.5 12h4c2 0 3-1.2 4-3.5S17.5 5 19.5 5M11.5 12c2 0 3 1.2 4 3.5s2 3.5 4 3.5"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
          <span class="font-semibold tracking-tight text-ink">Traefik Helper</span>
        </div>
        <button
          type="button"
          class="rounded-md p-2 text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          :title="theme === 'dark' ? 'Light theme' : 'Dark theme'"
          @click="toggle"
        >
          <SunIcon v-if="theme === 'dark'" class="size-5" />
          <MoonIcon v-else class="size-5" />
        </button>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <RouterConfigs />
    </main>

    <ToastStack />
  </div>
</template>
