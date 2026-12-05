<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { XMarkIcon } from '@heroicons/vue/20/solid'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    placeholder?: string
    suggestions?: string[]
  }>(),
  { label: '', hint: '', placeholder: '', suggestions: () => [] },
)

const model = defineModel<string[]>({ default: () => [] })

const id = `tags-${useId()}`
const draft = ref('')
const input = ref<HTMLInputElement>()

const remainingSuggestions = computed(() =>
  props.suggestions.filter((s) => !model.value.includes(s)),
)

const add = (raw: string) => {
  const values = raw
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v && !model.value.includes(v))
  if (values.length) model.value = [...model.value, ...new Set(values)]
  draft.value = ''
}

const remove = (value: string) => {
  model.value = model.value.filter((v) => v !== value)
  input.value?.focus()
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ',') {
    // Enter commits the tag instead of submitting the form; an empty Enter still submits.
    if (draft.value.trim()) {
      e.preventDefault()
      add(draft.value)
    }
  } else if (e.key === 'Backspace' && draft.value === '' && model.value.length) {
    model.value = model.value.slice(0, -1)
  }
}
</script>

<template>
  <div class="w-full">
    <label v-if="label" :for="id" class="mb-1.5 block text-sm font-medium text-ink">
      {{ label }}
    </label>
    <div
      class="flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-md border border-line bg-surface px-1.5 py-1 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20 hover:border-line-strong"
      @click="input?.focus()"
    >
      <span
        v-for="value in model"
        :key="value"
        class="inline-flex h-6 items-center gap-0.5 rounded bg-ink/[0.07] pr-0.5 pl-2 font-mono text-xs text-ink"
      >
        {{ value }}
        <button
          type="button"
          class="rounded p-0.5 text-faint hover:bg-ink/10 hover:text-ink"
          :aria-label="`Remove ${value}`"
          @click.stop="remove(value)"
        >
          <XMarkIcon class="size-3.5" />
        </button>
      </span>
      <input
        :id="id"
        ref="input"
        v-model="draft"
        :placeholder="model.length ? '' : placeholder"
        :aria-describedby="hint ? `${id}-hint` : undefined"
        class="h-6 min-w-24 flex-1 bg-transparent px-1.5 font-mono text-[13px] text-ink placeholder:font-sans placeholder:text-sm placeholder:text-faint focus:outline-none focus-visible:outline-none"
        @keydown="onKeydown"
        @blur="draft.trim() && add(draft)"
      />
    </div>
    <div v-if="remainingSuggestions.length" class="mt-1.5 flex flex-wrap items-center gap-1.5">
      <button
        v-for="s in remainingSuggestions"
        :key="s"
        type="button"
        class="rounded border border-dashed border-line-strong px-1.5 py-0.5 font-mono text-xs text-muted transition-colors hover:border-accent hover:text-accent"
        @click="add(s)"
      >
        + {{ s }}
      </button>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="mt-1.5 text-[13px] text-muted">{{ hint }}</p>
  </div>
</template>
