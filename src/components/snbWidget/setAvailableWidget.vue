<script setup lang="ts">
import {Cosmetic, Cosmetics} from "glow-prow-data";
import {computed} from "vue";

import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";

const props = withDefaults(defineProps<{
  id: string;
  size?: number | string;
  isWidget?: boolean;
}>(), {
  size: 50,
  isWidget: false,
});

const slotSize = computed(() => typeof props.size === 'number' ? `${props.size}px` : props.size);
const cardWidth = computed(() => typeof props.size === 'number' ? `${props.size + 16}px` : '56px');

const cosmetics = computed(() => Object.values(Cosmetics)
    .filter((i: Cosmetic) => i.set && i.set.id == props.id)
);

defineOptions({
  name: 'SetAvailableWidget'
});
</script>

<template>
  <div>
    <slot></slot>
  </div>
  <v-row class="ga-6 mb-2" justify="center">
    <v-card v-for="(i, index) in cosmetics"
            :key="index"
            class="bg-transparent"
            :class="{'set-available-card--widget': isWidget}"
            :width="isWidget ? undefined : cardWidth">
      <ItemSlotBase :size="slotSize" class="mx-auto">
        <CosmeticIconWidget :id="i.id"></CosmeticIconWidget>
      </ItemSlotBase>
      <div class="mt-1 text-center" :class="isWidget ? 'text-wrap text-break' : 'singe-line'">
        <CosmeticName :id="i.id"></CosmeticName>
      </div>
    </v-card>
  </v-row>
</template>

<style scoped lang="less">
.set-available-card--widget {
  width: auto !important;
  max-width: 160px;
  padding-right: 4px;
  padding-left: 4px;
}
</style>
