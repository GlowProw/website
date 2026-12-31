<script setup lang="ts">
import {ref} from 'vue'
import {useI18n} from 'vue-i18n'

import AdvancedSearchInput from '@/components/AdvancedSearchInput.vue'
import Loading from '@/components/Loading.vue'

withDefaults(defineProps<{
  /**
   * 输入框模型值
   */
  modelValue?: string
  /**
   * 占位提示
   */
  placeholder?: string
  /**
   * 是否正在建立索引
   */
  isLoading?: boolean
  /**
   * 索引进度 0~1
   */
  progress?: number
  /**
   * 是否自动聚焦
   */
  autofocus?: boolean
}>(), {
  modelValue: '',
  placeholder: '',
  isLoading: false,
  progress: 0,
  autofocus: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'search'): void
  (e: 'update:composing', composing: boolean): void
  (e: 'composition-end'): void
}>()

const {t} = useI18n()

const inputRef = ref<InstanceType<typeof AdvancedSearchInput> | null>(null)

/**
 * 转发聚焦到内部输入框
 */
const focus = () => inputRef.value?.focus()

/**
 * 转发失焦到内部输入框
 */
const blur = () => inputRef.value?.blur()

/**
 * 设置输入框文本
 * @param value 目标文本
 */
const setValue = (value: string) => inputRef.value?.setValue(value)

/**
 * 按字段名插入高级查询字段
 * @param fieldKey 字段名
 */
const insertFieldByKey = (fieldKey: string) => inputRef.value?.insertFieldByKey(fieldKey)

/**
 * 按运算符插入高级查询运算符
 * @param operator 运算符
 */
const insertOperatorByKey = (operator: string) => inputRef.value?.insertOperatorByKey(operator)

defineExpose({
  focus,
  blur,
  setValue,
  insertFieldByKey,
  insertOperatorByKey,
})
</script>

<template>
  <div class="global-search-input-bar">
    <AdvancedSearchInput
        ref="inputRef"
        :model-value="modelValue"
        class="mb-3"
        :placeholder="placeholder"
        :autofocus="autofocus"
        @update:model-value="emit('update:modelValue', $event)"
        @search="emit('search')"
        @update:composing="emit('update:composing', $event)"
        @composition-end="emit('composition-end')"/>

    <v-progress-linear
        v-if="isLoading"
        :model-value="progress * 100"
        color="var(--main-color)"
        height="2"
        class="mt-n3 mb-2"></v-progress-linear>
    <div v-if="isLoading" class="d-flex align-center justify-center ga-2 mb-3 text-caption text-medium-emphasis">
      <Loading size="15"></Loading>
      <span>{{ t('search.indexing') }}</span>
    </div>
  </div>
</template>
