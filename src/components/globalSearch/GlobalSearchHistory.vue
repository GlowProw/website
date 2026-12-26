<script setup lang="ts">
import {useI18n} from 'vue-i18n'

defineProps<{
  /**
   * 历史查询列表
   */
  history: string[]
}>()

const emit = defineEmits<{
  (e: 'apply', query: string): void
  (e: 'clear'): void
}>()

const {t} = useI18n()
</script>

<template>
  <div>
    <div class="globalSearchHistory-header">
      <span class="text-caption text-medium-emphasis">
        {{ t('search.recentSearches') }}
      </span>
      <v-btn
          variant="text"
          size="small"
          @click="emit('clear')">
        {{ t('basic.button.reset') }}
      </v-btn>
    </div>

    <div class="globalSearchHistory-list">
      <v-chip
          v-for="(historyItem, index) in history"
          :key="index"
          variant="flat"
          size="small"
          @click="emit('apply', historyItem)"
          class="ma-1">
        {{ historyItem }}
      </v-chip>
    </div>
  </div>
</template>

<style scoped lang="less">
.globalSearchHistory {
  &-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  &-list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 8px;
  }
}
</style>
