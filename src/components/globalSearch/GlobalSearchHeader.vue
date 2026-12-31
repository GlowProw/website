<script setup lang="ts">
import {useI18n} from 'vue-i18n'

import GlobalSearchFilterMenu from './GlobalSearchFilterMenu.vue'

import type {SearchConfig} from './useGlobalSearch'

withDefaults(defineProps<{
  /**
   * 快捷键组合
   */
  hotkey?: string[]
  /**
   * 是否展示快捷键提示
   */
  showHotkey?: boolean
  /**
   * 搜索配置
   */
  config: SearchConfig
  /**
   * 是否在新窗口打开结果
   */
  openNewWindow: boolean
  /**
   * 全部可选搜索类型
   */
  allTypes: string[]
}>(), {
  hotkey: () => [],
  showHotkey: false,
})

const emit = defineEmits<{
  (e: 'update:openNewWindow', value: boolean): void
  (e: 'save'): void
}>()

const {t} = useI18n()
</script>

<template>
  <!-- 搜索标题栏：抽屉与独立搜索页共用同一布局 -->
  <v-row class="search-header mb-1" no-gutters align="center">
    <v-col cols="auto" class="font-weight-bold text-h5">
      <span class="opacity-80">{{ t('search.title') }}</span>
    </v-col>

    <v-col cols="auto" class="d-flex ga-2 align-center ml-5" v-if="showHotkey">
      <template v-for="(key, index) in hotkey" :key="index">
        <v-chip variant="tonal" density="comfortable">{{ key }}</v-chip>
        <template v-if="index == 0">
          <v-icon>mdi-plus</v-icon>
        </template>
      </template>
    </v-col>

    <v-spacer></v-spacer>

    <!-- 搜索筛选配置 -->
    <v-col cols="auto" class="ml-10">
      <GlobalSearchFilterMenu
          :config="config"
          :open-new-window="openNewWindow"
          :all-types="allTypes"
          @update:open-new-window="emit('update:openNewWindow', $event)"
          @save="emit('save')">
        <template #activator="{ props: menuProps }">
          <div v-bind="menuProps" class="cursor-pointer">
            <v-icon>mdi-filter</v-icon>
            <v-icon>mdi-dots-vertical</v-icon>
          </div>
        </template>
      </GlobalSearchFilterMenu>
    </v-col>

    <v-col cols="auto" v-if="$slots.close">
      <slot name="close"></slot>
    </v-col>
  </v-row>
</template>
