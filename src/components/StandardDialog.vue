<script lang="ts">
/**
 * 最近一次点击的触发元素状态（全局单例，供所有 StandardDialog 复用）
 */
interface StandardDialogAnchorState {
  element: HTMLElement | null
  time: number
}

const ANCHOR_STATE_KEY = '__glow_prow_standard_dialog_anchor__'

/**
 * 获取全局共享的点击锚点状态，避免每个弹窗实例重复绑定监听
 */
const getAnchorState = (): StandardDialogAnchorState => {
  if (typeof window === 'undefined') return {element: null, time: 0}
  const holder = window as unknown as Record<string, StandardDialogAnchorState | undefined>
  if (!holder[ANCHOR_STATE_KEY]) {
    const state: StandardDialogAnchorState = {element: null, time: 0}
    document.addEventListener('click', (event) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const matched = target.closest<HTMLElement>(
          'button, a, [role="button"], .v-btn, .v-icon-btn, .cursor-pointer, .v-list-item'
      )
      state.element = matched || (target instanceof HTMLElement ? target : null)
      state.time = Date.now()
    }, true)
    holder[ANCHOR_STATE_KEY] = state
  }
  return holder[ANCHOR_STATE_KEY] as StandardDialogAnchorState
}

/**
 * 获取最近一次点击且仍在文档中的锚点元素
 */
const getLastClickAnchor = (): HTMLElement | null => {
  const state = getAnchorState()
  if (!state.element || Date.now() - state.time > 800) return null
  if (!state.element.isConnected) return null
  return state.element
}

// 模块加载后立即安装全局点击监听，保证首次点击打开弹窗时也能获取锚点
if (typeof window !== 'undefined') {
  getAnchorState()
}
</script>

<script setup lang="ts">
import {computed, nextTick, ref, useAttrs, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useDisplay} from 'vuetify/framework'
import {VMenu} from 'vuetify/components/VMenu'
import {VDialog} from 'vuetify/components/VDialog'
import VerticalScrollList from '@/components/VerticalScrollList.vue'

const props = withDefaults(defineProps<{
  /**
   * 是否显示弹窗
   */
  modelValue: boolean
  /**
   * 弹窗标题
   */
  title?: string
  /**
   * 标题图标
   */
  icon?: string
  /**
   * 面板宽度，未设置时回退到最大宽度
   */
  width?: number | string
  /**
   * 面板最小宽度
   */
  minWidth?: number | string
  /**
   * 面板最大宽度，传 false 表示不限制宽度
   */
  maxWidth?: number | string | false
  /**
   * 内容区域高度，对应旧版内容区的固定高度
   */
  height?: number | string
  /**
   * 内容区域最小高度
   */
  minHeight?: number | string
  /**
   * 内容区域最大高度
   */
  maxHeight?: number | string
  /**
   * 内容区域是否使用垂直滚动组件并启用边缘虚化
   */
  scrollable?: boolean
  /**
   * 是否禁止点击遮罩与 ESC 关闭
   */
  persistent?: boolean
  /**
   * 是否显示标题栏关闭按钮
   */
  showClose?: boolean
  /**
   * 内容区域附加类名
   */
  contentClass?: string
}>(), {
  title: '',
  icon: '',
  width: '',
  minWidth: '',
  maxWidth: false,
  height: '',
  minHeight: '',
  maxHeight: '',
  scrollable: false,
  persistent: false,
  showClose: true,
  contentClass: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const {t} = useI18n()
const display = useDisplay()
const attrs = useAttrs()

// 当前展开面板的锚点元素，仅在展开时根据最近一次点击解析
const activeAnchor = ref<HTMLElement | null>(null)

// 移动设备（触屏手机 / 平板）或过小视口改用居中对话框
const isMobileDevice = computed(() => {
  const platform = display.platform.value
  return (platform.touch && (platform.android || platform.ios)) || display.width.value < 600
})

// 视口空间是否足够容纳锚定面板
const hasEnoughSpace = computed(() => display.width.value >= 600 && display.height.value >= 480)

// 桌面端空间足够且存在点击位置时，在点击位置展开面板
const useAnchoredMenu = computed(() =>
    !isMobileDevice.value && hasEnoughSpace.value && !!activeAnchor.value)

/**
 * 将尺寸值统一转换为 CSS 长度
 * @param value 数字或 CSS 长度字符串
 */
const normalizeSize = (value: number | string): string => {
  if (typeof value === 'number') return `${value}px`
  const trimmed = String(value).trim()
  return /^\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}px` : trimmed
}

/**
 * 解析当前应使用的锚点元素
 */
const resolveAnchor = (): HTMLElement | null => getLastClickAnchor()

watch(() => props.modelValue, (open) => {
  if (!open) return
  const anchor = resolveAnchor()
  activeAnchor.value = anchor
  if (!anchor) return
  // 触发元素可能在打开的同时被移除（例如菜单项），下一帧失效后回退为居中对话框
  nextTick(() => {
    if (props.modelValue && activeAnchor.value === anchor && !anchor.isConnected) {
      activeAnchor.value = null
    }
  })
}, {immediate: true})

/**
 * 关闭弹窗
 */
const close = () => emit('update:modelValue', false)

// 根据设备与空间在锚定面板 / 居中对话框之间切换
const overlayComponent = computed(() => useAnchoredMenu.value ? VMenu : VDialog)

// 尺寸值是否已显式传入
const hasExplicitWidth = computed(() => props.width !== '' && props.width !== undefined)
const hasExplicitMaxWidth = computed(() =>
    props.maxWidth !== false && props.maxWidth !== '' && props.maxWidth !== undefined)

/**
 * 生成居中对话框的尺寸属性
 */
const dialogSizeProps = computed<Record<string, string>>(() => {
  const viewportMaxWidth = 'calc(100vw - 48px)'
  const sizeProps: Record<string, string> = {maxWidth: viewportMaxWidth}
  if (hasExplicitWidth.value) {
    sizeProps.width = `min(${normalizeSize(props.width)}, ${viewportMaxWidth})`
  }
  if (hasExplicitMaxWidth.value) {
    sizeProps.maxWidth = `min(${normalizeSize(props.maxWidth as number | string)}, ${viewportMaxWidth})`
  }
  if (props.minWidth !== '' && props.minWidth !== undefined) {
    sizeProps.minWidth = `min(${normalizeSize(props.minWidth)}, ${viewportMaxWidth})`
  }
  return sizeProps
})

// 锚定面板或居中对话框对应的覆盖层属性
const overlayProps = computed<Record<string, any>>(() => {
  if (useAnchoredMenu.value) {
    return {
      activator: activeAnchor.value,
      openOnClick: false,
      closeOnContentClick: false,
      closeOnBack: !props.persistent,
      persistent: props.persistent,
      location: 'bottom end',
    }
  }
  return {
    ...dialogSizeProps.value,
    persistent: props.persistent,
  }
})

/**
 * 生成锚定面板卡片的尺寸样式
 */
const menuCardStyle = computed<Record<string, string> | undefined>(() => {
  if (!useAnchoredMenu.value) return undefined
  const viewportMaxWidth = 'calc(100vw - 32px)'
  const style: Record<string, string> = {}

  if (hasExplicitWidth.value) {
    style.width = normalizeSize(props.width)
  } else if (hasExplicitMaxWidth.value) {
    style.width = normalizeSize(props.maxWidth as number | string)
  }

  if (hasExplicitWidth.value && hasExplicitMaxWidth.value) {
    style.maxWidth = `min(${normalizeSize(props.width)}, ${normalizeSize(props.maxWidth as number | string)})`
  } else if (hasExplicitMaxWidth.value) {
    style.maxWidth = `min(${normalizeSize(props.maxWidth as number | string)}, ${viewportMaxWidth})`
  } else {
    style.maxWidth = viewportMaxWidth
  }

  if (props.minWidth !== '' && props.minWidth !== undefined) {
    style.minWidth = normalizeSize(props.minWidth)
  } else if (hasExplicitWidth.value || hasExplicitMaxWidth.value) {
    style.minWidth = '320px'
  } else {
    style.minWidth = '350px'
  }
  return style
})

/**
 * 生成内容区域的尺寸样式
 */
const contentStyle = computed<Record<string, string> | undefined>(() => {
  const style: Record<string, string> = {}
  if (props.height !== '' && props.height !== undefined) {
    style.height = normalizeSize(props.height)
  }
  if (props.minHeight !== '' && props.minHeight !== undefined) {
    style.minHeight = normalizeSize(props.minHeight)
  }
  if (props.maxHeight !== '' && props.maxHeight !== undefined) {
    style.maxHeight = normalizeSize(props.maxHeight)
  }
  return Object.keys(style).length > 0 ? style : undefined
})

const componentProps = computed<Record<string, any>>(() => ({
  ...attrs,
  modelValue: props.modelValue,
  ...overlayProps.value,
}))

defineOptions({
  inheritAttrs: false,
})
</script>

<template>
  <component
      :is="overlayComponent"
      v-bind="componentProps"
      @update:model-value="emit('update:modelValue', $event)">
    <v-card
        border
        class="standard-dialog-card bg-grey-darken-4 pa-2"
        :class="{
          'standard-dialog-card--menu': useAnchoredMenu,
          'standard-dialog-card--scrollable': scrollable,
        }"
        :style="menuCardStyle">
      <v-card-title class="standard-dialog-title py-10 border rounded-lg text-center bg-black position-relative"
      :class="{'mb-4': !$slots.item}">
        <v-btn
            v-if="showClose"
            icon="mdi-close"
            variant="text"
            size="small"
            class="standard-dialog-close position-absolute top-0 right-0 ma-2"
            :aria-label="t('common.close')"
            @click="close"/>
        <slot name="title">
          <v-icon v-if="icon" size="80" class="mb-2">{{ icon }}</v-icon>
          <p v-if="title">{{ title }}</p>
        </slot>
      </v-card-title>

      <!-- 顶部卡槽 S -->
      <v-card-item v-if="$slots.item" class="standard-dialog-item pa-0 mx-n2">
        <slot name="item"></slot>
      </v-card-item>
      <!-- 顶部卡槽 E -->

      <v-card-text
          class="standard-dialog-content"
          :class="contentClass"
          :style="contentStyle">
        <VerticalScrollList
            v-if="scrollable"
            :is-indicator="false"
            :is-mask="true"
            :show-controls="true"
            :btnSize="30"
            class="standard-dialog-scroll">
          <slot></slot>
        </VerticalScrollList>
        <slot v-else></slot>
      </v-card-text>

      <v-card-actions v-if="$slots.actions" class="px-4 pb-4">
        <slot name="actions"></slot>
      </v-card-actions>
    </v-card>
  </component>
</template>

<style scoped lang="less">
.standard-dialog-card {
  &--menu {
    max-height: calc(100vh - 32px);
    overflow-y: auto;
  }

  &--scrollable {
    display: flex;
    flex-direction: column;
    min-height: 0;
    max-height: calc(100vh - 48px);
    max-height: calc(100dvh - 48px);
    overflow: hidden;

    &.standard-dialog-card--menu {
      max-height: calc(100vh - 32px);
      max-height: calc(100dvh - 32px);
    }

    .standard-dialog-content {
      flex: 1 1 auto;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
  }
}

.standard-dialog-title {
  color: inherit;
}

.standard-dialog-item {
  flex: 0 0 auto;
  padding: 0;
}

.standard-dialog-scroll {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
