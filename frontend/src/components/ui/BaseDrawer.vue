<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = withDefaults(defineProps<{ show: boolean; title?: string; wide?: boolean }>(), {
  title: '',
  wide: false,
})
const emit = defineEmits<{ close: [] }>()
const slots = useSlots()

const titleId = `drawer-${useId()}`
const panel = ref<HTMLElement>()
let returnFocus: HTMLElement | null = null

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const onKeydown = (e: KeyboardEvent) => {
  if (!props.show) return
  if (e.key === 'Escape') {
    e.stopPropagation()
    emit('close')
    return
  }
  // Keep Tab inside the drawer.
  if (e.key === 'Tab' && panel.value) {
    const items = [...panel.value.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
}

watch(
  () => props.show,
  async (open) => {
    if (open) {
      returnFocus = document.activeElement as HTMLElement | null
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', onKeydown)
      await nextTick()
      const autofocus = panel.value?.querySelector<HTMLElement>('[autofocus]')
      ;(autofocus ?? panel.value)?.focus()
    } else {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKeydown)
      returnFocus?.focus?.()
      returnFocus = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-200 ease-out"
    enter-from-class="opacity-0"
    leave-active-class="transition-opacity duration-150 ease-in"
    leave-to-class="opacity-0"
  >
    <div
      v-if="show"
      class="fixed inset-0 z-40 bg-[#07101c]/40 backdrop-blur-[2px]"
      data-test="drawer-backdrop"
      @click="emit('close')"
    />
  </Transition>
  <Transition
    enter-active-class="transition-transform duration-250 ease-[cubic-bezier(.2,.8,.2,1)]"
    enter-from-class="translate-x-full"
    leave-active-class="transition-transform duration-150 ease-in"
    leave-to-class="translate-x-full"
  >
    <div
      v-if="show"
      ref="panel"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      tabindex="-1"
      class="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-surface shadow-[-24px_0_48px_-24px_rgb(7_16_28/0.35)] focus:outline-none"
      :class="wide ? 'sm:max-w-3xl' : 'sm:max-w-xl'"
    >
      <header class="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div class="min-w-0 flex-1">
          <slot name="header" :title-id="titleId">
            <h2 :id="titleId" class="truncate text-lg font-semibold text-ink">{{ title }}</h2>
          </slot>
        </div>
        <button
          type="button"
          class="-mr-1.5 rounded-md p-1.5 text-faint transition-colors hover:bg-ink/5 hover:text-ink"
          aria-label="Close"
          @click="emit('close')"
        >
          <XMarkIcon class="size-5" />
        </button>
      </header>
      <div class="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <slot />
      </div>
      <footer
        v-if="slots.footer"
        class="flex items-center gap-2 border-t border-line bg-sunken px-5 py-3 sm:px-6"
      >
        <slot name="footer" />
      </footer>
    </div>
  </Transition>
</template>
