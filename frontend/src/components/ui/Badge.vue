<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'success', 'warning', 'danger', 'info'].includes(value)
  }
})

const variantClasses = {
  default: "bg-surface border-border text-gray-400",
  success: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
  warning: "bg-amber-500/10 border-amber-500/20 text-amber-400",
  danger: "bg-red-500/10 border-red-500/20 text-red-400",
  info: "bg-blue-500/10 border-blue-500/20 text-blue-400",
}

const classes = computed(() => {
  return [
    "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
    variantClasses[props.variant]
  ].join(' ')
})
</script>

<template>
  <span :class="classes">
    <slot />
  </span>
</template>
