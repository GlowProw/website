<script setup lang="ts">
import {computed, inject, onBeforeUnmount, ref, watch, type Ref} from "vue";
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";
import {useI18n} from "vue-i18n";
import {normalizeVideoUrl} from "./index";
import {useMediaViewerStore} from "~/stores/mediaViewerStore";
import MediaHoverOverlay from "../MediaHoverOverlay.vue";
import {collectEditorMedia} from "../media";
import {runMediaNodeAction, type MediaNodeAction} from "../mediaCommands";

const props = defineProps(nodeViewProps)

const {t} = useI18n()
const mediaViewerStore = useMediaViewerStore()

const openVideoEditor = inject<(src: string, updateFn: (src: string) => void) => void>('openVideoEditor', undefined)
const injectedIsEditable = inject<Ref<boolean>>('isEditable', ref(true))
const isEditable = computed(() => Boolean(injectedIsEditable.value && props.editor?.isEditable))

const resolved = computed(() => normalizeVideoUrl(props.node.attrs.src || ''))
const embedSrc = computed(() => resolved.value.ok && resolved.value.embed ? resolved.value.url || '' : '')
const isDirectVideo = computed(() => Boolean(resolved.value.direct))
const externalUrl = computed(() => resolved.value.ok && !resolved.value.embed ? resolved.value.url || '' : '')
const externalHost = computed(() => {
  try {
    return new URL(externalUrl.value).hostname
  } catch {
    return ''
  }
})

// 鼠标悬浮状态
const isHovering = ref(false)
// 键盘聚焦状态
const isFocused = ref(false)
// 触屏点按唤出操作层的状态
const tapRevealed = ref(false)
// 操作层被手动收起的状态
const isOverlayDismissed = ref(false)
// 悬浮操作层显隐状态
const overlayOpen = ref(false)
// 收起后短暂锁定悬浮恢复，避开菜单关闭动画期间的鼠标进出抖动
const isRevealLocked = ref(false)
// 收起后鼠标是否真正离开过卡片区域，只有离开再移入才恢复面板
const hasLeftSinceDismiss = ref(false)
let revealLockTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 短暂锁定操作层恢复，避免菜单关闭动画期间鼠标重新进入导致面板立刻弹出
 * @param duration 锁定毫秒数
 */
const lockReveal = (duration = 400) => {
  isRevealLocked.value = true
  if (revealLockTimer) clearTimeout(revealLockTimer)
  revealLockTimer = setTimeout(() => {
    isRevealLocked.value = false
    revealLockTimer = null
  }, duration)
}

onBeforeUnmount(() => {
  if (revealLockTimer) clearTimeout(revealLockTimer)
})

watch([isHovering, isFocused, tapRevealed, isOverlayDismissed], ([hovering, focused, tapped, dismissed]) => {
  overlayOpen.value = Boolean((hovering || focused || tapped) && !dismissed)
})

// 收起后只在鼠标离开卡片再重新移入时恢复，点击、右键、聚焦都不会让面板出现
watch(isHovering, (hovering, prevHovering) => {
  if (!hovering || prevHovering) return
  if (!isOverlayDismissed.value) return
  if (isRevealLocked.value || !hasLeftSinceDismiss.value) return
  isOverlayDismissed.value = false
  hasLeftSinceDismiss.value = false
})

/**
 * 鼠标离开卡片时记录状态，坐标仍在卡片内的离开（如右键菜单、进入 iframe）不算
 * @param event 鼠标离开事件
 */
const onCardMouseLeave = (event: MouseEvent) => {
  if (!isOverlayDismissed.value) return
  const card = event.currentTarget as HTMLElement | null
  const rect = card?.getBoundingClientRect?.()
  if (rect) {
    const inside = event.clientX > rect.left && event.clientX < rect.right
        && event.clientY > rect.top && event.clientY < rect.bottom
    if (inside) return
  }
  hasLeftSinceDismiss.value = true
}

/**
 * 同步悬浮操作层显隐，点击遮罩关闭时收起触屏唤出状态
 * @param value 操作层目标显隐状态
 */
const onOverlayUpdate = (value: boolean) => {
  overlayOpen.value = value
  if (!value) {
    tapRevealed.value = false
  }
}

/**
 * 键盘聚焦卡片时显示操作层，鼠标点击产生的聚焦不触发
 * @param event 聚焦事件
 */
const onFocusIn = (event: FocusEvent) => {
  const target = event.target as HTMLElement | null
  if (target?.matches?.(':focus-visible')) {
    isFocused.value = true
  }
}

/**
 * 焦点移出卡片时隐藏操作层，在卡片内部切换焦点不处理
 * @param event 失焦事件
 */
const onFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget as Node | null
  const current = event.currentTarget as HTMLElement | null
  if (next && current?.contains(next)) return
  isFocused.value = false
}

/**
 * 编辑模式下打开视频编辑弹窗
 * @param event 鼠标点击事件
 */
const onEditVideo = (event?: MouseEvent) => {
  if (event) {
    event.preventDefault()
    event.stopPropagation()
  }
  openVideoEditor?.(props.node?.attrs?.src || '', (newSrc: string) => {
    props.updateAttributes({
      src: newSrc,
    })
  })
}

/**
 * 收集富文本内所有媒体资源并在全屏媒体查看器中浏览
 */
const onPreviewMedia = () => {
  const currentSrc = props.node?.attrs?.src;
  if (!currentSrc) return;

  const mediaList = collectEditorMedia(props.editor);

  if (mediaList.length === 0 && embedSrc.value) {
    mediaList.push({
      src: currentSrc,
      type: isDirectVideo.value ? 'video' : 'iframe',
    });
  }

  if (mediaList.length === 0) return;

  let initialIndex = mediaList.findIndex((m) => m.src === currentSrc || m.src === embedSrc.value || m.src === resolved.value.url);
  if (initialIndex < 0) {
    initialIndex = 0;
  }

  mediaViewerStore.open(mediaList, initialIndex);
};

/**
 * 在新窗口打开不可内嵌的视频外链页面
 */
const onPreviewExternal = () => {
  if (!externalUrl.value || typeof window === 'undefined') return
  window.open(externalUrl.value, '_blank', 'noopener,noreferrer')
}

/**
 * 点击视频卡片：只读模式打开全屏查看器，编辑模式在触屏下点按唤出操作层
 */
const onEmbedCardClick = () => {
  if (isEditable.value) {
    if (isOverlayDismissed.value) return
    tapRevealed.value = !tapRevealed.value
    return
  }
  onPreviewMedia()
}

/**
 * 点击外链卡片：只读模式打开外部页面，编辑模式在触屏下点按唤出操作层
 */
const onExternalCardClick = () => {
  if (isEditable.value) {
    if (isOverlayDismissed.value) return
    tapRevealed.value = !tapRevealed.value
    return
  }
  onPreviewExternal()
}

/**
 * 点击无效地址卡片：仅在编辑模式下唤出操作层
 */
const onInvalidCardClick = () => {
  if (!isEditable.value) return
  if (isOverlayDismissed.value) return
  tapRevealed.value = !tapRevealed.value
}

/**
 * 收起悬浮操作层，鼠标离开后再次移入才恢复显示
 */
const onCollapseOverlay = () => {
  isOverlayDismissed.value = true
  hasLeftSinceDismiss.value = false
  tapRevealed.value = false
  isFocused.value = false
  overlayOpen.value = false
  lockReveal()
}

/**
 * 执行视频节点菜单操作
 * @param action 操作名称
 */
const onMenuAction = (action: MediaNodeAction | 'collapse') => {
  if (action === 'collapse') {
    onCollapseOverlay()
    return
  }
  runMediaNodeAction(props.editor, () => (typeof props.getPos === 'function' ? props.getPos() : undefined), action)
}
</script>

<template>
  <node-view-wrapper class="video-view-wrapper">
    <!-- 嵌入式视频卡片 S -->
    <v-hover v-if="embedSrc" v-model="isHovering" v-slot="{ props: hoverProps }">
      <v-card
          v-bind="hoverProps"
          border
          tabindex="0"
          class="my-1 bg-black video-card position-relative"
          @click="onEmbedCardClick"
          @mouseleave="onCardMouseLeave"
          @focusin="onFocusIn"
          @focusout="onFocusOut">
        <video v-if="isDirectVideo"
               :src="embedSrc"
               controls
               playsinline
               preload="metadata"
               class="video-native-player w-100"></video>
        <!-- sandbox 不授予 allow-top-navigation，防止嵌入页劫持顶层跳转 -->
        <iframe v-else :src="embedSrc" class="border-0 w-100 h-100"
                allow="fullscreen; picture-in-picture"
                allowfullscreen
                sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms allow-fullscreen"
                referrerpolicy="no-referrer-when-downgrade"
                style="min-height: 400px"></iframe>

        <!-- 指针遮罩，收起面板后移除，让点击直接作用于视频 S -->
        <div v-if="!isOverlayDismissed" class="video-pointer-shield position-absolute top-0 left-0 w-100 h-100" @click.stop="onEmbedCardClick"></div>
        <!-- 指针遮罩 E -->

        <MediaHoverOverlay
            :model-value="overlayOpen"
            :editable="isEditable"
            :show-collapse="true"
            @update:model-value="onOverlayUpdate"
            @view="onPreviewMedia"
            @edit="onEditVideo"
            @menu-action="onMenuAction">
        </MediaHoverOverlay>
      </v-card>
    </v-hover>
    <!-- 嵌入式视频卡片 E -->

    <!-- 外链视频卡片 S -->
    <v-hover v-else-if="externalUrl" v-model="isHovering" v-slot="{ props: hoverProps }">
      <v-card
          v-bind="hoverProps"
          border
          tabindex="0"
          class="my-1 w-100 pa-4 d-flex align-center ga-3 video-external-card video-external-link position-relative"
          @click="onExternalCardClick"
          @mouseleave="onCardMouseLeave"
          @focusin="onFocusIn"
          @focusout="onFocusOut">
        <v-icon icon="mdi-play-circle-outline" size="32" color="amber"></v-icon>
        <div class="text-truncate flex-grow-1">
          <div class="text-caption text-grey">{{ t('videoEmbed.externalHint') }}</div>
          <div class="text-body-2 font-weight-bold text-truncate">{{ externalHost }}</div>
          <div class="text-caption text-grey text-truncate">{{ externalUrl }}</div>
        </div>
        <v-icon icon="mdi-open-in-new" size="20" color="grey"></v-icon>

        <MediaHoverOverlay
            :model-value="overlayOpen"
            :editable="isEditable"
            :show-collapse="true"
            @update:model-value="onOverlayUpdate"
            @view="onPreviewExternal"
            @edit="onEditVideo"
            @menu-action="onMenuAction">
        </MediaHoverOverlay>
      </v-card>
    </v-hover>
    <!-- 外链视频卡片 E -->

    <!-- 无效视频地址卡片 S -->
    <div v-else class="video-invalid my-1">
      <v-hover v-model="isHovering" v-slot="{ props: hoverProps }">
        <v-card
            v-bind="hoverProps"
            variant="tonal"
            tabindex="0"
            class="w-100 pa-4 d-flex align-center ga-3 border-dashed position-relative"
            color="error"
            @click="onInvalidCardClick"
            @mouseleave="onCardMouseLeave"
            @focusin="onFocusIn"
            @focusout="onFocusOut">
          <v-icon icon="mdi-video-off-outline" size="24" color="error"></v-icon>
          <div class="text-truncate flex-grow-1">
            <div class="text-caption text-grey">{{ t('videoEmbed.invalid') }}</div>
            <div class="text-body-2 font-weight-bold text-error">{{ props.node.attrs.src }}</div>
          </div>

          <MediaHoverOverlay
              v-if="isEditable"
              :model-value="overlayOpen"
              :editable="isEditable"
              :show-view="false"
              :show-collapse="true"
              @update:model-value="onOverlayUpdate"
              @edit="onEditVideo"
              @menu-action="onMenuAction">
          </MediaHoverOverlay>
        </v-card>
      </v-hover>
    </div>
    <!-- 无效视频地址卡片 E -->

    <!-- 截图模式占位 S -->
    <div class="video-placeholder d-none">
      <v-card variant="tonal" class="w-100 pa-4 d-flex align-center ga-3 border-dashed">
        <v-icon icon="mdi-video-outline" size="24" color="amber"></v-icon>
        <div class="text-truncate">
          <div class="text-caption text-grey">Video Link</div>
          <div class="text-body-2 font-weight-bold">{{ props.node.attrs.src }}</div>
        </div>
      </v-card>
    </div>
    <!-- 截图模式占位 E -->

    <!-- 纯文本模式兜底 S -->
    <div class="video-textized d-none">
      <v-icon icon="mdi-video-outline" size="16" color="amber" class="mr-1"></v-icon>
      <a :href="props.node.attrs.src" class="text-caption text-amber opacity-80" target="_blank" rel="noopener noreferrer">{{ props.node.attrs.src }}</a>
    </div>
    <!-- 纯文本模式兜底 E -->
  </node-view-wrapper>
</template>

<style lang="less">
.video-card,
.video-external-card,
.video-invalid .v-card {
  &:focus-visible {
    outline: 2px solid #fbbf21;
    outline-offset: 2px;
  }
}

.video-pointer-shield {
  cursor: pointer;
  z-index: 1;
}

// 退格先选中视频时给出高亮，提示再按一次才会删除
.ProseMirror-selectednode {
  .video-card,
  .video-external-card,
  .video-invalid .v-card {
    outline: 2px solid #fbbf21;
    outline-offset: 2px;
  }
}

.video-native-player {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: 600px;
  background: #000;
  object-fit: contain;
}

.is-capturing {
  .video-card,
  .video-external-link {
    display: none !important;
  }
  .video-placeholder {
    display: flex !important;
  }
}

.is-textized {
  .video-card,
  .video-external-link {
    display: none !important;
  }
  .video-placeholder {
    display: none !important;
  }
  .video-textized {
    display: inline-flex !important;
    align-items: center;
  }
}
</style>

<style scoped lang="less">

</style>
