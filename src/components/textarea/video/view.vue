<script setup lang="ts">
import {computed, inject, ref, type Ref} from "vue";
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";
import {useI18n} from "vue-i18n";
import {normalizeVideoUrl} from "./index";
import {useMediaViewerStore} from "~/stores/mediaViewerStore";

const props = defineProps(nodeViewProps)

const {t} = useI18n()
const mediaViewerStore = useMediaViewerStore()

const openVideoEditor = inject<(src: string, updateFn: (src: string) => void) => void>('openVideoEditor', undefined)
const injectedIsEditable = inject<Ref<boolean>>('isEditable', ref(true))
const isEditable = computed(() => Boolean(injectedIsEditable.value && props.editor?.isEditable))

const resolved = computed(() => normalizeVideoUrl(props.node.attrs.src || ''))
const embedSrc = computed(() => resolved.value.ok && resolved.value.embed ? resolved.value.url || '' : '')
const externalUrl = computed(() => resolved.value.ok && !resolved.value.embed ? resolved.value.url || '' : '')
const externalHost = computed(() => {
    try {
        return new URL(externalUrl.value).hostname
    } catch {
        return ''
    }
})

/**
 * 编辑模式下打开视频编辑弹窗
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

  const mediaList: Array<{ src: string; type: 'image' | 'video' | 'iframe' }> = [];

  if (props.editor) {
    try {
      props.editor.state.doc.descendants((node: any) => {
        if (node.type.name === 'Img' && node.attrs?.src) {
          mediaList.push({
            src: node.attrs.src,
            type: 'image',
          });
        } else if (node.type.name === 'Video' && node.attrs?.src) {
          mediaList.push({
            src: node.attrs.src,
            type: 'video',
          });
        }
      });
    } catch {
      // 容错降级
    }
  }

  if (mediaList.length === 0) {
    mediaList.push({
      src: currentSrc,
      type: embedSrc.value ? 'iframe' : 'video',
    });
  }

  let initialIndex = mediaList.findIndex((m) => m.src === currentSrc);
  if (initialIndex < 0) {
    initialIndex = 0;
  }

  mediaViewerStore.open(mediaList, initialIndex);
};
</script>

<template>
  <node-view-wrapper class="video-view-wrapper">
    <!-- 嵌入式视频卡片 S -->
    <v-card v-if="embedSrc" border class="my-1 bg-black video-card position-relative" @click="isEditable ? onEditVideo($event) : null">
      <template v-if="!isEditable">
        <v-btn
            icon="mdi-fullscreen"
            variant="tonal"
            size="small"
            color="white"
            class="position-absolute top-0 right-0 ma-2 z-10"
            :title="t('mediaViewer.original')"
            @click="onPreviewMedia">
        </v-btn>
      </template>
      <!-- sandbox 不授予 allow-top-navigation，防止嵌入页劫持顶层跳转 -->
      <iframe :src="embedSrc" class="border-0 w-100 h-100"
              allow="fullscreen; picture-in-picture"
              allowfullscreen
              sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms allow-fullscreen"
              referrerpolicy="no-referrer-when-downgrade"
              style="min-height: 400px"></iframe>

      <!-- 编辑模式点击遮罩：阻止 iframe 抢走点击，并提供编辑提示 -->
      <div v-if="isEditable"
           class="video-edit-overlay position-absolute fill-height w-100 d-flex flex-column align-center justify-center cursor-pointer top-0 left-0"
           @click.stop.prevent="onEditVideo">
        <v-chip color="amber" variant="flat" size="small" prepend-icon="mdi-pencil" class="font-weight-bold">
          {{ t('basic.button.edit') || '编辑视频' }}
        </v-chip>
      </div>
    </v-card>
    <!-- 嵌入式视频卡片 E -->

    <!-- 目标站点禁止被 iframe 内嵌（frame-ancestors 'self'），渲染为外链卡片 -->
    <div v-else-if="externalUrl"
         class="video-external-link my-1 text-decoration-none d-block cursor-pointer"
         @click="isEditable ? onEditVideo($event) : null">
      <a v-if="!isEditable" :href="externalUrl" target="_blank" rel="noopener noreferrer" class="text-decoration-none d-block">
        <v-card border class="w-100 pa-4 d-flex align-center ga-3 video-external-card">
          <v-icon icon="mdi-play-circle-outline" size="32" color="amber"></v-icon>
          <div class="text-truncate flex-grow-1">
            <div class="text-caption text-grey">{{ t('videoEmbed.externalHint') }}</div>
            <div class="text-body-2 font-weight-bold text-truncate">{{ externalHost }}</div>
            <div class="text-caption text-grey text-truncate">{{ externalUrl }}</div>
          </div>
          <v-icon icon="mdi-open-in-new" size="20" color="grey"></v-icon>
        </v-card>
      </a>
      <v-card v-else border class="w-100 pa-4 d-flex align-center ga-3 video-external-card position-relative">
        <v-icon icon="mdi-play-circle-outline" size="32" color="amber"></v-icon>
        <div class="text-truncate flex-grow-1">
          <div class="text-caption text-grey">{{ t('videoEmbed.externalHint') }}</div>
          <div class="text-body-2 font-weight-bold text-truncate">{{ externalHost }}</div>
          <div class="text-caption text-grey text-truncate">{{ externalUrl }}</div>
        </div>
        <v-chip color="amber" size="x-small" variant="flat" prepend-icon="mdi-pencil" class="font-weight-bold">
          {{ t('basic.button.edit') || '编辑视频' }}
        </v-chip>
      </v-card>
    </div>

    <div v-else class="video-invalid my-1 cursor-pointer" @click="isEditable ? onEditVideo($event) : null">
      <v-card variant="tonal" class="w-100 pa-4 d-flex align-center ga-3 border-dashed" color="error">
        <v-icon icon="mdi-video-off-outline" size="24" color="error"></v-icon>
        <div class="text-truncate flex-grow-1">
          <div class="text-caption text-grey">{{ t('videoEmbed.invalid') }}</div>
          <div class="text-body-2 font-weight-bold text-error">{{ props.node.attrs.src }}</div>
        </div>
        <v-chip v-if="isEditable" color="error" size="x-small" variant="flat" prepend-icon="mdi-pencil">
          {{ t('basic.button.edit') || '编辑视频' }}
        </v-chip>
      </v-card>
    </div>

    <div class="video-placeholder d-none">
      <v-card variant="tonal" class="w-100 pa-4 d-flex align-center ga-3 border-dashed">
        <v-icon icon="mdi-video-outline" size="24" color="amber"></v-icon>
        <div class="text-truncate">
          <div class="text-caption text-grey">Video Link</div>
          <div class="text-body-2 font-weight-bold">{{ props.node.attrs.src }}</div>
        </div>
      </v-card>
    </div>
    <div class="video-textized d-none">
      <v-icon icon="mdi-video-outline" size="16" color="amber" class="mr-1"></v-icon>
      <a :href="props.node.attrs.src" class="text-caption text-amber opacity-80" target="_blank" rel="noopener noreferrer">{{ props.node.attrs.src }}</a>
    </div>
  </node-view-wrapper>
</template>

<style lang="less">
.video-edit-overlay {
  background: rgba(0, 0, 0, 0.45);
  transition: all 0.2s ease;
  z-index: 5;

  &:hover {
    background: rgba(0, 0, 0, 0.65);
  }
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
