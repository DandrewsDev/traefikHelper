<script setup lang="ts">
import RouterConfigs from './views/RouterConfigs.vue'
</script>

<template>
  <main class="flex-1 overflow-auto relative">
    <div class="w-full h-full p-4 lg:p-8 max-w-7xl mx-auto">
      <RouterConfigs />
    </div>
  </main>
</template>

<style>
/* Global scrollbar styling */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #2E323F;
  border-radius: 4px;
}
::-webkit-scrollbar-thumb:hover {
  background: #3f4454;
}
</style>
