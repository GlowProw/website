<script setup lang="ts">
import {computed, inject, ref, watch, type Ref} from "vue";
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";
import {useMediaViewerStore} from "~/stores/mediaViewerStore";
import MediaHoverOverlay from "../MediaHoverOverlay.vue";
import {collectEditorMedia} from "../media";
import {runMediaNodeAction, type MediaNodeAction} from "../mediaCommands";

const props = defineProps(nodeViewProps);
const mediaViewerStore = useMediaViewerStore();

const openImgEditor = inject<(src: string, updateFn: (src: string) => void) => void>('openImgEditor', undefined);
const injectedIsEditable = inject<Ref<boolean>>('isEditable', ref(true));
const isEditable = computed(() => Boolean(injectedIsEditable.value && props.editor?.isEditable));

// 鼠标悬浮状态
const isHovering = ref(false);
// 键盘聚焦状态
const isFocused = ref(false);
// 触屏点按唤出操作层的状态
const tapRevealed = ref(false);
// 悬浮操作层显隐状态
const overlayOpen = ref(false);

watch([isHovering, isFocused, tapRevealed], ([hovering, focused, tapped]) => {
  overlayOpen.value = Boolean(hovering || focused || tapped);
});

/**
 * 同步悬浮操作层显隐，点击遮罩关闭时收起触屏唤出状态
 * @param value 操作层目标显隐状态
 */
const onOverlayUpdate = (value: boolean) => {
  overlayOpen.value = value;
  if (!value) {
    tapRevealed.value = false;
  }
};

/**
 * 键盘聚焦卡片时显示操作层，鼠标点击产生的聚焦不触发
 * @param event 聚焦事件
 */
const onFocusIn = (event: FocusEvent) => {
  const target = event.target as HTMLElement | null;
  if (target?.matches?.(':focus-visible')) {
    isFocused.value = true;
  }
};

/**
 * 焦点移出卡片时隐藏操作层，在卡片内部切换焦点不处理
 * @param event 失焦事件
 */
const onFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget as Node | null;
  const current = event.currentTarget as HTMLElement | null;
  if (next && current?.contains(next)) return;
  isFocused.value = false;
};

/**
 * 点击图片：只读模式打开全屏查看器，编辑模式在触屏下点按唤出操作层
 */
const onClickImage = () => {
  if (isEditable.value) {
    tapRevealed.value = !tapRevealed.value;
    return;
  }
  onPreviewImage();
};

/**
 * 点击操作层编辑图标：打开图片编辑弹窗
 * @param event 鼠标点击事件
 */
const onClickEditButton = (event: MouseEvent) => {
  if (!isEditable.value) return;
  event.preventDefault();
  event.stopPropagation();
  openImgEditor?.(props.node?.attrs?.src || '', (newSrc: string) => {
    props.updateAttributes({
      src: newSrc,
    });
  });
};

/**
 * 收集当前编辑器上下文内的所有图片与视频，并打开全屏媒体查看器
 */
const onPreviewImage = () => {
  const currentSrc = props.node?.attrs?.src;
  if (!currentSrc) return;

  const mediaList = collectEditorMedia(props.editor);

  if (mediaList.length === 0) {
    mediaList.push({
      src: currentSrc,
      type: 'image',
    });
  }

  let initialIndex = mediaList.findIndex((m) => m.src === currentSrc);
  if (initialIndex < 0) {
    initialIndex = 0;
  }

  mediaViewerStore.open(mediaList, initialIndex);
};

/**
 * 执行图片节点菜单操作
 * @param action 操作名称
 */
const onMenuAction = (action: MediaNodeAction) => {
  runMediaNodeAction(props.editor, () => (typeof props.getPos === 'function' ? props.getPos() : undefined), action);
};
</script>

<template>
  <node-view-wrapper>
    <!-- 图片卡片 S -->
    <v-hover v-model="isHovering" v-slot="{ props: hoverProps }">
      <v-card
          v-bind="hoverProps"
          border
          tabindex="0"
          class="my-3 bg-black img-card position-relative"
          :class="{ 'cursor-pointer': !isEditable }"
          @click="onClickImage"
          @focusin="onFocusIn"
          @focusout="onFocusOut">
        <v-img :src="props.node.attrs.src" max-height="400"></v-img>

        <MediaHoverOverlay
            :model-value="overlayOpen"
            :editable="isEditable"
            @update:model-value="onOverlayUpdate"
            @view="onPreviewImage"
            @edit="onClickEditButton"
            @menu-action="onMenuAction">
        </MediaHoverOverlay>
      </v-card>
    </v-hover>
    <!-- 图片卡片 E -->

    <!-- 纯文本模式兜底 S -->
    <div class="img-textized d-none">
      <v-icon icon="mdi-image-outline" size="16" color="amber" class="mr-1"></v-icon>
      <a :href="props.node.attrs.src" class="text-caption text-amber opacity-80" target="_blank" rel="noopener noreferrer">{{ props.node.attrs.src }}</a>
    </div>
    <!-- 纯文本模式兜底 E -->
  </node-view-wrapper>
</template>

<style lang="less">
.img-card {
  &:focus-visible {
    outline: 2px solid #fbbf21;
    outline-offset: 2px;
  }
}

// 退格先选中媒体时给出高亮，提示再按一次才会删除
.ProseMirror-selectednode .img-card {
  outline: 2px solid #fbbf21;
  outline-offset: 2px;
}

.is-textized {
  .img-card {
    display: none !important;
  }
  .img-textized {
    display: inline-flex !important;
    align-items: center;
  }
}
</style>

<style scoped lang="less">
</style>
