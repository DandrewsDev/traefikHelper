<script setup lang="ts">
import { computed, useId, useSlots } from 'vue'
import { XMarkIcon } from '@heroicons/vue/20/solid'

// Attributes such as required, disabled, autofocus and name belong on the <input>,
// not on the wrapper.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    error?: string
    type?: string
    placeholder?: string
    clearable?: boolean
    mono?: boolean
    id?: string
    inputClass?: string
  }>(),
  { label: '', hint: '', error: '', type: 'text', placeholder: '', clearable: false, mono: false },
)

const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ clear: [] }>()
const slots = useSlots()

const autoId = useId()
const inputId = computed(() => props.id ?? `input-${autoId}`)
const hintId = computed(() => `${inputId.value}-hint`)
const showClear = computed(() => props.clearable && model.value !== '')

const clear = () => {
  model.value = ''
  emit('clear')
}
</script>

<template>
  <div class="w-full">
    <label v-if="label" :for="inputId" class="mb-1.5 block text-sm font-medium text-ink">
      {{ label }}
    </label>
    <div class="relative">
      <div
        v-if="slots.icon"
        class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint"
      >
        <slot name="icon" />
      </div>
      <input
        v-bind="$attrs"
        :id="inputId"
        v-model="model"
        :type="type"
        :placeholder="placeholder"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="error || hint ? hintId : undefined"
        class="h-9 w-full rounded-md border bg-surface px-3 text-sm text-ink transition-[border-color,box-shadow] placeholder:text-faint focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-sunken disabled:text-muted"
        :class="[
          error
            ? 'border-danger focus:ring-3 focus:ring-danger/20'
            : 'border-line hover:border-line-strong focus:border-accent focus:ring-3 focus:ring-accent/20',
          slots.icon ? 'pl-9' : '',
          showClear ? 'pr-9' : '',
          mono ? 'font-mono text-[13px]' : '',
          inputClass,
        ]"
      />
      <button
        v-if="showClear"
        type="button"
        class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-faint transition-colors hover:bg-ink/5 hover:text-ink"
        aria-label="Clear"
        @click="clear"
      >
        <XMarkIcon class="size-4" />
      </button>
    </div>
    <p
      v-if="error || hint"
      :id="hintId"
      class="mt-1.5 text-[13px]"
      :class="error ? 'text-danger' : 'text-muted'"
    >
      {{ error || hint }}
    </p>
  </div>
</template>
