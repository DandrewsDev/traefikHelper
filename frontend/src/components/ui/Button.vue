<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'secondary', 'outline', 'ghost', 'danger'].includes(value),
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['xs', 'sm', 'md', 'lg'].includes(value),
  },
  block: {
    type: Boolean,
    default: false
  }
})

const baseClasses = "inline-flex items-center justify-center rounded-lg font-medium transition-colors focus:ring-2 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none"

const variantClasses = {
  primary: "bg-primary text-white hover:bg-primary-hover focus:ring-primary",
  secondary: "bg-secondary/10 text-secondary-foreground hover:bg-secondary/20 focus:ring-secondary",
  outline: "border border-border bg-transparent hover:bg-surface text-gray-300 focus:ring-gray-500",
  ghost: "bg-transparent hover:bg-surface text-gray-400 hover:text-white focus:ring-gray-500",
  danger: "bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20 focus:ring-red-500"
}

const sizeClasses = {
  xs: "h-6 px-2 text-xs",
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 py-2 text-sm",
  lg: "h-12 px-6 text-base",
}

const classes = computed(() => {
  return [
    baseClasses,
    variantClasses[props.variant],
    sizeClasses[props.size],
    props.block ? 'w-full' : ''
  ].join(' ')
})
</script>

<template>
  <button :class="classes">
    <slot />
  </button>
</template>
