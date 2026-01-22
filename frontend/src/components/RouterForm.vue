<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue'
import Input from './ui/Input.vue'
import Button from './ui/Button.vue'

const props = defineProps<{
  initialData?: {
    name: string
    rawConfig: Record<string, string>
  } | null
  siteConfig: {
    domain: string,
    default_target?: string,
  }
}>()

const emit = defineEmits(['submit', 'cancel'])

const formData = ref({
  name: '',
  domain: '',
  service: '', // internal-api@file
  targetUrl: '',
  entrypoints: 'websecure',
  middlewares: '',
  certresolver: 'certy',
  tlsEnabled: true
})

const isEditing = computed(() => !!props.initialData)

// Reactively update Service when Name changes (only for new routers)
watch(() => formData.value.name, (newName) => {
  if (!props.initialData) {
     formData.value.service = newName ? `${newName}@redis` : ''
    formData.value.domain = newName ? `${newName}.` + props.siteConfig.domain : ''
  }
})

onMounted(() => {
  if (!props.initialData) {
    formData.value.targetUrl = props.siteConfig.default_target ?? '';
  }
})

// Initialize form from props
watch(() => props.initialData, (newVal) => {
    if (newVal) {
        formData.value.name = newVal.name
        const raw = newVal.rawConfig

        // Extract Domain from Rule: Host(`example.com`)
        let rule = ''
        for(const k in raw) {
            if(k.endsWith('/rule')) rule = raw[k] || ''
        }
        const hostMatch = rule.match(/Host\(`([^`]+)`\)/)
        formData.value.domain = (hostMatch && hostMatch[1]) ? hostMatch[1] : rule

        // Extract Service
        for(const k in raw) {
            if(k.endsWith('/service')) formData.value.service = raw[k] || ''
        }

        // Extract Middlewares
        for(const k in raw) {
            if(k.endsWith('/middlewares')) formData.value.middlewares = raw[k] || ''
        }

        // Extract Target URL (Service definition check)
         for(const k in raw) {
            if(k.endsWith('/loadbalancer/servers/0/url')) formData.value.targetUrl = raw[k] || ''
        }

       // Extract EntryPoints
       const eps = []
       for(const k in raw) {
           if(k.includes('/entrypoints/')) eps.push(raw[k] || '')
       }
       // If no individual entrypoints found, check if user saved comma separated (unlikely in KV but possible in some setups) or just defaults
       if (eps.length > 0) {
           formData.value.entrypoints = eps.join(', ')
       }


       // Extract CertResolver / TLS
       let hasTls = false
       let resolver = 'certy' // Default
       for (const k in raw) {
           if (k.endsWith('/tls/certresolver')) {
               resolver = raw[k] || 'certy'
               hasTls = true
           }
       }

       formData.value.certresolver = resolver
       formData.value.tlsEnabled = hasTls || eps.includes('websecure')
       if (!hasTls && !eps.includes('websecure')) {
           formData.value.tlsEnabled = true
       }
    } else {
        // Reset defaults for add
        formData.value = {
            name: '',
            domain: '',
            service: '',
            targetUrl: '',
            entrypoints: 'websecure',
            middlewares: '',
            certresolver: 'certy',
            tlsEnabled: true
        }
    }
}, { immediate: true })

const handleSubmit = () => {
  const name = formData.value.name
  if (!name) return

  const config: Record<string, string> = {}
  const prefix = `traefik/http/routers/${name}`

  // Rule
  const domain = formData.value.domain.trim()
  config[`${prefix}/rule`] = domain.includes('Host(') ? domain : `Host(\`${domain}\`)`

  // Service
  config[`${prefix}/service`] = formData.value.service

  // Target URL (Service definition)
  if (formData.value.targetUrl) {
      // Assuming 1:1 router:service mapping where service name matches router name
      const servicePrefix = `traefik/http/services/${name}`
      config[`${servicePrefix}/loadbalancer/servers/0/url`] = formData.value.targetUrl
  }

  // EntryPoints
  // Split by comma
  const eps = formData.value.entrypoints.split(',').map(s => s.trim()).filter(s => s)
  eps.forEach((ep, index) => {
      config[`${prefix}/entrypoints/${index}`] = ep
  })

  // Middlewares
  if (formData.value.middlewares) {
      config[`${prefix}/middlewares`] = formData.value.middlewares
  }

  // TLS
  if (formData.value.tlsEnabled) {
      config[`${prefix}/tls/certresolver`] = formData.value.certresolver
  }

  emit('submit', { name, config })
}
</script>

<template>
  <form @submit.prevent="handleSubmit" class="space-y-4">
    <div class="grid grid-cols-1 gap-4">
      <Input
        v-model="formData.name"
        label="Router Name"
        placeholder="my-router"
        :disabled="isEditing"
        required
      />

      <Input
        v-model="formData.domain"
        label="Domain"
        placeholder="example.com"
        required
      />

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
            v-model="formData.service"
            label="Service Value"
            placeholder="my-router@redis"
            required
        />
        <Input
            v-model="formData.targetUrl"
            label="Target URL"
            placeholder="http://10.0.1.20:8080"
          />
      </div>

      <div class="grid grid-cols-2 gap-4">
          <Input
            v-model="formData.entrypoints"
            label="Entry Points"
            placeholder="websecure"
          />

          <Input
            v-model="formData.certresolver"
            label="Cert Resolver"
            placeholder="certy"
          />
      </div>

      <!-- Middlewares -->
      <Input
        v-model="formData.middlewares"
         label="Middlewares"
         placeholder="auth-middleware, compression"
      />

      <!-- TLS Toggle (Simple Checkbox) -->
       <label class="flex items-center space-x-2 cursor-pointer">
        <input type="checkbox" v-model="formData.tlsEnabled" class="form-checkbox text-primary rounded border-gray-600 bg-[#161b22] focus:ring-primary focus:ring-offset-gray-900">
        <span class="text-sm font-medium text-gray-300">Enable TLS</span>
      </label>
    </div>

    <div class="flex justify-end space-x-3 mt-6 pt-4 border-t border-gray-800">
      <Button variant="ghost" type="button" @click="emit('cancel')">
        Cancel
      </Button>
      <Button variant="primary" type="submit">
        Save Router
      </Button>
    </div>
  </form>
</template>
