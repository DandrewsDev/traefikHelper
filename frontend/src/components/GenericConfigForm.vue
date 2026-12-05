<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { PlusIcon, TrashIcon } from '@heroicons/vue/20/solid'
import BaseInput from './ui/BaseInput.vue'
import { keyBelongsTo, validateName, type RawConfig } from '@/lib/traefik'

const props = withDefaults(
  defineProps<{
    initialData?: { name: string; rawConfig: RawConfig } | null
    existingNames?: string[]
    formId?: string
  }>(),
  { initialData: null, existingNames: () => [], formId: 'config-form' },
)

const emit = defineEmits<{ submit: [payload: { name: string; config: RawConfig }] }>()

interface Row {
  id: number
  key: string
  value: string
}

let nextRowId = 1
const row = (key = '', value = ''): Row => ({ id: nextRowId++, key, value })

const isEditing = computed(() => !!props.initialData)
const name = ref('')
const rows = ref<Row[]>([])
const mode = ref<'rows' | 'text'>('rows')
const text = ref('')
const submitted = ref(false)
const rowList = ref<HTMLElement>()

const defaultPrefix = (n: string) => `traefik/http/middlewares/${n || '<name>'}/`

watch(
  () => props.initialData,
  (data) => {
    name.value = data?.name ?? ''
    rows.value = data
      ? Object.entries(data.rawConfig)
          .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
          .map(([k, v]) => row(k, v))
      : [row(defaultPrefix(''))]
    mode.value = 'rows'
    submitted.value = false
  },
  { immediate: true },
)

// Keep key prefixes in step with the name while creating.
watch(name, (now, before) => {
  if (isEditing.value) return
  const from = new RegExp(
    `^(traefik/[^/]+/[^/]+/)${(before || '<name>').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`,
  )
  for (const r of rows.value) r.key = r.key.replace(from, `$1${now.trim() || '<name>'}/`)
})

const toText = (list: Row[]) =>
  list
    .filter((r) => r.key.trim())
    .map((r) => `${r.key.trim()} = ${r.value}`)
    .join('\n')

const fromText = (value: string): Row[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf('=')
      return i === -1 ? row(line, '') : row(line.slice(0, i).trim(), line.slice(i + 1).trim())
    })

const setMode = (next: 'rows' | 'text') => {
  if (next === mode.value) return
  if (next === 'text') text.value = toText(rows.value)
  else rows.value = fromText(text.value)
  mode.value = next
}

const currentRows = computed(() => (mode.value === 'text' ? fromText(text.value) : rows.value))

const addRow = async () => {
  const last = rows.value[rows.value.length - 1]?.key ?? ''
  const prefix =
    last.match(/^traefik\/[^/]+\/[^/]+\/[^/]+\//)?.[0] ?? defaultPrefix(name.value.trim())
  rows.value.push(row(prefix))
  await nextTick()
  rowList.value?.querySelector<HTMLInputElement>('li:last-child input')?.focus()
}

const removeRow = (id: number) => {
  rows.value = rows.value.filter((r) => r.id !== id)
}

const nameError = computed(() =>
  isEditing.value ? '' : validateName(name.value, props.existingNames),
)

/** Problems per key, by row id (rows mode) or line number (text mode). */
const keyErrors = computed(() => {
  const n = name.value.trim()
  const seen = new Set<string>()
  return currentRows.value.map((r) => {
    const k = r.key.trim()
    if (!k) return ''
    if (k.endsWith('/')) return 'Finish this key, or remove it.'
    if (seen.has(k)) return 'This key is listed twice.'
    seen.add(k)
    if (n && !keyBelongsTo(k, n))
      return `Keys must start with traefik/<protocol>/routers|services|middlewares/${n}/ so they're saved and deleted with "${n}".`
    return ''
  })
})

const formError = computed(() => {
  if (!currentRows.value.some((r) => r.key.trim())) return 'Add at least one key.'
  const firstBad = keyErrors.value.findIndex(Boolean)
  if (firstBad !== -1 && mode.value === 'text')
    return `Line ${firstBad + 1}: ${keyErrors.value[firstBad]}`
  return ''
})

const handleSubmit = () => {
  submitted.value = true
  if (nameError.value || formError.value || keyErrors.value.some(Boolean)) return
  const config: RawConfig = {}
  for (const r of currentRows.value) if (r.key.trim()) config[r.key.trim()] = r.value
  emit('submit', { name: name.value.trim(), config })
}

defineExpose({ name, rows })
</script>

<template>
  <form :id="formId" class="space-y-6" novalidate @submit.prevent="handleSubmit">
    <BaseInput
      v-if="!isEditing"
      v-model="name"
      label="Name"
      placeholder="my-middleware"
      hint="The middleware or service name. Every key below must sit under it."
      :error="submitted ? nameError : ''"
      autocomplete="off"
      spellcheck="false"
      autofocus
      mono
      required
    />

    <section class="space-y-3">
      <div class="flex items-center justify-between gap-3">
        <h3 class="text-sm font-medium text-ink">Keys</h3>
        <div class="inline-grid grid-cols-2 rounded-md bg-ink/[0.06] p-0.5 text-[13px]">
          <button
            v-for="opt in [
              { value: 'rows', label: 'Fields' },
              { value: 'text', label: 'Text' },
            ] as const"
            :key="opt.value"
            type="button"
            class="rounded px-2.5 py-1 font-medium transition-colors"
            :class="
              mode === opt.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
            "
            :aria-pressed="mode === opt.value"
            @click="setMode(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <template v-if="mode === 'rows'">
        <ul ref="rowList" class="space-y-2">
          <li v-for="(r, i) in rows" :key="r.id" class="group">
            <div class="flex items-start gap-2">
              <div class="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-[3fr_2fr]">
                <BaseInput
                  v-model="r.key"
                  :aria-label="`Key ${i + 1}`"
                  placeholder="traefik/http/middlewares/name/…"
                  :error="submitted && keyErrors[i] ? ' ' : ''"
                  autocomplete="off"
                  spellcheck="false"
                  mono
                />
                <BaseInput
                  v-model="r.value"
                  :aria-label="`Value ${i + 1}`"
                  placeholder="Value"
                  autocomplete="off"
                  spellcheck="false"
                  mono
                />
              </div>
              <button
                type="button"
                class="mt-1 rounded-md p-1.5 text-faint transition-colors hover:bg-danger/10 hover:text-danger"
                :aria-label="`Remove key ${i + 1}`"
                @click="removeRow(r.id)"
              >
                <TrashIcon class="size-4" />
              </button>
            </div>
            <p v-if="submitted && keyErrors[i]" class="mt-1 text-[13px] text-danger">
              {{ keyErrors[i] }}
            </p>
          </li>
        </ul>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-accent/10"
          @click="addRow"
        >
          <PlusIcon class="size-4" />
          Add key
        </button>
      </template>

      <template v-else>
        <textarea
          v-model="text"
          rows="14"
          spellcheck="false"
          aria-label="Keys as text"
          class="w-full resize-y rounded-md border border-line bg-surface px-3 py-2.5 font-mono text-[13px] leading-6 text-ink placeholder:text-faint hover:border-line-strong focus:border-accent focus:ring-3 focus:ring-accent/20 focus:outline-none focus-visible:outline-none"
          :placeholder="`${defaultPrefix(name.trim())}headers/customResponseHeaders/X-Frame-Options = DENY`"
        />
        <p class="text-[13px] text-muted">One key per line, written as key = value.</p>
      </template>

      <p v-if="submitted && formError" class="text-[13px] text-danger" role="alert">
        {{ formError }}
      </p>
    </section>
  </form>
</template>
