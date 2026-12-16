<script setup lang="ts">
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import UltimateIconWidget from "@/components/snbWidget/ultimateIconWidget.vue";
import UltimateName from "@/components/snbWidget/ultimateName.vue";
import {useTextareaLangContext} from "@/components/textarea/lang/useTextareaLangContext";

const props = defineProps(nodeViewProps)
useTextareaLangContext(props)
</script>

<template>
  <node-view-wrapper :as="'span'" class="ultimate-span-box mx-1">
    <ItemSlotBase size="30px"
                  :is-auto-size="false"
                  :is-auto-margin="false"
                  :is-auto-padding="false"
                  :padding="0"
                  :margin="0"
                  class="ultimate-icon">
      <UltimateIconWidget :id="node.attrs.id" :padding="0" class="ma-0 rounded-lg"></UltimateIconWidget>
    </ItemSlotBase>
    <u class="u ship-name text-no-wrap">
      <UltimateName :id="node.attrs.id"></UltimateName>
    </u>
  </node-view-wrapper>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";

.ultimate-span-box {
  position: relative;
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  gap: 4px;
  line-height: 1;

  .ultimate-icon {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  > .ship-name,
  .ship-name {
    display: inline-flex;
    align-items: center;
    line-height: inherit;
    z-index: 1;
  }
}
</style>
