<script setup lang="ts">
import {useI18n} from 'vue-i18n'

import type {SearchCondition} from '@/assets/types/AdvancedQuery'

defineProps<{
  /**
   * 已解析出的查询条件列表
   */
  conditions: SearchCondition[]
}>()

const emit = defineEmits<{
  (e: 'remove', index: number): void
}>()

const {t} = useI18n()
</script>

<template>
  <div class="global-search-conditions-container">
    <div class="global-search-conditions-header">
      <span class="text-caption text-medium-emphasis">
        {{ t('search.conditions') }}
      </span>
    </div>

    <div class="global-search-conditions-list">
      <v-chip
          v-for="(condition, index) in conditions"
          :key="index"
          size="small"
          closable
          @click:close="emit('remove', index)"
          class="global-search-conditions-chip">
        <span class="global-search-conditions-field">{{ condition.field }}</span>
        <span class="global-search-conditions-operator">{{ condition.operator }}</span>
        <span class="u">
          {{ Array.isArray(condition.value) ? condition.value.join(', ') : condition.value }}
        </span>
      </v-chip>
    </div>
  </div>
</template>

<style scoped lang="less">
.global-search-conditions {
  &-container {
    padding: 12px;
    border-radius: 6px;
  }

  &-header {
    margin-bottom: 8px;
  }

  &-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &-chip {
    .global-search-conditions-field {
      font-weight: 600;
    }

    .global-search-conditions-operator {
      margin: 0 4px;
      color: #666;
    }
  }
}
</style>
