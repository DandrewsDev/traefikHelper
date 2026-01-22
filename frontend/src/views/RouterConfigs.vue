<script setup lang="ts">
import {computed, onMounted, ref, type UnwrapRef} from 'vue'
import Input from '../components/ui/Input.vue'
import Badge from '../components/ui/Badge.vue'
import Button from '../components/ui/Button.vue'
// @ts-ignore
import Modal from '../components/ui/Modal.vue'
import RouterForm from '../components/RouterForm.vue'
import GenericConfigForm from '../components/GenericConfigForm.vue'
import {
  EyeIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'

interface RouterConfig {
  name: string
  rule?: string
  service?: string
  entrypoints?: string
  middlewares?: string
  status?: string
  rawConfig: Record<string, string>
}

interface SiteConfig {
  domain: string
  default_target?: string
}


type ModalMode = 'view' | 'edit' | 'create'

const routers = ref<RouterConfig[]>([])
const siteConfigData = ref<SiteConfig>()
const loading = ref(true)
const error = ref('')
const searchQuery = ref('')

// Modal State
const showModal = ref(false)
const modalMode = ref<ModalMode>('view')
const modalConfigType = ref<'router' | 'generic'>('router')
const selectedRouter = ref<RouterConfig | null>(null)

const fetchRouters = async () => {
  loading.value = true
  try {
    const response = await fetch('/api/routers')
    if (!response.ok) {
        if (response.status === 401) {
             throw new Error('Unauthorized. Please login.')
        }
      throw new Error('Failed to fetch routers')
    }
    const data = await response.json()
    const configs = data.configs || {}
    routers.value = Object.keys(configs).map(name => {
      const raw = configs[name]
      let rule = '-'
      let service = '-'
      let middlewares = '-'
      const entrypointsSet = new Set<string>()

      for (const [key, value] of Object.entries(raw as Record<string, string>)) {
        if (key.endsWith('/rule')) {
          rule = value
        } else if (key.endsWith('/service')) {
          service = value
        } else if (key.includes('/entrypoints/')) {
           entrypointsSet.add(value)
        } else if (key.endsWith('/middlewares')) {
           middlewares = value
        }
      }

      const entrypoints = entrypointsSet.size > 0 ? Array.from(entrypointsSet).join(', ') : '-'

      return {
        name,
        rule,
        service,
        entrypoints,
        middlewares,
        rawConfig: raw
      }
    })
  } catch (err: any) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

const fetchConfig = async () => {
  try {
    const response = await fetch('/api/config')
    if (!response.ok) {
        if (response.status === 401) {
             throw new Error('Unauthorized. Please login.')
        }
      throw new Error('Failed to fetch config')
    }
    siteConfigData.value = await response.json();

  } catch (err: any) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

const filteredRouters = computed(() => {
  if (!searchQuery.value) return routers.value
  const query = searchQuery.value.toLowerCase()
  return routers.value.filter(router =>
    router.name.toLowerCase().includes(query) ||
    router.rule?.toLowerCase().includes(query) ||
    router.service?.toLowerCase().includes(query)
  )
})

const isRouterConfig = (config: Record<string, string>) => {
    // Check if it has keys typical of a router
    for (const key in config) {
        if (key.includes('/routers/') && key.endsWith('/rule')) return true
    }
    return false
}

const openView = (router: RouterConfig) => {
  selectedRouter.value = router
  modalMode.value = 'view'
  showModal.value = true
}

const openCreate = () => {
  selectedRouter.value = null
  modalMode.value = 'create'
  modalConfigType.value = 'router'
  showModal.value = true
}

const openCreateGeneric = () => {
  selectedRouter.value = null
  modalMode.value = 'create'
  modalConfigType.value = 'generic'
  showModal.value = true
}

const switchToEdit = () => {
    if (selectedRouter.value) {
        modalConfigType.value = isRouterConfig(selectedRouter.value.rawConfig) ? 'router' : 'generic'
    }
    modalMode.value = 'edit'
}

const closeModal = () => {
  showModal.value = false
  setTimeout(() => {
    selectedRouter.value = null
    modalMode.value = 'view'
  }, 200)
}

const handleCancelEdit = () => {
    if (modalMode.value === 'create') {
        closeModal()
    } else {
        modalMode.value = 'view'
    }
}

const handleSave = async (payload: { name: string, config: Record<string, string> }) => {
    try {
        const response = await fetch(`/api/routers/${payload.name}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ config: payload.config })
        })

        if (!response.ok) {
            throw new Error('Failed to save configuration')
        }

        closeModal()
        fetchRouters() // Refresh list
    } catch (err: any) {
        alert('Error saving: ' + err.message)
    }
}

const handleDelete = async () => {
    if (!selectedRouter.value) return
    if (!confirm(`Are you sure you want to delete router "${selectedRouter.value.name}"?`)) return

    try {
        const response = await fetch(`/api/routers/${selectedRouter.value.name}`, {
            method: 'DELETE'
        })

        if (!response.ok) {
            throw new Error('Failed to delete router')
        }

        closeModal()
        fetchRouters()
    } catch (err: any) {
        alert('Error deleting: ' + err.message)
    }
}

const routeRuleLink = (routerRule: UnwrapRef<RouterConfig["rule"]> | undefined) => {
  if (!routerRule) {
    return ""
  }
  routerRule = routerRule.replace('Host(`', 'https://')
  routerRule = routerRule.replace('`)', '/')
  return routerRule
}

const modalTitle = computed(() => {
    if (modalMode.value === 'create') return modalConfigType.value === 'router' ? 'Add Router' : 'Add Config'
    if (modalMode.value === 'edit') return modalConfigType.value === 'router' ? 'Edit Router' : 'Edit Config'
    return selectedRouter.value?.name || 'Router Config'
})

const modalSize = computed(() => {
  if (modalConfigType.value == 'generic' && modalMode.value == 'edit') {
    return '5xl';
  }
    return modalMode.value === 'view' ? '4xl' : '3lg'
})


onMounted(() => {
  fetchConfig()
  fetchRouters()
})
</script>

<template>
  <div class="min-h-screen bg-[#0f1115] text-white p-8">
    <div class="max-w-7xl mx-auto space-y-6">
      <!-- Header -->
      <div class="flex items-center justify-between">
        <h1 class="text-2xl font-bold tracking-tight">Routes</h1>
        <div class="flex items-center space-x-4">
            <div class="w-72">
            <Input
                v-model="searchQuery"
                placeholder="Search routes..."
                :clearable="true"
            >
                <template #icon>
                    <MagnifyingGlassIcon class="w-4 h-4" />
                </template>
            </Input>
            </div>
            <Button @click="openCreate">
                <PlusIcon class="w-4 h-4 mr-2" />
                Add Router
            </Button>
            <Button @click="openCreateGeneric" variant="secondary">
                <PlusIcon class="w-4 h-4 mr-2" />
                Add Generic Config
            </Button>
        </div>
      </div>

      <!-- Error State -->
      <div v-if="error" class="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-lg">
        {{ error }}
      </div>

      <!-- Loading State -->
      <div v-else-if="loading" class="text-center py-12 text-gray-500">
        Loading configurations...
      </div>

      <!-- Table Section -->
      <div v-else class="bg-[#161b22] border border-gray-800 rounded-lg overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-[#1c2128] text-gray-400 font-medium border-b border-gray-800">
              <tr>
                <th class="px-6 py-4">Name</th>
                <th class="px-6 py-4">Rule</th>
                <th class="px-6 py-4">Service</th>
                <th class="px-6 py-4">EntryPoints</th>
                <th class="px-6 py-4">Middlewares</th>
                <th class="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-800">
              <tr v-for="router in filteredRouters" :key="router.name" class="hover:bg-[#1c2128]/50 transition-colors">
                <td class="px-6 py-4 font-medium text-white">{{ router.name }}</td>
                <td class="px-6 py-4 text-gray-400 font-mono text-xs max-w-xs truncate" :title="router.rule">
                  <a v-if="router.rule?.startsWith('Host(`')" :href="routeRuleLink(router.rule)">{{ router.rule }}</a>
                  <span v-else>{{ router.rule }}</span>
                </td>
                <td class="px-6 py-4 text-gray-300">{{ router.service }}</td>
                <td class="px-6 py-4">
                  <Badge variant="info" v-if="router.entrypoints !== '-'">{{ router.entrypoints }}</Badge>
                  <span v-else class="text-gray-500">-</span>
                </td>
                <td class="px-6 py-4">
                  <Badge variant="warning" v-if="router.middlewares && router.middlewares !== '-'">{{ router.middlewares }}</Badge>
                  <span v-else class="text-gray-500">-</span>
                </td>
                 <td class="px-6 py-4 text-right">
                    <Button variant="ghost" size="md" @click="openView(router)">
                        <EyeIcon class="w-4 h-4 mr-2" />
                        View Config
                    </Button>
                </td>
              </tr>
              <tr v-if="filteredRouters.length === 0" class="bg-[#161b22]">
                  <td colspan="5" class="px-6 py-12 text-center text-gray-500">
                      No routes found
                  </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

      <!-- Unified Modal -->
    <Modal :show="showModal" :title="modalTitle" @close="closeModal" :size="modalSize">
      <!-- View Mode -->
      <div v-if="modalMode === 'view' && selectedRouter" class="space-y-4">
        <div class="bg-[#0f1115] p-4 rounded-lg border border-gray-800 font-mono text-xs overflow-x-auto">
           <div v-for="(val, key) in selectedRouter.rawConfig" :key="key" class="flex flex-col sm:flex-row sm:justify-between py-1 border-b border-gray-800/50 last:border-0">
               <span class="text-gray-500 mr-4">{{ key }}</span>
               <span class="text-emerald-400 break-all">{{ val }}</span>
           </div>
        </div>
        <div class="flex justify-between items-center">
             <div class="flex space-x-2">
                 <Button variant="danger" @click="handleDelete">
                     <TrashIcon class="w-4 h-4 mr-2" />
                     Delete
                 </Button>
                 <Button variant="ghost" @click="switchToEdit">
                     <PencilIcon class="w-4 h-4 mr-2" />
                     {{ isRouterConfig(selectedRouter.rawConfig) ? 'Edit Router' : 'Edit Config' }}
                 </Button>
             </div>
             <Button variant="secondary" @click="closeModal">Close</Button>
        </div>
      </div>

      <!-- Edit/Create Mode -->
      <template v-else-if="modalMode === 'create' || modalMode === 'edit'">
        <RouterForm
            v-if="modalConfigType === 'router'"
            :initial-data="modalMode === 'edit' ? selectedRouter : null"
            :siteConfig="{domain: siteConfigData?.domain ?? '', default_target: siteConfigData?.default_target}"
            @submit="handleSave"
            @cancel="handleCancelEdit"
        />
        <GenericConfigForm
            v-else
            :initial-data="modalMode === 'edit' ? selectedRouter : null"
            @submit="handleSave"
            @cancel="handleCancelEdit"
        />
      </template>
    </Modal>
  </div>
</template>
