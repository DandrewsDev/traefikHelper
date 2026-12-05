import { reactive } from 'vue'

export interface Toast {
  id: number
  message: string
  tone: 'ok' | 'danger'
}

const toasts = reactive<Toast[]>([])
let nextId = 1

export const dismissToast = (id: number) => {
  const i = toasts.findIndex((t) => t.id === id)
  if (i !== -1) toasts.splice(i, 1)
}

export const useToast = () => ({
  toasts,
  show(message: string, tone: Toast['tone'] = 'ok') {
    const id = nextId++
    toasts.push({ id, message, tone })
    setTimeout(() => dismissToast(id), tone === 'danger' ? 8000 : 3500)
  },
  dismiss: dismissToast,
})
