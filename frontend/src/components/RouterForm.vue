<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseInput from './ui/BaseInput.vue'
import TagInput from './ui/TagInput.vue'
import {
  buildRouterConfig,
  emptyRouterModel,
  isManagedRouterKey,
  routerModelFrom,
  toRule,
  validateName,
  type RawConfig,
  type RouterFormModel,
} from '@/lib/traefik'

const props = withDefaults(
  defineProps<{
    initialData?: { name: string; rawConfig: RawConfig } | null
    siteConfig: { domain: string; default_target?: string }
    existingNames?: string[]
    middlewareNames?: string[]
    formId?: string
  }>(),
  { initialData: null, existingNames: () => [], middlewareNames: () => [], formId: 'router-form' },
)

const emit = defineEmits<{ submit: [payload: { name: string; config: RawConfig }] }>()

const isEditing = computed(() => !!props.initialData)
const form = ref<RouterFormModel>(emptyRouterModel())
const submitted = ref(false)
const hostTouched = ref(false)

watch(
  () => props.initialData,
  (data) => {
    form.value = data
      ? routerModelFrom(data.name, data.rawConfig)
      : emptyRouterModel(props.siteConfig.default_target ?? '')
    submitted.value = false
    hostTouched.value = !!data
  },
  { immediate: true },
)

// Suggest <name>.<root domain> until the hostname is edited by hand.
watch(
  () => form.value.name,
  (name) => {
    if (isEditing.value || hostTouched.value) return
    const n = name.trim()
    form.value.hostOrRule = n && props.siteConfig.domain ? `${n}.${props.siteConfig.domain}` : ''
  },
)

const isRule = computed(() => form.value.hostOrRule.includes('('))
const rulePreview = computed(() =>
  form.value.hostOrRule.trim() ? toRule(form.value.hostOrRule) : '',
)

const errors = computed(() => {
  const f = form.value
  const e: Partial<Record<'name' | 'host' | 'target' | 'service', string>> = {}
  if (!isEditing.value) {
    const nameError = validateName(f.name, props.existingNames)
    if (nameError) e.name = nameError
  }
  if (!f.hostOrRule.trim()) e.host = 'Enter a hostname or a rule.'
  if (f.backend === 'url') {
    if (!f.targetUrl.trim()) e.target = 'Enter the URL to forward requests to.'
    else if (!/^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(f.targetUrl.trim()))
      e.target = 'Use a full URL, such as http://10.0.1.20:8080.'
  } else if (!f.service.trim()) {
    e.service = 'Enter the name of a service, such as api@file.'
  }
  return e
})

const shown = (key: keyof typeof errors.value) => (submitted.value ? errors.value[key] : '')

/** Keys on this route that the form doesn't show; saving keeps them as they are. */
const otherKeyCount = computed(() => {
  const data = props.initialData
  if (!data) return 0
  return Object.keys(data.rawConfig).filter(
    (k) => !isManagedRouterKey(k, data.name, form.value.backend),
  ).length
})

const handleSubmit = () => {
  submitted.value = true
  if (Object.keys(errors.value).length) return
  const name = form.value.name.trim()
  emit('submit', { name, config: buildRouterConfig(form.value, props.initialData?.rawConfig) })
}

defineExpose({ form })
</script>

<template>
  <form :id="formId" class="space-y-7" novalidate @submit.prevent="handleSubmit">
    <BaseInput
      v-if="!isEditing"
      v-model="form.name"
      label="Name"
      placeholder="my-app"
      hint="Used as the router and service name in Traefik."
      :error="shown('name')"
      autocomplete="off"
      spellcheck="false"
      autofocus
      mono
      required
    />

    <section class="space-y-3">
      <BaseInput
        v-model="form.hostOrRule"
        label="Hostname"
        :placeholder="siteConfig.domain ? `app.${siteConfig.domain}` : 'app.example.com'"
        :error="shown('host')"
        autocomplete="off"
        spellcheck="false"
        mono
        required
        @input="hostTouched = true"
      />
      <p class="text-[13px] text-muted">
        <template v-if="rulePreview">
          {{ isRule ? 'Used as a custom rule:' : 'Matches requests for' }}
          <code class="rounded bg-ink/[0.06] px-1 py-0.5 font-mono text-xs break-all text-ink">{{
            rulePreview
          }}</code>
        </template>
        <template v-else>
          For anything beyond one host, enter a full rule, such as
          <code class="font-mono text-xs">Host(`a.com`) &amp;&amp; PathPrefix(`/api`)</code>.
        </template>
      </p>
    </section>

    <fieldset class="space-y-3">
      <legend class="mb-1.5 text-sm font-medium text-ink">Forward requests to</legend>
      <div
        class="inline-grid w-full grid-cols-2 rounded-md bg-ink/[0.06] p-0.5 sm:w-auto"
        role="radiogroup"
      >
        <label
          v-for="opt in [
            { value: 'url', label: 'A URL' },
            { value: 'service', label: 'An existing service' },
          ]"
          :key="opt.value"
          class="relative cursor-pointer rounded px-3 py-1.5 text-center text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
          :class="
            form.backend === opt.value
              ? 'bg-surface text-ink shadow-sm'
              : 'text-muted hover:text-ink'
          "
        >
          <input
            v-model="form.backend"
            type="radio"
            name="backend"
            :value="opt.value"
            class="sr-only"
          />
          {{ opt.label }}
        </label>
      </div>
      <BaseInput
        v-if="form.backend === 'url'"
        v-model="form.targetUrl"
        aria-label="Target URL"
        placeholder="http://10.0.1.20:8080"
        :hint="
          isEditing
            ? undefined
            : `Creates a service named ${form.name.trim() || 'after this route'} that points here.`
        "
        :error="shown('target')"
        autocomplete="off"
        spellcheck="false"
        mono
      />
      <BaseInput
        v-else
        v-model="form.service"
        aria-label="Service name"
        placeholder="api@file"
        hint="A service defined elsewhere, written as name@provider."
        :error="shown('service')"
        autocomplete="off"
        spellcheck="false"
        mono
      />
    </fieldset>

    <TagInput
      v-model="form.entrypoints"
      label="Entry points"
      placeholder="Type a name and press Enter"
      :suggestions="['web', 'websecure']"
      :hint="form.entrypoints.length ? '' : 'With none, Traefik listens on every entry point.'"
    />

    <section class="space-y-3">
      <label class="flex cursor-pointer items-start gap-3">
        <span class="relative mt-0.5 inline-flex shrink-0">
          <input v-model="form.tls" type="checkbox" role="switch" class="peer sr-only" />
          <span
            class="h-5 w-9 rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
          />
          <span
            class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4"
          />
        </span>
        <span>
          <span class="block text-sm font-medium text-ink">Serve over HTTPS</span>
          <span class="block text-[13px] text-muted">
            Traefik gets and renews the certificate through the resolver below.
          </span>
        </span>
      </label>
      <div v-if="form.tls" class="pl-12">
        <BaseInput
          v-model="form.certResolver"
          label="Certificate resolver"
          placeholder="certy"
          hint="Leave empty to use a certificate Traefik already has."
          autocomplete="off"
          spellcheck="false"
          mono
        />
      </div>
    </section>

    <TagInput
      v-model="form.middlewares"
      label="Middlewares"
      placeholder="auth, compress"
      :suggestions="middlewareNames"
      hint="Applied in this order before the request is forwarded."
    />

    <p
      v-if="otherKeyCount > 0"
      class="rounded-md border border-line bg-sunken px-3 py-2.5 text-[13px] text-muted"
    >
      This route has {{ otherKeyCount }} more {{ otherKeyCount === 1 ? 'key' : 'keys' }} not shown
      here. Saving keeps {{ otherKeyCount === 1 ? 'it' : 'them' }} unchanged.
    </p>
  </form>
</template>
