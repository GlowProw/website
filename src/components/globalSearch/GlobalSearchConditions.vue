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
  <div class="globalSearchConditions-container">
    <div class="globalSearchConditions-header">
      <span class="text-caption text-medium-emphasis">
        {{ t('search.conditions') }}
      </span>
    </div>

    <div class="globalSearchConditions-list">
      <v-chip
          v-for="(condition, index) in conditions"
          :key="index"
          size="small"
          closable
          @click:close="emit('remove', index)"
          class="globalSearchConditions-chip">
        <span class="globalSearchConditions-field">{{ condition.field }}</span>
        <span class="globalSearchConditions-operator">{{ condition.operator }}</span>
        <span class="u">
          {{ Array.isArray(condition.value) ? condition.value.join(', ') : condition.value }}
        </span>
      </v-chip>
    </div>
  </div>
</template>

<style scoped lang="less">
.globalSearchConditions {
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
    .globalSearchConditions-field {
      font-weight: 600;
    }

    .globalSearchConditions-operator {
      margin: 0 4px;
      color: #666;
    }
  }
}
</style>
