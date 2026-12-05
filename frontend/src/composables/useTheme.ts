import { ref, watch } from 'vue'

type Theme = 'light' | 'dark'

const initial = (): Theme =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light'

const theme = ref<Theme>(initial())

watch(theme, (value) => {
  document.documentElement.classList.toggle('dark', value === 'dark')
  try {
    localStorage.setItem('theme', value)
  } catch {
    // Storage may be unavailable (private mode); the choice then lasts for this visit.
  }
})

export const useTheme = () => ({
  theme,
  toggle: () => {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  },
})
