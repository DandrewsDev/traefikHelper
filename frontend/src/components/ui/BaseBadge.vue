<script setup lang="ts">
import { computed } from 'vue'

type Variant = 'default' | 'accent' | 'ok' | 'warn' | 'danger'

const props = withDefaults(defineProps<{ variant?: Variant; mono?: boolean }>(), {
  variant: 'default',
  mono: false,
})

const variantClasses: Record<Variant, string> = {
  default: 'bg-ink/[0.06] text-muted',
  accent: 'bg-accent/12 text-accent',
  ok: 'bg-ok/12 text-ok',
  warn: 'bg-warn/12 text-warn',
  danger: 'bg-danger/12 text-danger',
}

const classes = computed(() => [
  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap',
  variantClasses[props.variant],
  props.mono ? 'font-mono' : '',
])
</script>

<template>
  <span :class="classes"><slot /></span>
</template>
