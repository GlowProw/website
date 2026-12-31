<script setup lang="ts">
import {watch} from "vue";
import {onBeforeRouteLeave, useRoute} from "vue-router";

import {use_full_screen} from '@/assets/sripts/use_full_screen'

const props = defineProps<{ viewRef?: any }>(),
    {
      isFullscreen,
      toggleFullscreen,
      isSupported
    } = use_full_screen(props.viewRef),
    route = useRoute(),
    emit = defineEmits(['update:isFull'])

onBeforeRouteLeave((to, from, next) => {
  if (isFullscreen.value) {
    toggleFullscreen().then(() => {
      next()
    })
  } else {
    next()
  }
})

watch(() => isFullscreen.value, (value) => {
  emit('update:isFull', value)
})

const onToggle = async () => {
  await toggleFullscreen()
}

defineOptions({
  name: 'FullscreenBtn'
})
</script>

<template>
  <v-btn tile stacked density="compact"
         v-if="isSupported"
         class="fullscreen-toggle"
         :class="{ 'fullscreen-active': isFullscreen }"
         @click="onToggle">
    <span class="fullscreen-icon">
      <v-icon v-if="!isFullscreen">mdi-fullscreen</v-icon>
      <v-icon v-else>mdi-fullscreen-exit</v-icon>
    </span>
  </v-btn>
</template>
