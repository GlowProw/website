<script setup lang="ts">
import {computed} from "vue";
import {useI18n} from "vue-i18n";

import type {MaterialTreeNode} from "@/assets/types/Calculator";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MaterialIconWidget from "@/components/snbWidget/materialIconWidget.vue";
import MaterialName from "@/components/snbWidget/materialName.vue";

const {t} = useI18n()

const props = defineProps<{
  node: MaterialTreeNode
  depth: number
  nodeKey: string
  expandedNodes: Set<string>
}>()

const emit = defineEmits<{
  toggle: [key: string]
  excluded: [key: any]
}>()

const isExpanded = computed(() => props.expandedNodes.has(props.nodeKey))

/**
 * 处理节点展开收起
 */
const onToggle = () => {
  emit('toggle', props.nodeKey)
};

/**
 * 处理子节点展开收起
 *
 * @param {string} key 节点标识
 */
const onChildToggle = (key: string) => {
  emit('toggle', key)
};

/**
 * 处理添加排除节点
 *
 * @param {string} key 节点标识
 */
const onAddExcluded = (key: string) => {
  emit('excluded', key);
};
</script>

<template>
  <div class="tree-node" :style="{ paddingLeft: depth * 24 + 'px' }">
    <div
        class="tree-node-row d-flex align-center ga-2 py-1"
        :class="{'tree-node-excluded': node.isExcluded}"
        @click="onToggle">
      <v-icon
          v-if="node.children.length > 0 && !node.isExcluded"
          :icon="isExpanded ? 'mdi-chevron-down' : 'mdi-chevron-right'"
          size="16"
          class="cursor-pointer flex-shrink-0"/>
      <div v-else style="width: 16px;" class="flex-shrink-0"/>

      <ItemSlotBase size="30px" class="flex-shrink-0">
        <MaterialIconWidget :id="node.id" :padding="0" :margin="0"/>
      </ItemSlotBase>

      <div class="text-body-2 flex-grow-1 d-flex singe-line align-center ga-1">
        <MaterialName :id="node.id"/>
        <v-chip v-if="node.isExcluded" size="x-small" color="orange" variant="tonal">{{ t('calculator.ui.excluded') }}</v-chip>
      </div>

      <v-chip v-if="!node.isExcluded"
              @click="onAddExcluded(node.id)"
              class="item-excluded"
              size="x-small" color="orange" variant="tonal">
        {{ t('calculator.ui.addToExclude') }}
      </v-chip>

      <span class="text-body-2 font-weight-bold text-amber">
        <u class="u">{{ node.quantity }}</u>
      </span>
    </div>

    <template v-if="isExpanded && node.children.length > 0">
      <TreeNodeItem
          v-for="(child, cIndex) in node.children"
          :key="nodeKey + '/' + child.id + '-' + cIndex"
          :node="child"
          :depth="depth + 1"
          :node-key="nodeKey + '/' + child.id + '-' + cIndex"
          :expanded-nodes="expandedNodes"
          @toggle="onChildToggle"
          @excluded="onAddExcluded"
      />
    </template>
  </div>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";

.tree-node {
  .tree-node-row {
    border-radius: 4px;
    padding: 2px 8px;
    cursor: pointer;
    transition: background-color 0.15s;

    &:hover {
      background-color: rgba(255, 255, 255, 0.04);
    }

    &.tree-node-excluded {
      opacity: 0.6;
    }

    &:hover .item-excluded {
      display: inherit;
    }

    .item-excluded {
      display: none;
    }
  }
}
</style>
