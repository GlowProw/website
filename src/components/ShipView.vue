<script setup lang="ts">
import {ref} from "vue"

import type {ContentSelectorOption} from "@/assets/types/Codex";

import ItemView, {OpenPanelOptions} from "@/components/ItemView.vue";

const emit = defineEmits(["finish", "close"])
const itemViewRef = ref<InstanceType<typeof ItemView> | null>(null)

const openPanel = (tagsRaw: any[] = [], typeRaw: ContentSelectorOption = 'ship', options?: OpenPanelOptions) => {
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
  name: "ShipView",
})
</script>

<template>
  <ItemView
      ref="itemViewRef"
      type="ship"
      @finish="(id, data) => emit('finish', id, data)"
      @close="emit('close')"
  />
</template>
