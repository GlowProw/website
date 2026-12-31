<script setup lang="ts">
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";

import ItemNameRarity from "@/components/snbWidget/itemNameRarity.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import ShipIconWidget from "@/components/snbWidget/shipIconWidget.vue";
import ShipName from "@/components/snbWidget/shipName.vue";
import {useTextareaLangContext} from "@/components/textarea/lang/useTextareaLangContext";

const props = defineProps(nodeViewProps)
useTextareaLangContext(props)
</script>

<template>
  <NodeViewWrapper ref="shipRoot" as="span" class="ship-span-box mx-1">
    <ItemSlotBase size="30px"
                  :is-auto-size="false"
                  :is-auto-margin="false"
                  :is-auto-padding="false"
                  :padding="0"
                  :margin="0"
                  class="ship-icon">
      <ShipIconWidget :id="props.node.attrs.id" :padding="0" class="rounded-lg"/>
    </ItemSlotBase>
    <ItemNameRarity :id="props.node.attrs.id">
      <u class="u ship-name text-no-wrap">
        <ShipName :id="props.node.attrs.id"></ShipName>
      </u>
    </ItemNameRarity>
  </NodeViewWrapper>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";

.ship-span-box {
  position: relative;
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  gap: 4px;
  line-height: 1;

  .ship-icon {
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
