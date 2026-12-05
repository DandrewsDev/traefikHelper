<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowTopRightOnSquareIcon, LockClosedIcon } from '@heroicons/vue/20/solid'
import { ClipboardDocumentIcon, CheckIcon } from '@heroicons/vue/24/outline'
import BaseBadge from './ui/BaseBadge.vue'
import { GLOBAL_GROUP, hostLink, type ConfigEntry } from '@/lib/traefik'

const props = defineProps<{ entry: ConfigEntry }>()

const keys = computed(() =>
  Object.entries(props.entry.raw).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true }),
  ),
)

const copied = ref(false)
const copyAll = async () => {
  try {
    await navigator.clipboard.writeText(keys.value.map(([k, v]) => `${k} = ${v}`).join('\n'))
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    // Clipboard access can be refused outside secure contexts; nothing else to do.
  }
}

/** Splits a key into the shared traefik/<protocol>/<section>/<name>/ prefix and the rest. */
const splitKey = (key: string) => {
  const m = key.match(/^(traefik\/[^/]+\/[^/]+\/[^/]+\/)(.*)$/)
  return m ? { prefix: m[1], rest: m[2] } : { prefix: '', rest: key }
}
</script>

<template>
  <div class="space-y-8">
    <!-- The route, read top to bottom in the order a request travels through it. -->
    <ol v-if="entry.router" class="relative space-y-5 pl-7">
      <span class="absolute top-2 bottom-2 left-[7px] w-px bg-line-strong" aria-hidden="true" />

      <li class="relative">
        <span
          class="absolute top-1 -left-7 size-[15px] rounded-full border-2 border-accent bg-surface"
          aria-hidden="true"
        />
        <p class="text-[13px] text-muted">Requests for</p>
        <ul v-if="entry.router.hosts.length" class="mt-0.5 space-y-0.5">
          <li v-for="host in entry.router.hosts" :key="host">
            <a
              v-if="hostLink(host, entry.router.tls)"
              :href="hostLink(host, entry.router.tls)!"
              target="_blank"
              rel="noopener noreferrer"
              class="group inline-flex items-center gap-1 font-mono text-[15px] font-medium break-all text-ink hover:text-accent"
            >
              {{ host }}
              <ArrowTopRightOnSquareIcon
                class="size-4 shrink-0 text-faint group-hover:text-accent"
              />
            </a>
            <span v-else class="font-mono text-[15px] font-medium break-all">{{ host }}</span>
          </li>
        </ul>
        <code
          v-if="
            !entry.router.hosts.length ||
            entry.router.rule.trim() !== `Host(\`${entry.router.hosts[0]}\`)`
          "
          class="mt-1 block font-mono text-xs break-all text-muted"
          >{{ entry.router.rule || 'No rule set' }}</code
        >
      </li>

      <li class="relative">
        <span
          class="absolute top-1.5 -left-[25px] size-[11px] rounded-full bg-line-strong"
          aria-hidden="true"
        />
        <p class="text-[13px] text-muted">Arriving on</p>
        <div class="mt-1 flex flex-wrap items-center gap-1.5">
          <BaseBadge v-for="ep in entry.router.entrypoints" :key="ep" mono>{{ ep }}</BaseBadge>
          <span v-if="!entry.router.entrypoints.length" class="text-sm text-ink">
            Any entry point
          </span>
          <BaseBadge v-if="entry.router.tls" variant="ok">
            <LockClosedIcon class="size-3" />
            HTTPS{{ entry.router.certResolver ? ` via ${entry.router.certResolver}` : '' }}
          </BaseBadge>
          <BaseBadge v-else variant="warn">No HTTPS</BaseBadge>
        </div>
      </li>

      <li v-if="entry.router.middlewares.length" class="relative">
        <span
          class="absolute top-1.5 -left-[25px] size-[11px] rounded-full bg-line-strong"
          aria-hidden="true"
        />
        <p class="text-[13px] text-muted">Pass through</p>
        <div class="mt-1 flex flex-wrap gap-1.5">
          <BaseBadge v-for="mw in entry.router.middlewares" :key="mw" variant="warn" mono>{{
            mw
          }}</BaseBadge>
        </div>
      </li>

      <li class="relative">
        <span
          class="absolute top-1 -left-7 size-[15px] rounded-full bg-accent"
          aria-hidden="true"
        />
        <p class="text-[13px] text-muted">And go to</p>
        <ul v-if="entry.router.targets.length" class="mt-0.5 space-y-0.5">
          <li
            v-for="t in entry.router.targets"
            :key="t"
            class="font-mono text-[15px] font-medium break-all"
          >
            {{ t }}
          </li>
        </ul>
        <p
          class="font-mono"
          :class="
            entry.router.targets.length
              ? 'text-xs text-muted'
              : 'mt-0.5 text-[15px] font-medium break-all text-ink'
          "
        >
          {{ entry.router.service || 'No service set' }}
        </p>
      </li>
    </ol>

    <dl v-else-if="entry.middlewareTypes.length || entry.serverUrls.length" class="space-y-4">
      <div v-if="entry.middlewareTypes.length">
        <dt class="text-[13px] text-muted">Middleware type</dt>
        <dd class="mt-1 flex flex-wrap gap-1.5">
          <BaseBadge v-for="t in entry.middlewareTypes" :key="t" variant="warn" mono>{{
            t
          }}</BaseBadge>
        </dd>
      </div>
      <div v-if="entry.serverUrls.length">
        <dt class="text-[13px] text-muted">Servers</dt>
        <dd v-for="u in entry.serverUrls" :key="u" class="mt-0.5 font-mono text-[15px] break-all">
          {{ u }}
        </dd>
      </div>
    </dl>

    <p
      v-if="entry.name === GLOBAL_GROUP"
      class="rounded-md border border-line bg-sunken px-3 py-2.5 text-[13px] text-muted"
    >
      These keys don't belong to a route, middleware or service, so they can only be viewed here.
      Change them in Redis directly.
    </p>

    <section>
      <div class="mb-2 flex items-center justify-between">
        <h3 class="text-sm font-medium text-ink">
          {{ entry.keyCount }} {{ entry.keyCount === 1 ? 'key' : 'keys' }} in Redis
        </h3>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          @click="copyAll"
        >
          <CheckIcon v-if="copied" class="size-4 text-ok" />
          <ClipboardDocumentIcon v-else class="size-4" />
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
      </div>
      <dl class="divide-y divide-line overflow-hidden rounded-md border border-line bg-sunken">
        <div v-for="[key, value] in keys" :key="key" class="px-3 py-2">
          <dt class="font-mono text-xs break-all">
            <span class="text-faint">{{ splitKey(key).prefix }}</span>
            <span class="text-muted">{{ splitKey(key).rest }}</span>
          </dt>
          <dd class="mt-0.5 font-mono text-[13px] break-all text-ink">
            {{ value }}<span v-if="value === ''" class="text-faint italic">empty</span>
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>
