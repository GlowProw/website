<script setup lang="ts">
import {computed, ref} from 'vue'
import {useI18n} from 'vue-i18n'

import StandardDialog from '@/components/StandardDialog.vue'

import {TYPE_TO_I18N_KEY} from './searchMeta'
import type {SearchConfig} from './useGlobalSearch'

const props = defineProps<{
  /**
   * 搜索配置（范围与每类数量）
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
}>()

const emit = defineEmits<{
  (e: 'update:openNewWindow', value: boolean): void
  (e: 'save'): void
}>()

const {t} = useI18n()

// 搜索配置弹窗开关
const dialogOpen = ref(false)

// 触发弹窗打开并附带无障碍属性
const activatorProps = computed(() => ({
  onClick: () => {
    dialogOpen.value = true
  },
  'aria-haspopup': 'dialog' as const,
}))

// 搜索类型较多时放宽弹窗宽度，避免多列选项被窄宽度挤压
const dialogMaxWidth = computed(() => props.allTypes.length > 8 ? 720 : 560)

const openNewWindowModel = computed({
  get: () => props.openNewWindow,
  set: (value: boolean) => emit('update:openNewWindow', value),
})

/**
 * 获取类型的展示名称
 * @param type 搜索类型
 */
const getTypeLabel = (type: string) => t(TYPE_TO_I18N_KEY[type] || `codex.${type}s.title`)

/**
 * 保存配置并关闭弹窗
 */
const onSave = () => {
  emit('save')
  dialogOpen.value = false
}
</script>

<template>
  <slot name="activator" :props="activatorProps"/>

  <StandardDialog
      v-model="dialogOpen"
      :title="t('search.configTitle')"
      icon="mdi-filter"
      :max-width="dialogMaxWidth"
      class="drawer-overlay-menu"
      scrollable>
    <div class="text-caption text-grey mb-1">{{ t('search.scope') }}</div>
    <v-row no-gutters>
      <v-col cols="12" sm="6" md="4" v-for="type in allTypes" :key="type">
        <v-checkbox
            v-model="config.enabledTypes"
            :label="getTypeLabel(type)"
            :value="type"
            density="compact"
            hide-details
        ></v-checkbox>
      </v-col>
    </v-row>

    <v-divider class="my-3"></v-divider>

    <div class="text-caption text-grey mb-1">
      {{ t('search.limitPerType') }}: {{ config.limit === 0 ? t('search.infinite') : config.limit }}
    </div>
    <v-slider
        v-model="config.limit"
        :min="0"
        :max="100"
        :step="5"
        color="var(--main-color)"
        thumb-label
        density="compact"
        hide-details
    ></v-slider>

    <v-divider class="my-3"></v-divider>

    <div class="text-caption text-grey mb-1">{{ t('search.openMode') }}</div>
    <v-select
        v-model="openNewWindowModel"
        :items="[
          { title: t('search.openNewWindow'), value: true },
          { title: t('search.openCurrentWindow'), value: false }
        ]"
        item-title="title"
        item-value="value"
        density="compact"
        variant="outlined"
        hide-details
        class="mb-2"
    ></v-select>

    <template #actions>
      <v-spacer></v-spacer>
      <v-btn variant="tonal" @click="dialogOpen = false">
        {{ t('basic.button.cancel') }}
      </v-btn>
      <v-btn variant="elevated" color="amber" class="text-black" @click="onSave">
        {{ t('basic.button.submit') }}
      </v-btn>
    </template>
  </StandardDialog>
</template>
