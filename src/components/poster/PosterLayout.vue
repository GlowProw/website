<script setup lang="ts">
import QRCode from "qrcode";
import {computed, nextTick, onMounted, ref, watch} from "vue";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {POSTER_BASE_DEFAULTS} from "@/assets/sripts/poster_config";

import Loading from "@/components/Loading.vue";
import Logo from "@/components/Logo.vue";
import UserAvatar from "@/components/UserAvatar.vue";

const props = withDefaults(defineProps<{
  config?: Record<string, any>;
  title?: string;
  showTitle?: boolean;
  rightText?: string;
  path?: string;
  webPath?: string;
  language?: string;
  loading?: boolean;
  minHeight?: number | string;
  cardClass?: string;
  footerClass?: string;
  footerRowClass?: string;
  hideFooterOnLoading?: boolean;
  showQrCode?: boolean;
  showQrCaption?: boolean;
  pageInfo?: { current: number; total: number };
  pageInfoClass?: string;
  userAvatar?: string;
  username?: string;
  boldUsername?: boolean;
  avatarSize?: number | string;
  avatarRounded?: boolean;
  overlayOpacity?: number | string;
  loadingSize?: number | string;
}>(), {
  config: () => ({...POSTER_BASE_DEFAULTS}),
  title: '',
  showTitle: true,
  rightText: '',
  path: '',
  webPath: '',
  language: '',
  loading: false,
  minHeight: 300,
  cardClass: 'pt-5',
  footerClass: 'px-10',
  footerRowClass: 'opacity-80 mt-5 pb-5',
  hideFooterOnLoading: true,
  showQrCode: true,
  showQrCaption: false,
  pageInfo: () => ({current: 1, total: 1}),
  pageInfoClass: 'pb-2 pt-1',
  userAvatar: '',
  username: '',
  boldUsername: false,
  avatarSize: 25,
  avatarRounded: false,
  overlayOpacity: 1,
  loadingSize: 120
});

const {t} = useI18nUtils(computed(() => props.language || props.config?.language));

const captureRef = ref<any>(null);
const qrCanvasRef = ref<HTMLCanvasElement | null>(null);

/**
 * 底部区域是否显示（加载中时按配置隐藏）
 */
const showFooter = computed(() => {
  if (!props.hideFooterOnLoading) return true;
  return !props.loading;
});

/**
 * 生成底部二维码
 * @param text 二维码内容
 */
const onGenerateQRCode = async (text: string) => {
  try {
    await nextTick();
    if (qrCanvasRef.value && text) {
      await QRCode.toCanvas(qrCanvasRef.value, text, {
        width: 100,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      });
    }
  } catch (err) {
    console.error(err);
  }
};

watch([
  () => props.path,
  () => props.showQrCode
], ([newPath, showQrCode]) => {
  if (newPath && showQrCode) {
    onGenerateQRCode(newPath);
  }
});

onMounted(() => {
  if (props.path && props.showQrCode) {
    onGenerateQRCode(props.path);
  }
});

defineExpose({
  posterEl: computed(() => captureRef.value?.$el || captureRef.value)
});
</script>

<template>
  <v-defaults-provider :defaults="{ VImg: { eager: true } }">
    <v-card
        id="capture"
        :min-height="minHeight"
        variant="text"
        ref="captureRef"
        class="poster-layout-card poster-layout-share mx-auto"
        :class="cardClass"
        :style="`background: ${config.background}; width: ${config.width}px`">
      <!-- 头部标识 S -->
      <v-row no-gutters class="poster-layout-header px-5" align="center" v-if="config.isShowHeader">
        <v-col cols="auto">
          <Logo></Logo>
        </v-col>
        <v-col class="poster-layout-header-brand d-flex">
          {{ t('name') }}
          <v-divider vertical inset class="mx-3" thickness="2" opacity=".3"></v-divider>
          {{ webPath }}
        </v-col>
        <v-col cols="auto" class="poster-layout-header-right">
          <slot name="header-right">
            <span class="opacity-30">{{ rightText }}</span>
          </slot>
        </v-col>
      </v-row>
      <!-- 头部标识 E -->

      <!-- 方案标题 S -->
      <v-row
          class="poster-layout-title px-6"
          gap="10"
          :class="{'pt-5': !config.isShowHeader}"
          v-if="title && showTitle && config.isShowTitle">
        <b class="text-amber text-h4 w-100">{{ title }}</b>
      </v-row>
      <!-- 方案标题 E -->

      <!-- 海报主体 S -->
      <slot></slot>
      <!-- 海报主体 E -->

      <!-- 底部授权与二维码 S -->
      <div :class="footerClass" v-show="showFooter">
        <v-row :class="footerRowClass" align="center" no-gutters>
          <v-col class="poster-layout-footer-info">
            <div v-if="userAvatar || username" class="poster-layout-footer-user d-flex align-center mb-2">
              <v-card
                  class="mr-2"
                  :rounded="avatarRounded ? 'circle' : undefined"
                  :elevation="avatarRounded ? 0 : undefined">
                <UserAvatar :size="String(avatarSize)" :src="userAvatar"></UserAvatar>
              </v-card>
              <span :class="{'font-weight-bold text-body-2': boldUsername}">
                {{ username || t('assembly.anonymous') }}
              </span>
            </div>
            <div class="poster-layout-footer-link d-flex align-center text-caption opacity-60">
              <v-icon icon="mdi-link-variant" size="14" class="mr-1"></v-icon>
              <span class="poster-layout-footer-path">{{ path }}</span>
            </div>
          </v-col>
          <v-col cols="auto" class="poster-layout-footer-qr" v-if="showQrCode">
            <div class="poster-layout-qr-box">
              <canvas ref="qrCanvasRef" class="poster-layout-qr-canvas rounded-sm bg-white"></canvas>
              <div v-if="showQrCaption" class="poster-layout-qr-caption text-caption opacity-40 mt-1">
                {{ t('mastery.share.scanToView') }}
              </div>
            </div>
          </v-col>
        </v-row>

        <div
            v-if="pageInfo && pageInfo.total > 1"
            class="poster-layout-page-info text-center opacity-40 text-caption font-weight-bold"
            :class="pageInfoClass">
          {{ pageInfo.current }} / {{ pageInfo.total }}
        </div>
      </div>
      <!-- 底部授权与二维码 E -->

      <v-overlay
          :model-value="loading"
          contained
          :z-index="10"
          :opacity="overlayOpacity"
          class="d-flex justify-center align-center">
        <Loading :size="loadingSize"></Loading>
      </v-overlay>
    </v-card>
  </v-defaults-provider>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";

.poster-layout-card {
  position: relative;
}

.poster-layout-share {
  pointer-events: none;
  user-select: none;

  &:after {
    content: "";
    position: absolute;
    z-index: 1;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
  }
}

.poster-layout-header-right {
  flex-shrink: 0;
}

.poster-layout-footer-info {
  min-width: 0;
}

.poster-layout-footer-path {
  display: block;
  min-width: 0;
  overflow-wrap: anywhere;
}

.poster-layout-footer-qr {
  flex: 0 0 auto;
  width: 100px;
  margin-left: auto;
}

.poster-layout-qr-box {
  width: 100px;
}

.poster-layout-qr-canvas {
  display: block;
  width: 100px !important;
  height: 100px !important;
}

.poster-layout-qr-caption {
  font-size: 10px !important;
  text-align: center;
  white-space: nowrap;
}
</style>
