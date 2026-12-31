<script setup lang="ts">
import {ref} from "vue"

import type {ContentSelectorOption} from "@/assets/types/Codex";

import ItemView, {OpenPanelOptions} from "@/components/ItemView.vue";

const emit = defineEmits(["finish", "close"])
const itemViewRef = ref<InstanceType<typeof ItemView> | null>(null)

const openPanel = (tagsRaw: any[] = [], typeRaw: ContentSelectorOption = 'ultimate', options?: OpenPanelOptions) => {
  itemViewRef.value?.openPanel(tagsRaw, typeRaw, options)
}

const onPanelToggle = () => {
  itemViewRef.value?.onPanelToggle()
}

defineExpose({
  openPanel,
  onPanelToggle,
})

defineOptions({
  name: "UltimateView",
})
</script>

<template>
  <ItemView
      ref="itemViewRef"
      type="ultimate"
      @finish="(id, data) => emit('finish', id, data)"
      @close="emit('close')"
  />
</template>
