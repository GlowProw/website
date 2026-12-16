<script setup lang="ts">
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MasteryIconWidget from "@/components/snbWidget/masteryIconWidget.vue";
import MasteryName from "@/components/snbWidget/masteryName.vue";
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
                  class="item-icon">
      <MasteryIconWidget :id="node.attrs.id" size="30px" :padding="0" :margin="0" class="ma-0 rounded-lg"></MasteryIconWidget>
    </ItemSlotBase>
    <u class="u item-name text-no-wrap">
      <MasteryName :id="node.attrs.id"></MasteryName>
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

  .item-icon {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  > .item-name,
  .item-name {
    display: inline-flex;
    align-items: center;
    line-height: inherit;
    z-index: 1;
  }
}
</style>
