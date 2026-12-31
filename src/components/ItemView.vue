<script setup lang="ts">
import {computed, ref, watch} from "vue"
import {useI18n} from "vue-i18n";

import {useNoticeStore} from "~/stores/noticeStore";

import type {ContentSelectorOption} from "@/assets/types/Codex";

import AssemblyClassificationShowList from "@/components/AssemblyClassificationShowList.vue";

export interface OpenPanelOptions {
  title?: string
  filterFun?: (item: any) => boolean
  value?: any
  multiple?: boolean
  multipleMax?: number
  onFinish?: (id: any, data?: any) => void
  [key: string]: any
}

const props = withDefaults(defineProps<{
  /**
   * 是否开启多选，默认关闭
   */
  multiple?: boolean
  /**
   * 多选时的最大选择数量，默认 5；未开启多选时固定为 1
   */
  multipleMax?: number
  /**
   * 自定义标题（如“插入船只”、“插入武器”等）
   */
  title?: string
  /**
   * 默认内容大类类型
   */
  type?: ContentSelectorOption
  /**
   * 默认标签集合
   */
  tags?: any[]
  /**
   * 自定义数据过滤函数
   */
  filterFun?: (item: any) => boolean
  /**
   * 绑定或初始值
   */
  modelValue?: any
}>(), {
  multiple: false,
  multipleMax: 5,
  title: '',
  type: 'item',
  tags: () => [],
  filterFun: (i: any) => true,
  modelValue: ''
})

const {t} = useI18n(),
    emit = defineEmits<{
      (e: 'finish', id: any, data?: any): void
      (e: 'update:modelValue', value: any): void
      (e: 'close'): void
      (e: 'select', data: any): void
    }>(),
    noticeStore = useNoticeStore()

let model = ref(false),
    value = ref<any>(props.multiple ? [] : (props.modelValue || "")),
    type = ref<ContentSelectorOption>(props.type || "item"),
    tags = ref<any[]>(props.tags ? [...props.tags] : []),
    panelTitle = ref<string>(''),
    panelFilterFun = ref<(item: any) => boolean>(props.filterFun || ((i: any) => true)),
    panelMultiple = ref<boolean | null>(null),
    panelMultipleMax = ref<number | null>(null)

let panelCallback: ((id: any, data?: any) => void) | null = null

/**
 * 实际是否为多选模式
 */
const isMultiple = computed(() => panelMultiple.value !== null ? panelMultiple.value : props.multiple)

/**
 * 当前允许选择的最大数量
 */
const maxSelectable = computed(() => isMultiple.value
    ? Math.max(1, Number(panelMultipleMax.value ?? props.multipleMax) || 5)
    : 1)

/**
 * 当前已选数量
 */
const selectedCount = computed(() => Array.isArray(value.value) ? value.value.length : (value.value ? 1 : 0))

/**
 * 是否已有可提交的选中项
 */
const hasSelection = computed(() => {
  if (!isMultiple.value) {
    if (typeof value.value === 'object' && value.value !== null) {
      return Boolean(value.value.id || value.value.category || Object.keys(value.value).length > 0)
    }
    return Boolean(value.value)
  }
  return Array.isArray(value.value)
      ? value.value.length > 0
      : Boolean(value.value)
})

/**
 * 显示标题
 */
const currentTitle = computed(() => {
  if (panelTitle.value) return panelTitle.value
  if (props.title) return props.title
  return ''
})

/**
 * 选择数量达到上限
 * @param max 最大数量
 */
const onSelectionLimit = (max: number) => {
  noticeStore.warning(t('basic.selectedLimitReached', {max}))
}

/**
 * 物品点击事件
 * 单选模式下：点击物品即选中并立即提交关闭（兼容旧版配装厂与物品插入的高效单选体验）
 * 多选模式下：由 AssemblyClassificationShowList 自行切换复选状态，此处不做提前关闭
 */
const onClickSelectItem = (itemData: any) => {
  if (!isMultiple.value) {
    onFinish(itemData)
  }
}

/**
 * 完成
 * @param data 单选为数据对象，多选为数据对象数组
 */
const onFinish = (data?: any) => {
  const currentData = data !== undefined ? data : value.value

  if (isMultiple.value) {
    // 子组件正常返回数组；兼容单个对象，避免只选一个时被当成空数组丢弃
    const selected = Array.isArray(currentData) ? currentData : (currentData ? [currentData] : [])
    const ids = selected.map((i: any) => i?.id || i)
    emit('update:modelValue', selected)
    emit('select', selected)
    emit('finish', ids, selected)
    panelCallback?.(ids, selected)
    onPanelToggle()
    return
  }

  const id = currentData?.id || currentData
  emit('update:modelValue', currentData)
  emit('select', currentData)
  emit('finish', id, currentData)
  panelCallback?.(id, currentData)
  onPanelToggle()
}

// 多选模式切换时重置已选内容，避免数组与单选对象串用
watch(() => props.multiple, (newVal) => {
  if (panelMultiple.value === null) {
    value.value = newVal ? [] : (props.modelValue || "")
  }
})

watch(() => props.modelValue, (newVal) => {
  if (panelMultiple.value === null && !props.multiple) {
    value.value = newVal || ""
  }
})

/**
 * 面板开关
 */
const onPanelToggle = () => {
  model.value = !model.value

  if (model.value === false)
    emit('close')
}

/**
 * 打开面板
 * @param tagsRaw 可选数据类型
 * @param typeRaw 大类类型
 * @param options 可选配置（标题、过滤函数、初始选中值、多选配置、独立回调等）
 */
const openPanel = (
  tagsRaw: any[] = [],
  typeRaw: ContentSelectorOption = 'item',
  options?: OpenPanelOptions
) => {
  tags.value = tagsRaw
  type.value = typeRaw;

  if (options) {
    panelTitle.value = options.title || ''
    panelFilterFun.value = options.filterFun || props.filterFun || ((i: any) => true)
    panelMultiple.value = options.multiple !== undefined ? options.multiple : null
    panelMultipleMax.value = options.multipleMax !== undefined ? options.multipleMax : null
    panelCallback = options.onFinish || null

    if (options.value !== undefined) {
      value.value = options.value
    } else {
      value.value = isMultiple.value ? [] : ''
    }
  } else {
    panelTitle.value = props.title || ''
    panelFilterFun.value = props.filterFun || ((i: any) => true)
    panelMultiple.value = null
    panelMultipleMax.value = null
    panelCallback = null
    value.value = isMultiple.value ? [] : (props.modelValue || '')
  }

  onPanelToggle()
}

/**
 * 关闭面板
 */
const onClose = () => {
  onPanelToggle()
  emit('close')
}

defineExpose({
  openPanel,
  onPanelToggle,
})

defineOptions({
  name: 'ItemView'
})
</script>

<template>
  <v-dialog v-model="model"
            max-width="1024"
            class="content-selector"
            sticky
            scrim
            footer-hide
            :title="currentTitle || t(`codex.${type}s.title`)"
            @update:modelValue="(status) => !status ? onClose() : null">
    <v-card border>
      <v-card-text class="pa-0">
        <AssemblyClassificationShowList
            v-model="value"
            :tags="tags"
            :loadDataType="type"
            :filterFun="panelFilterFun"
            :multiple="isMultiple"
            :multiple-max="maxSelectable"
            @clickSelectItem="onClickSelectItem"
            @selectionLimit="onSelectionLimit">
          <template v-slot:close>
            <v-btn icon variant="text" class="ml-1" @click="onClose">
              <v-icon icon="mdi-close"/>
            </v-btn>
          </template>
        </AssemblyClassificationShowList>
      </v-card-text>
      <v-divider/>

      <v-card-actions>
        <span v-if="isMultiple && selectedCount > 0" class="text-caption opacity-70 ml-2">
          {{ t('basic.selectedCountLimit', {count: selectedCount, max: maxSelectable}) }}
        </span>
        <v-spacer></v-spacer>
        <v-btn @click="onClose">
          {{ t('basic.button.cancel') }}
        </v-btn>
        <v-btn @click="onFinish(value)" :disabled="!hasSelection" class="bg-amber text-black">
          {{ t('basic.button.submit') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">
@keyframes blinker {
  50% {
    opacity: 0;
  }
}

.content-selector {
  .insert-preview {
    position: absolute;
    top: -50px;
    left: 1px;
  }

  .content-selector-tab {
    margin: -10px -16px -16px -16px;

    .ivu-tabs-bar {
      margin-bottom: 0;
    }
  }

  .content-selector-row-box {
    background-color: rgba(0, 0, 0, 0.01);
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    grid-template-rows: repeat(6, 1fr);
    grid-row-gap: 10px;
    grid-column-gap: 10px;
    padding: 10px;
    margin-top: -17px;
    height: calc(100% + 17px);
    max-height: 200px;
    overflow-y: auto;

    .content-selector-item {
      width: 38px;
      height: 38px;
    }
  }
}

.content-selector-window-box {
  .ivu-modal {
    margin: 0 !important;
  }
}
</style>
