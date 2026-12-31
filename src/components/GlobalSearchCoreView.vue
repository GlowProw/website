<script setup lang="ts">
import GlobalSearchConditions from '@/components/globalSearch/GlobalSearchConditions.vue'
import GlobalSearchHeader from '@/components/globalSearch/GlobalSearchHeader.vue'
import GlobalSearchHistory from '@/components/globalSearch/GlobalSearchHistory.vue'
import GlobalSearchInputBar from '@/components/globalSearch/GlobalSearchInputBar.vue'
import GlobalSearchResults from '@/components/globalSearch/GlobalSearchResults.vue'
import GlobalSearchTips from '@/components/globalSearch/GlobalSearchTips.vue'
import {useGlobalSearch} from '@/components/globalSearch/useGlobalSearch'
import VerticalScrollList from '@/components/VerticalScrollList.vue'

const props = withDefaults(defineProps<{
      embedded?: boolean
      active?: boolean
    }>(), {
      embedded: false,
      active: true
    }),
    emit = defineEmits(['close'])

const {
  t,
  isLoading,
  progress,
  searchResult,
  allTypes,
  selectedType,
  searchConfig,
  searchOpenNewWindow,
  searchInputPropValue,
  searchQuery,
  searchSettingConfig,
  isShowHotKet,
  hotkey,
  searchHistory,
  parsedQuery,
  hasConditions,
  hasSearchContent,
  searchInputRef,
  selectedResultIndex,
  handleEnter,
  onSearchComposingChange,
  onSearchCompositionEnd,
  onSearchInputValueUpdate,
  insertFieldByKey,
  insertOperatorByKey,
  saveConfig,
  onCloseModel,
  applyHistory,
  clearHistory,
  removeCondition,
  onPage,
} = useGlobalSearch({
  active: () => props.active,
  onClose: () => emit('close'),
})

/**
 * 更新结果分类标签
 * @param value 目标分类
 */
const onUpdateSelectedType = (value: string) => {
  selectedType.value = value
}

/**
 * 立即关闭当前容器（用于“更多”跳转等需要马上收起抽屉的场景）
 */
const onCloseImmediately = () => emit('close')

/**
 * 更新结果打开方式
 * @param value 是否新窗口打开
 */
const onUpdateOpenNewWindow = (value: boolean) => {
  searchOpenNewWindow.value = value
}

defineExpose({
  onPage,
  onCloseModel
})

defineOptions({
  name: 'GlobalSearchCoreView'
})
</script>

<template>
  <!-- 抽屉内嵌布局 S -->
  <div v-if="props.embedded" class="global-search-core global-search-core--embedded d-flex flex-column">
    <div class="global-search-core-fixed flex-shrink-0">
      <GlobalSearchHeader
          :config="searchConfig"
          :open-new-window="searchOpenNewWindow"
          :all-types="allTypes"
          :hotkey="hotkey"
          :show-hotkey="isShowHotKet"
          @update:open-new-window="onUpdateOpenNewWindow"
          @save="saveConfig">
        <template #close v-if="$slots.close">
          <slot name="close"></slot>
        </template>
      </GlobalSearchHeader>

      <GlobalSearchInputBar
          ref="searchInputRef"
          :model-value="searchInputPropValue"
          :placeholder="t('search.placeholder')"
          :is-loading="isLoading"
          :progress="progress"
          autofocus
          @update:model-value="onSearchInputValueUpdate"
          @search="handleEnter"
          @update:composing="onSearchComposingChange"
          @composition-end="onSearchCompositionEnd"/>
    </div>

    <VerticalScrollList :show-controls="false" class="global-search-core-body flex-grow-1">
      <!-- 空闲面板 S -->
      <template v-if="!hasSearchContent">
        <div class="d-flex flex-wrap ga-4">
          <GlobalSearchHistory
              v-if="searchSettingConfig.searchIsLogs && searchHistory.length"
              :history="searchHistory"
              class="global-search-core-idle-panel-item flex-grow-1"
              @apply="applyHistory"
              @clear="clearHistory"/>
          <GlobalSearchTips
              v-if="searchSettingConfig.searchHint"
              class="global-search-core-idle-panel-item flex-grow-1"
              @insert-field="insertFieldByKey"
              @insert-operator="insertOperatorByKey"/>
        </div>
      </template>
      <!-- 空闲面板 E -->

      <!-- 搜索结果面板 S -->
      <template v-else>
        <GlobalSearchResults
            :search-result="searchResult"
            :selected-type="selectedType"
            :selected-result-index="selectedResultIndex"
            :search-query="searchQuery"
            @update:selected-type="onUpdateSelectedType"
            @open-item="onPage"
            @close="onCloseImmediately"/>
      </template>
      <!-- 搜索结果面板 E -->
    </VerticalScrollList>
  </div>
  <!-- 抽屉内嵌布局 E -->

  <!-- 独立页面布局 S -->
  <v-card v-else elevation="0" class="bg-transparent global-search-core-page">
    <div class="global-search-core-page-fixed">
      <GlobalSearchHeader
          :config="searchConfig"
          :open-new-window="searchOpenNewWindow"
          :all-types="allTypes"
          :hotkey="hotkey"
          :show-hotkey="isShowHotKet"
          @update:open-new-window="onUpdateOpenNewWindow"
          @save="saveConfig">
        <template #close v-if="$slots.close">
          <slot name="close"></slot>
        </template>
      </GlobalSearchHeader>

      <GlobalSearchInputBar
          ref="searchInputRef"
          :model-value="searchInputPropValue"
          :placeholder="t('search.placeholder')"
          :is-loading="isLoading"
          :progress="progress"
          autofocus
          @update:model-value="onSearchInputValueUpdate"
          @search="handleEnter"
          @update:composing="onSearchComposingChange"
          @composition-end="onSearchCompositionEnd"/>
    </div>

    <v-row class="mb-0">
      <!-- 空闲区域 S -->
      <template v-if="!hasSearchContent">
        <v-col
            cols="12"
            md="6"
            lg="6"
            v-if="searchSettingConfig.searchIsLogs && searchHistory.length"
            class="mb-4">
          <GlobalSearchHistory
              :history="searchHistory"
              @apply="applyHistory"
              @clear="clearHistory"/>
        </v-col>

        <v-col cols="12" md="6" class="mb-4" v-if="searchSettingConfig.searchHint">
          <GlobalSearchTips
              @insert-field="insertFieldByKey"
              @insert-operator="insertOperatorByKey"/>
        </v-col>
      </template>
      <!-- 空闲区域 E -->

      <!-- 搜索结果区域 S -->
      <template v-else>
        <v-col cols="12" v-if="hasConditions" class="mb-2">
          <GlobalSearchConditions
              :conditions="parsedQuery.conditions"
              @remove="removeCondition"/>
        </v-col>

        <v-col cols="12">
          <GlobalSearchResults
              :search-result="searchResult"
              :selected-type="selectedType"
              :selected-result-index="selectedResultIndex"
              :search-query="searchQuery"
              @update:selected-type="onUpdateSelectedType"
              @open-item="onPage"
              @close="onCloseModel"/>
        </v-col>
      </template>
      <!-- 搜索结果区域 E -->
    </v-row>
  </v-card>
  <!-- 独立页面布局 E -->
</template>

<style scoped lang="less">
.global-search-core {
  &--embedded {
    flex: 1 1 0;
    min-height: 0;
    overflow: hidden;
  }

  &-fixed {
    flex: 0 0 auto;
    position: relative;
    z-index: 2;
    padding-bottom: 4px;
  }

  &-body {
    flex: 1 1 0;
    min-height: 0;
    padding-right: 4px;

    :deep(.scroll-wrapper) {
      overscroll-behavior: contain;
    }
  }

  &-idle-panel-item {
    min-width: 280px;
  }

  &-page {
    overflow: visible !important;
  }

  &-page-fixed {
    position: sticky;
    top: var(--v-layout-top, 0px);
    z-index: 5;
    margin: 0 -12px 8px;
    padding: 4px 12px 8px;
  }
}
</style>
