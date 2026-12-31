<script setup lang="ts">
/**
 * 新闻资讯详情弹窗组件
 * 与全站风格保持一致，采用暗色卡片、主题边框与精细字体渲染
 * 支持图文混排正文、媒体多图画廊预览、一键复制正文与分享链接
 */
import {computed, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';
import {useDisplay} from 'vuetify';

import {useMediaViewerStore} from '~/stores/mediaViewerStore';
import {useNoticeStore} from '~/stores/noticeStore';

import {apis} from '@/assets/sripts';
import type {NewsItem} from '@/assets/sripts/api/news_service';

import Loading from '@/components/Loading.vue';
import TimeView from '@/components/TimeView.vue';

const props = withDefaults(defineProps<{
  modelValue: boolean;
  newsItem?: NewsItem | null;
  newsId?: string | null;
}>(), {
  modelValue: false,
  newsItem: null,
  newsId: null,
});

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void;
  (e: 'close'): void;
}>();

const {t, locale} = useI18n();
const {mobile} = useDisplay();
const notice = useNoticeStore();
const mediaViewerStore = useMediaViewerStore();
const newsApi = apis.newsApi();

// 内部加载状态与条目数据
const internalLoading = ref(false);
const activeNews = ref<NewsItem | null>(null);

/**
 * 平台配置映射
 */
const platformConfig = computed(() => {
  const plat = activeNews.value?.platform || '';
  switch (plat) {
    case 'x':
      return {label: 'X (Twitter)', icon: 'mdi-twitter', color: '#1DA1F2'};
    case 'xiaoheihe':
      return {label: t('news.xiaoheihe'), icon: 'mdi-cube-outline', color: '#F59E0B'};
    default:
      return {label: plat ? plat.toUpperCase() : 'NEWS', icon: 'mdi-newspaper-variant-outline', color: 'primary'};
  }
});

interface MediaEntry {
  url: string;
  isVideo: boolean;
}

/**
 * 判断是否为视频链接
 * @param url 媒体链接
 */
const isVideoUrl = (url?: string): boolean => {
  if (!url) return false;
  return /\.(mp4|webm|ogg|mov|m3u8)(\?.*)?$/i.test(url) || url.includes('/video/');
};

/**
 * 解析媒体图片与视频列表
 */
const mediaItems = computed((): MediaEntry[] => {
  const raw = activeNews.value?.mediaUrl || (activeNews.value as any)?.media_url;
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : String(raw).split(',');
  return list.map((item: any): MediaEntry | null => {
    if (!item) return null;
    if (typeof item === 'object') {
      const u = String(item.url || item.src || item.poster || '').trim();
      if (!u) return null;
      return {
        url: u,
        isVideo: Boolean(item.isVideo || item.is_video || isVideoUrl(u)),
      };
    }
    const str = String(item).trim();
    if (!str) return null;
    return {
      url: str,
      isVideo: isVideoUrl(str),
    };
  }).filter((x): x is MediaEntry => x !== null);
});

const mediaUrls = computed((): string[] => {
  return mediaItems.value.map(m => m.url);
});

/**
 * 获取新闻原文链接，用于视频首帧点击直达观看
 */
const getOriginalNewsUrl = (item: any): string => {
  if (item?.url && typeof item.url === 'string' && item.url.startsWith('http')) {
    return item.url;
  }
  const plat = (item?.platform || '').toLowerCase();
  const id = String(item?.id || '');
  if (plat === 'xiaoheihe' || id.startsWith('xiaoheihe_')) {
    const linkId = id.replace(/^xiaoheihe_/, '');
    return `https://www.xiaoheihe.cn/app/bbs/link/detail/${linkId}`;
  }
  if (plat === 'x' || plat === 'twitter' || id.startsWith('tw_') || /^\d+$/.test(id)) {
    const cleanId = id.replace(/^tw_/, '');
    if (/^\d+$/.test(cleanId)) {
      return `https://x.com/skullnbonesgame/status/${cleanId}`;
    }
    return 'https://x.com/skullnbonesgame';
  }
  if (plat === 'bilibili' || id.startsWith('bili_')) {
    const cleanId = id.replace(/^bili_/, '');
    return `https://t.bilibili.com/${cleanId}`;
  }
  return '';
};

/**
 * 点击视频截图跳转到新闻原地址观看
 */
const onOpenVideoNews = () => {
  const targetUrl = getOriginalNewsUrl(activeNews.value);
  if (targetUrl) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  }
};

/**
 * 根据 ID 远端拉取单条新闻
 * @param id 新闻 ID
 */
const loadNewsById = async (id: string) => {
  internalLoading.value = true;
  try {
    const res: any = await newsApi.getNewsItem(id, locale.value);
    const item = res?.data?.data || res?.data || res;
    if (item && item.id) {
      activeNews.value = item;
    }
  } catch (err: any) {
    notice.error(err?.message || '获取新闻详情失败');
  } finally {
    internalLoading.value = false;
  }
};

/**
 * 监听全局语言切换，刷新弹窗内新闻详情文本
 */
watch(() => locale.value, () => {
  const targetId = activeNews.value?.id || props.newsItem?.id || props.newsId;
  if (props.modelValue && targetId) {
    loadNewsById(targetId);
  }
});

/**
 * 打开全屏媒体查看器浏览新闻详情媒体画廊
 *
 * @param index 初始媒体索引
 */
const onPreviewMedia = (index: number) => {
  if (mediaUrls.value.length === 0) return;
  mediaViewerStore.open(mediaUrls.value, index);
};

/**
 * 一键复制新闻纯文本内容
 */
const onCopyContent = async () => {
  if (!activeNews.value?.content) return;
  try {
    const plainText = activeNews.value.content.replace(/<[^>]+>/g, '').trim();
    await navigator.clipboard.writeText(plainText);
    notice.success(t('news.copySuccess') || '正文内容已复制到剪贴板', {mode: 'minimal'});
  } catch {
    notice.error(t('basic.tips.copyFailed') || '复制失败');
  }
};

/**
 * 一键复制分享链接
 */
const onCopyShareLink = async () => {
  if (!activeNews.value?.id) return;
  try {
    const shareUrl = `${window.location.origin}/news?id=${activeNews.value.id}`;
    await navigator.clipboard.writeText(shareUrl);
    notice.success(t('news.copyLinkSuccess') || '新闻分享链接已复制到剪贴板', {mode: 'minimal'});
  } catch {
    notice.error(t('basic.tips.copyFailed') || '复制失败');
  }
};

/**
 * 关闭弹窗处理
 */
const onClose = () => {
  emit('update:modelValue', false);
  emit('close');
};

/**
 * 监听外部传入的条目或 ID 变动
 */
watch(() => [props.modelValue, props.newsItem, props.newsId], ([visible, item, id]) => {
  if (visible) {
    if (item) {
      activeNews.value = item as NewsItem;
    } else if (id && typeof id === 'string') {
      loadNewsById(id);
    }
  }
}, {immediate: true});
</script>

<template>
  <v-dialog
      :model-value="modelValue"
      :max-width="mobile ? '95%' : 780"
      scrollable
      @update:model-value="emit('update:modelValue', $event)">
    <v-card border rounded="lg" class="news-detail-dialog bg-surface-darken-2">
      <!-- 弹窗顶栏 S -->
      <v-card-title class="d-flex align-center justify-space-between px-4 py-3 border-b bg-surface-darken-3">
        <div class="d-flex align-center ga-2 flex-wrap min-width-0">
          <v-chip
              v-if="activeNews"
              size="small"
              variant="tonal"
              :color="platformConfig.color"
              :prepend-icon="platformConfig.icon"
              class="font-weight-bold">
            {{ platformConfig.label }}
          </v-chip>

          <span class="text-subtitle-1 font-weight-bold text-white text-truncate">
            {{ t('news.dialogTitle') }}
          </span>
        </div>

        <div class="d-flex align-center ga-1 flex-shrink-0">
          <v-btn
              icon="mdi-content-copy"
              variant="text"
              size="small"
              :title="t('news.copyContent')"
              @click="onCopyContent">
          </v-btn>
          <v-btn
              icon="mdi-share-variant-outline"
              variant="text"
              size="small"
              :title="t('news.copyLink')"
              @click="onCopyShareLink">
          </v-btn>
          <v-btn
              icon="mdi-close"
              variant="text"
              size="small"
              @click="onClose">
          </v-btn>
        </div>
      </v-card-title>
      <!-- 弹窗顶栏 E -->

      <!-- 弹窗主体内容 S -->
      <v-card-text class="pa-4 pa-sm-6">
        <!-- 加载中状态 -->
        <div v-if="internalLoading" class="d-flex justify-center align-center py-12">
          <Loading size="42"></Loading>
        </div>

        <div v-else-if="activeNews">
          <!-- 作者与时间元信息 S -->
          <div class="d-flex align-center justify-space-between flex-wrap ga-2 pb-4 mb-4 border-b border-opacity-10">
            <div class="d-flex align-center ga-2">
              <v-icon icon="mdi-account-circle-outline" size="20" class="opacity-70"></v-icon>
              <span class="text-body-2 font-weight-bold text-white">
                {{ activeNews.author || platformConfig.label }}
              </span>
            </div>

            <div class="text-caption text-medium-emphasis d-flex align-center ga-1">
              <v-icon icon="mdi-clock-outline" size="14" class="opacity-60"></v-icon>
              <TimeView :time="activeNews.createdTime || (activeNews as any).created_at" />
            </div>
          </div>
          <!-- 作者与时间元信息 E -->

          <!-- 富文本正文 S -->
          <div class="news-dialog-body mb-5" v-html="activeNews.content"></div>
          <!-- 富文本正文 E -->

          <!-- 媒体图片与视频画廊 S -->
          <div v-if="mediaItems.length > 0" class="news-media-gallery mt-4">
            <v-row density="compact">
              <v-col
                  v-for="(media, idx) in mediaItems"
                  :key="idx"
                  :cols="mediaItems.length === 1 ? 12 : (mediaItems.length === 2 ? 6 : (mobile ? 12 : 6))">
                <v-card
                    v-if="media.isVideo"
                    variant="tonal"
                    class="media-item-card video-preview-wrapper position-relative rounded-lg overflow-hidden cursor-pointer"
                    @click="onOpenVideoNews">
                  <v-img
                      :src="media.url"
                      :max-height="mediaItems.length === 1 ? 460 : 260"
                      cover
                      class="bg-black img-wrap">
                    <template v-slot:placeholder>
                      <div class="d-flex align-center justify-center fill-height">
                        <v-progress-circular indeterminate color="primary" size="24"></v-progress-circular>
                      </div>
                    </template>
                  </v-img>
                  <div class="video-play-overlay position-absolute top-0 left-0 w-100 h-100 d-flex align-center justify-center pointer-events-none">
                    <v-btn
                        icon="mdi-play"
                        color="primary"
                        variant="flat"
                        size="large"
                        elevation="6"
                        class="play-button"
                    ></v-btn>
                  </div>
                </v-card>
                <v-hover v-else v-slot="{ isHovering, props }">
                  <v-card
                      v-bind="props"
                      variant="tonal"
                      class="media-item-card rounded-lg overflow-hidden cursor-pointer img-wrap"
                      @click="onPreviewMedia(idx)">
                    <v-img
                        :src="media.url"
                        :max-height="mediaItems.length === 1 ? 460 : 260"
                        cover
                        class="bg-black">
                      <template v-slot:placeholder>
                        <div class="d-flex align-center justify-center fill-height">
                          <v-progress-circular indeterminate color="primary" size="24"></v-progress-circular>
                        </div>
                      </template>
                      <v-overlay
                          :model-value="isHovering"
                          contained
                          scrim="black"
                          opacity="0.35"
                          class="align-center justify-center">
                        <v-icon icon="mdi-magnify-plus-outline" size="32" color="white"></v-icon>
                      </v-overlay>
                    </v-img>
                  </v-card>
                </v-hover>
              </v-col>
            </v-row>
          </div>
          <!-- 媒体图片与视频画廊 E -->
        </div>

        <div v-else class="text-center py-10 opacity-60 text-caption">
          {{ t('news.noNews') }}
        </div>
      </v-card-text>
      <!-- 弹窗主体内容 E -->

      <v-divider></v-divider>

      <!-- 弹窗底栏操作 S -->
      <v-card-actions class="px-4 py-3 bg-surface-darken-3 d-flex align-center justify-space-between">
        <div class="d-flex align-center text-caption opacity-60">
          <span v-if="activeNews?.id">ID: {{ activeNews.id }}</span>
        </div>

        <div class="d-flex align-center ga-2">
          <v-btn
              variant="text"
              size="small"
              prepend-icon="mdi-share-variant-outline"
              @click="onCopyShareLink">
            {{ t('news.copyLink') }}
          </v-btn>
          <v-btn
              variant="tonal"
              size="small"
              @click="onClose">
            {{ t('basic.button.close') }}
          </v-btn>
        </div>
      </v-card-actions>
      <!-- 弹窗底栏操作 E -->
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">
@import "@/assets/styles/img";

.news-detail-dialog {
  border-color: rgba(255, 255, 255, 0.12) !important;

  .news-dialog-body {
    font-size: 0.95rem;
    line-height: 1.85;
    letter-spacing: 0.2px;
    word-break: break-word;
    white-space: pre-wrap;
    color: rgba(255, 255, 255, 0.9);

    :deep(b) {
      color: #fff;
      font-weight: 600;
    }

    :deep(img) {
      max-width: 100%;
      height: auto;
      border-radius: 8px;
      margin: 10px 0;
    }

    :deep(a) {
      color: var(--v-theme-primary);
      text-decoration: underline;
      transition: opacity 0.2s;

      &:hover {
        opacity: 0.8;
      }
    }
  }

}
</style>

