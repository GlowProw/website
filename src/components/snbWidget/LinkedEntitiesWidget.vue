<script setup lang="ts">
import type {Cosmetic, Set} from "glow-prow-data";
import {computed} from "vue";

import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import SetIconWidget from "@/components/snbWidget/setIconWidget.vue";
import SetName from "@/components/snbWidget/setName.vue";

const props = withDefaults(defineProps<{
  /**
   * 关联的装饰品或套装实体列表
   */
  linked?: Array<Cosmetic | Set>;
  /**
   * 图标尺寸
   */
  size?: number | string;
  isWidget?: boolean;
}>(), {
  linked: () => [],
  size: 50,
  isWidget: false,
});

// 规范化后的槽位尺寸
const slotSize = computed(() => typeof props.size === 'number' ? `${props.size}px` : props.size);
// 单个关联项卡片宽度
const cardWidth = computed(() => typeof props.size === 'number' ? `${props.size + 16}px` : '56px');

/**
 * 判断实体是否为套装类型
 * @param entity 关联实体
 */
const isSetEntity = (entity: Cosmetic | Set): boolean => {
  return Boolean(entity && ((entity as any)._typeStringName === 'Set' || (entity as any)._entityTypeName === 'Set'));
};

// 过滤后的有效关联实体列表
const validLinked = computed(() => (props.linked || []).filter((item: any) => Boolean(item?.id)));

defineOptions({
  name: 'LinkedEntitiesWidget'
});
</script>

<template>
  <!-- 关联内容容器 S -->
  <div v-if="validLinked.length > 0" class="linked-entities-widget">
    <div v-if="$slots.default" class="mb-6">
      <slot></slot>
    </div>
    <v-row class="ga-6 mb-2" justify="center">
      <v-card
          v-for="entity in validLinked"
          :key="`${isSetEntity(entity) ? 'set' : 'cosmetic'}-${entity.id}`"
          class="bg-transparent"
          :class="{'linked-entities-card--widget': isWidget}"
          :width="isWidget ? undefined : cardWidth">
        <ItemSlotBase :size="slotSize" class="mx-auto">
          <SetIconWidget v-if="isSetEntity(entity)" :id="entity.id"></SetIconWidget>
          <CosmeticIconWidget v-else :id="entity.id"></CosmeticIconWidget>
        </ItemSlotBase>
        <div class="mt-1 text-center" :class="isWidget ? 'text-wrap text-break' : 'singe-line'">
          <SetName v-if="isSetEntity(entity)" :id="entity.id"></SetName>
          <CosmeticName v-else :id="entity.id"></CosmeticName>
        </div>
      </v-card>
    </v-row>
  </div>
  <!-- 关联内容容器 E -->
</template>

<style scoped lang="less">
.linked-entities-widget {
  width: 100%;
}

.linked-entities-card--widget {
  width: auto !important;
  max-width: 160px;
  padding-right: 4px;
  padding-left: 4px;
}
</style>
