<script setup lang="ts">
import {Cosmetic, Cosmetics} from "glow-prow-data";
import {computed} from "vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";

const props = withDefaults(defineProps<{
  id: string;
  size?: number | string;
}>(), {
  size: 40,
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
  <div class="mb-10">
    <slot></slot>
  </div>
  <v-row class="ga-6 mb-2" justify="center">
    <v-card v-for="(i, index) in cosmetics" :key="index" class="bg-transparent" :width="cardWidth">
      <ItemSlotBase :size="slotSize" class="mx-auto">
        <CosmeticIconWidget :id="i.id"></CosmeticIconWidget>
      </ItemSlotBase>
      <div class="mt-1 text-center singe-line">
        <CosmeticName :id="i.id"></CosmeticName>
      </div>
    </v-card>
  </v-row>
</template>

<style scoped lang="less">

</style>
