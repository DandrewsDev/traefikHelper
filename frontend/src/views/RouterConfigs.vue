<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from '@heroicons/vue/20/solid'
import { ExclamationTriangleIcon } from '@heroicons/vue/24/outline'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import RouterForm from '@/components/RouterForm.vue'
import GenericConfigForm from '@/components/GenericConfigForm.vue'
import EntryDetails from '@/components/EntryDetails.vue'
import { apiClient, ApiError, type SiteConfig } from '@/api/client'
import {
  buildEntries,
  hostLink,
  simpleHost,
  type ConfigEntry,
  type EntryKind,
  type RawConfig,
} from '@/lib/traefik'
import { useToast } from '@/composables/useToast'

const toast = useToast()

// ---- Data -----------------------------------------------------------------

const configs = ref<Record<string, RawConfig>>({})
const siteConfig = ref<SiteConfig>({ domain: '' })
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<ApiError | null>(null)
const refreshing = ref(false)

const entries = computed(() => buildEntries(configs.value))
const names = computed(() => entries.value.map((e) => e.name))
const middlewareNames = computed(() =>
  entries.value.filter((e) => e.middlewareTypes.length).map((e) => e.name),
)

const toApiError = (err: unknown) =>
  err instanceof ApiError ? err : new ApiError(err instanceof Error ? err.message : String(err), 0)

const loadConfigs = async () => {
  configs.value = await apiClient.getConfigs()
}

const load = async () => {
  status.value = 'loading'
  loadError.value = null
  try {
    // The site config only fills in defaults, so a failure there shouldn't hide the list.
    const [, site] = await Promise.all([loadConfigs(), apiClient.getSiteConfig().catch(() => null)])
    if (site) siteConfig.value = site
    status.value = 'ready'
  } catch (err) {
    loadError.value = toApiError(err)
    status.value = 'error'
  }
}

const refresh = async () => {
  refreshing.value = true
  try {
    await loadConfigs()
  } catch (err) {
    toast.show(toApiError(err).message, 'danger')
  } finally {
    refreshing.value = false
  }
}

// ---- Filtering ------------------------------------------------------------

const search = ref('')
const kind = ref<EntryKind | 'all'>('all')
const searchInput = ref<InstanceType<typeof BaseInput>>()

const kindTabs: { value: EntryKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'router', label: 'Routes' },
  { value: 'middleware', label: 'Middlewares' },
  { value: 'service', label: 'Services' },
  { value: 'other', label: 'Other' },
]

const counts = computed(() => {
  const c: Record<string, number> = { all: entries.value.length }
  for (const e of entries.value) c[e.kind] = (c[e.kind] ?? 0) + 1
  return c
})

const visibleTabs = computed(() =>
  kindTabs.filter((t) => t.value === 'all' || (counts.value[t.value] ?? 0) > 0),
)

const kindLabel: Record<EntryKind, string> = {
  router: 'Route',
  middleware: 'Middleware',
  service: 'Service',
  other: 'Other keys',
}

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return entries.value.filter((e) => {
    if (kind.value !== 'all' && e.kind !== kind.value) return false
    if (!q) return true
    return (
      e.name.toLowerCase().includes(q) ||
      Object.values(e.raw).some((v) => v.toLowerCase().includes(q))
    )
  })
})

const clearFilters = () => {
  search.value = ''
  kind.value = 'all'
}

// "/" jumps to search, as in most tools with a list.
const onGlobalKeydown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement
  if (e.key !== '/' || drawerOpen.value) return
  if (target.closest('input, textarea, select, [contenteditable]')) return
  e.preventDefault()
  ;(searchInput.value?.$el as HTMLElement | undefined)?.querySelector('input')?.focus()
}

onMounted(() => {
  load()
  document.addEventListener('keydown', onGlobalKeydown)
})
onBeforeUnmount(() => document.removeEventListener('keydown', onGlobalKeydown))

// ---- Drawer ---------------------------------------------------------------

type DrawerMode = 'view' | 'edit' | 'create'

const drawerOpen = ref(false)
const mode = ref<DrawerMode>('view')
const editor = ref<'router' | 'generic'>('router')
const selectedName = ref<string | null>(null)
const saving = ref(false)
const deleting = ref(false)
const confirmingDelete = ref(false)
const actionError = ref('')

const selected = computed<ConfigEntry | null>(
  () => entries.value.find((e) => e.name === selectedName.value) ?? null,
)

const reset = () => {
  confirmingDelete.value = false
  actionError.value = ''
}

const openEntry = (entry: ConfigEntry) => {
  selectedName.value = entry.name
  mode.value = 'view'
  reset()
  drawerOpen.value = true
}

const openCreate = (type: 'router' | 'generic') => {
  selectedName.value = null
  editor.value = type
  mode.value = 'create'
  reset()
  drawerOpen.value = true
}

const startEdit = () => {
  if (!selected.value?.editor) return
  editor.value = selected.value.editor
  mode.value = 'edit'
  reset()
}

const cancel = () => {
  if (mode.value === 'edit') {
    mode.value = 'view'
    reset()
  } else {
    drawerOpen.value = false
  }
}

const closeDrawer = () => {
  if (saving.value || deleting.value) return
  drawerOpen.value = false
}

const drawerTitle = computed(() => {
  if (mode.value === 'create') return editor.value === 'router' ? 'New route' : 'New raw config'
  return selected.value?.name ?? ''
})

// A stable object, so the form only resets when the selection or mode changes.
const formInitial = computed(() =>
  mode.value === 'edit' && selected.value
    ? { name: selected.value.name, rawConfig: selected.value.raw }
    : null,
)

const formId = computed(() => (editor.value === 'router' ? 'router-form' : 'config-form'))

const handleSave = async ({ name, config }: { name: string; config: RawConfig }) => {
  saving.value = true
  actionError.value = ''
  try {
    await apiClient.saveConfig(name, config)
    await loadConfigs().catch(() => {
      configs.value = { ...configs.value, [name]: config }
    })
    toast.show(mode.value === 'create' ? `Created ${name}` : `Saved ${name}`)
    selectedName.value = name
    mode.value = 'view'
  } catch (err) {
    actionError.value = `Couldn't save ${name}. ${toApiError(err).message}`
  } finally {
    saving.value = false
  }
}

const handleDelete = async () => {
  const entry = selected.value
  if (!entry) return
  deleting.value = true
  actionError.value = ''
  try {
    await apiClient.deleteConfig(entry.name)
    const rest = { ...configs.value }
    delete rest[entry.name]
    configs.value = rest
    drawerOpen.value = false
    toast.show(`Deleted ${entry.name}`)
    loadConfigs().catch(() => {})
  } catch (err) {
    actionError.value = `Couldn't delete ${entry.name}. ${toApiError(err).message}`
  } finally {
    deleting.value = false
    confirmingDelete.value = false
  }
}

const askDelete = async () => {
  confirmingDelete.value = true
  await nextTick()
  document.querySelector<HTMLElement>('[data-confirm-delete]')?.focus()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <!-- Page header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight text-ink">Routes</h1>
        <p class="mt-1 text-sm text-muted">
          What Traefik serves from Redis<template v-if="siteConfig.domain">
            for
            <span class="font-mono text-[13px] text-ink">{{ siteConfig.domain }}</span></template
          >.
        </p>
      </div>
      <div class="flex gap-2">
        <BaseButton variant="secondary" @click="openCreate('generic')">New raw config</BaseButton>
        <BaseButton @click="openCreate('router')">
          <PlusIcon class="-ml-1 size-4" />
          New route
        </BaseButton>
      </div>
    </div>

    <!-- Toolbar -->
    <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <nav class="-mx-1 flex gap-1 overflow-x-auto px-1" aria-label="Filter by type">
        <button
          v-for="tab in visibleTabs"
          :key="tab.value"
          type="button"
          class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors"
          :class="
            kind === tab.value
              ? 'bg-surface text-ink shadow-sm ring-1 ring-line'
              : 'text-muted hover:bg-ink/5 hover:text-ink'
          "
          :aria-pressed="kind === tab.value"
          @click="kind = tab.value"
        >
          {{ tab.label }}
          <span class="text-xs text-faint tabular-nums">{{ counts[tab.value] ?? 0 }}</span>
        </button>
      </nav>
      <div class="flex items-center gap-2">
        <div class="w-full md:w-72">
          <BaseInput
            ref="searchInput"
            v-model="search"
            type="search"
            placeholder="Search names, hosts, targets"
            aria-label="Search"
            clearable
          >
            <template #icon><MagnifyingGlassIcon class="size-4" /></template>
          </BaseInput>
        </div>
        <BaseButton
          variant="ghost"
          class="!px-2"
          :disabled="status !== 'ready'"
          aria-label="Reload from Redis"
          title="Reload from Redis"
          @click="refresh"
        >
          <ArrowPathIcon class="size-4" :class="{ 'animate-spin': refreshing }" />
        </BaseButton>
      </div>
    </div>

    <!-- Error -->
    <div
      v-if="status === 'error'"
      class="flex flex-col items-center rounded-lg border border-line bg-surface px-6 py-14 text-center"
      role="alert"
    >
      <ExclamationTriangleIcon class="size-8 text-danger" />
      <h2 class="mt-3 font-medium text-ink">
        {{ loadError?.unauthorized ? 'Signed out' : "Couldn't load your configuration" }}
      </h2>
      <p class="mt-1 max-w-md text-sm text-muted">{{ loadError?.message }}</p>
      <div class="mt-5">
        <a
          v-if="loadError?.unauthorized"
          href="/login"
          class="inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-on-accent hover:bg-accent-hover"
          >Sign in</a
        >
        <BaseButton v-else variant="secondary" @click="load">Try again</BaseButton>
      </div>
    </div>

    <!-- List -->
    <div v-else class="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
      <div
        class="hidden grid-cols-[minmax(9rem,1fr)_minmax(0,2.6fr)_minmax(0,1.2fr)] gap-6 border-b border-line bg-sunken px-5 py-2.5 text-xs font-medium text-muted md:grid"
        aria-hidden="true"
      >
        <span>Name</span>
        <span>Host and target</span>
        <span>Details</span>
      </div>

      <!-- Loading skeleton -->
      <ul
        v-if="status === 'loading'"
        class="divide-y divide-line"
        aria-busy="true"
        aria-label="Loading"
      >
        <li
          v-for="i in 5"
          :key="i"
          class="grid animate-pulse gap-3 px-5 py-4 md:grid-cols-[minmax(9rem,1fr)_minmax(0,2.6fr)_minmax(0,1.2fr)] md:gap-6"
        >
          <span class="h-4 w-24 rounded bg-ink/[0.07]" />
          <span class="h-4 rounded bg-ink/[0.07]" :style="{ width: `${50 + ((i * 17) % 40)}%` }" />
          <span class="hidden h-4 w-20 rounded bg-ink/[0.07] md:block" />
        </li>
      </ul>

      <!-- Empty: nothing in Redis yet -->
      <div v-else-if="entries.length === 0" class="px-6 py-16 text-center">
        <h2 class="font-medium text-ink">No routes yet</h2>
        <p class="mx-auto mt-1 max-w-sm text-sm text-muted">
          Add a route to send a hostname to a server on your network. Traefik picks it up within a
          few seconds.
        </p>
        <BaseButton class="mt-5" @click="openCreate('router')">
          <PlusIcon class="-ml-1 size-4" />
          New route
        </BaseButton>
      </div>

      <!-- Empty: filters hide everything -->
      <div v-else-if="filtered.length === 0" class="px-6 py-14 text-center">
        <p class="text-sm text-muted">
          Nothing matches<template v-if="search.trim()">
            “<span class="text-ink">{{ search.trim() }}</span
            >”</template
          ><template v-if="kind !== 'all'">
            in {{ kindTabs.find((t) => t.value === kind)?.label.toLowerCase() }}</template
          >.
        </p>
        <BaseButton variant="secondary" size="sm" class="mt-4" @click="clearFilters">
          Clear filters
        </BaseButton>
      </div>

      <ul v-else class="divide-y divide-line">
        <li
          v-for="entry in filtered"
          :key="entry.name"
          class="group relative grid gap-x-6 gap-y-1.5 px-5 py-3.5 transition-colors hover:bg-sunken md:grid-cols-[minmax(9rem,1fr)_minmax(0,2.6fr)_minmax(0,1.2fr)] md:items-center"
          :class="{
            'bg-accent/[0.06] hover:bg-accent/[0.08]': drawerOpen && selectedName === entry.name,
          }"
        >
          <!-- Name; its button covers the whole row, so the row is one big click target. -->
          <div class="min-w-0">
            <button
              type="button"
              class="block max-w-full truncate text-left font-medium text-ink after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
              @click="openEntry(entry)"
            >
              {{ entry.name }}
            </button>
            <p class="text-xs text-muted">{{ kindLabel[entry.kind] }}</p>
          </div>

          <!-- Host and target -->
          <div class="min-w-0 font-mono text-[13px]">
            <template v-if="entry.router">
              <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <a
                  v-if="hostLink(entry.router.hosts[0], entry.router.tls)"
                  :href="hostLink(entry.router.hosts[0], entry.router.tls)!"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="relative z-10 inline-flex max-w-full items-center gap-1 truncate text-ink hover:text-accent hover:underline"
                  :title="`Open ${entry.router.hosts[0]}`"
                >
                  <span class="truncate">{{ entry.router.hosts[0] }}</span>
                  <ArrowTopRightOnSquareIcon
                    class="size-3.5 shrink-0 opacity-0 group-hover:opacity-60"
                  />
                </a>
                <span v-else class="truncate text-ink" :title="entry.router.rule">{{
                  entry.router.hosts[0] ?? entry.router.rule
                }}</span>
                <span
                  v-if="entry.router.hosts.length > 1"
                  class="font-sans text-xs text-muted"
                  :title="entry.router.hosts.slice(1).join(', ')"
                  >+{{ entry.router.hosts.length - 1 }}</span
                >
                <span
                  v-if="entry.router.hosts.length && !simpleHost(entry.router.rule)"
                  class="font-sans text-xs text-muted"
                  >custom rule</span
                >
              </div>
              <div class="flex min-w-0 items-center gap-1.5 text-muted">
                <svg
                  class="size-3.5 shrink-0 text-faint"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 2v6.5a2 2 0 0 0 2 2h8m-3-3 3 3-3 3"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <span class="sr-only">forwards to</span>
                <span
                  class="truncate"
                  :title="entry.router.targets.join(', ') || entry.router.service"
                  >{{ entry.router.targets[0] ?? entry.router.service ?? '—' }}</span
                >
              </div>
            </template>
            <p v-else-if="entry.middlewareTypes.length" class="truncate text-muted">
              {{ entry.middlewareTypes.join(', ') }}
            </p>
            <p v-else-if="entry.serverUrls.length" class="truncate text-muted">
              {{ entry.serverUrls.join(', ') }}
            </p>
            <p v-else class="font-sans text-sm text-muted">
              {{ entry.keyCount }} {{ entry.keyCount === 1 ? 'key' : 'keys' }}
            </p>
          </div>

          <!-- Details -->
          <div class="flex flex-wrap items-center gap-1.5">
            <template v-if="entry.router">
              <BaseBadge v-if="entry.router.tls" variant="ok" title="Served over HTTPS">
                <LockClosedIcon class="size-3" />
                HTTPS
              </BaseBadge>
              <BaseBadge v-for="ep in entry.router.entrypoints" :key="ep" mono>{{ ep }}</BaseBadge>
              <BaseBadge
                v-if="entry.router.middlewares.length"
                variant="warn"
                :title="entry.router.middlewares.join(', ')"
              >
                {{ entry.router.middlewares.length }}
                {{ entry.router.middlewares.length === 1 ? 'middleware' : 'middlewares' }}
              </BaseBadge>
            </template>
          </div>
        </li>
      </ul>
    </div>

    <p v-if="status === 'ready' && entries.length" class="text-xs text-faint">
      Press <kbd class="rounded border border-line bg-surface px-1 font-sans">/</kbd> to search.
    </p>

    <!-- Drawer -->
    <BaseDrawer
      :show="drawerOpen"
      :wide="mode !== 'view' && editor === 'generic'"
      @close="closeDrawer"
    >
      <template #header="{ titleId }">
        <h2 :id="titleId" class="truncate text-lg font-semibold text-ink">
          <template v-if="mode === 'edit'">Edit </template>{{ drawerTitle }}
        </h2>
        <p v-if="mode !== 'create' && selected" class="text-[13px] text-muted">
          {{ kindLabel[selected.kind] }}
        </p>
      </template>

      <div
        v-if="actionError"
        class="mb-5 rounded-md border border-danger/30 bg-danger/[0.07] px-3 py-2.5 text-sm text-danger"
        role="alert"
      >
        {{ actionError }}
      </div>

      <EntryDetails v-if="mode === 'view' && selected" :entry="selected" />
      <RouterForm
        v-else-if="mode !== 'view' && editor === 'router'"
        :initial-data="formInitial"
        :site-config="siteConfig"
        :existing-names="names"
        :middleware-names="middlewareNames"
        :form-id="formId"
        @submit="handleSave"
      />
      <GenericConfigForm
        v-else-if="mode !== 'view'"
        :initial-data="formInitial"
        :existing-names="names"
        :form-id="formId"
        @submit="handleSave"
      />

      <template #footer>
        <!-- Viewing -->
        <template v-if="mode === 'view' && selected">
          <template v-if="confirmingDelete">
            <p class="mr-auto text-sm text-ink">
              Delete <span class="font-medium">{{ selected.name }}</span> and its
              {{ selected.keyCount }} {{ selected.keyCount === 1 ? 'key' : 'keys' }}?
            </p>
            <BaseButton variant="ghost" :disabled="deleting" @click="confirmingDelete = false">
              Cancel
            </BaseButton>
            <BaseButton
              variant="danger"
              :loading="deleting"
              data-confirm-delete
              @click="handleDelete"
            >
              Delete
            </BaseButton>
          </template>
          <template v-else>
            <BaseButton
              v-if="selected.editor"
              variant="danger-ghost"
              class="mr-auto"
              @click="askDelete"
            >
              Delete
            </BaseButton>
            <span v-else class="mr-auto" />
            <BaseButton variant="secondary" @click="drawerOpen = false">Close</BaseButton>
            <BaseButton v-if="selected.editor" @click="startEdit">Edit</BaseButton>
          </template>
        </template>

        <!-- Editing or creating -->
        <template v-else>
          <BaseButton variant="ghost" class="ml-auto" :disabled="saving" @click="cancel"
            >Cancel</BaseButton
          >
          <BaseButton type="submit" :form="formId" :loading="saving">
            {{
              mode === 'create'
                ? editor === 'router'
                  ? 'Create route'
                  : 'Create config'
                : 'Save changes'
            }}
          </BaseButton>
        </template>
      </template>
    </BaseDrawer>
  </div>
</template>
