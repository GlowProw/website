<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import McpChatDemoWidget from "@/components/McpChatDemoWidget.vue";
import QQBotBannerWidget from "@/components/QQBotBannerWidget.vue";
import QQBotShowcaseWidget from "@/components/QQBotShowcaseWidget.vue";

const AUTO_PLAY_INTERVAL = 10000;
const FIRST_PLAY_INTERVAL = 8000;

const {t} = useI18n();
const route = useRoute();

const rootRef = ref<HTMLElement | null>(null);
const activeIndex = ref(0);
const isInView = ref(false);
const isHovering = ref(false);
const chatFinished = ref(false);
const hasChatPlayed = ref(false);

let autoTimer: number | null = null;
let observer: IntersectionObserver | null = null;

const slides = computed(() => [
  {key: "aiConnector"},
  {key: "qqBot"},
]);

const currentSlideKey = computed(() => slides.value[activeIndex.value].key);

/**
 * 当前是否满足自动轮播条件
 */
const canAutoAdvance = computed(() => isInView.value && !isHovering.value);

/**
 * MCP 对话演示是否应该播放
 */
const chatPlaying = computed(() => isInView.value && currentSlideKey.value === "aiConnector");

/**
 * 切换到指定轮播项
 *
 * @param index 目标轮播项索引
 */
const goTo = (index: number) => {
  const total = slides.value.length;
  const nextIndex = ((index % total) + total) % total;
  if (nextIndex === activeIndex.value) return;
  clearAutoTimer();
  activeIndex.value = nextIndex;
};

/**
 * 切换到下一项
 */
const onNext = () => goTo(activeIndex.value + 1);

/**
 * 切换到上一项
 */
const onPrev = () => goTo(activeIndex.value - 1);

/**
 * 清除自动轮播计时器
 */
const clearAutoTimer = () => {
  if (autoTimer !== null) {
    window.clearTimeout(autoTimer);
    autoTimer = null;
  }
};

/**
 * 按当前可见状态与动画进度同步自动轮播计时器
 */
const syncAutoTimer = () => {
  clearAutoTimer();
  if (!canAutoAdvance.value) return;
  if (currentSlideKey.value === "aiConnector" && !chatFinished.value) return;
  const delay = hasChatPlayed.value ? AUTO_PLAY_INTERVAL : FIRST_PLAY_INTERVAL;
  autoTimer = window.setTimeout(() => {
    autoTimer = null;
    if (!canAutoAdvance.value) return;
    onNext();
  }, delay);
};

/**
 * MCP 对话演示播放完成
 */
const onChatFinished = () => {
  chatFinished.value = true;
  hasChatPlayed.value = true;
};

/**
 * MCP 对话演示重新播放
 */
const onChatReplay = () => {
  chatFinished.value = false;
};

watch(activeIndex, () => {
  chatFinished.value = false;
  syncAutoTimer();
});

watch(isInView, (inView) => {
  if (inView && currentSlideKey.value === "aiConnector") {
    chatFinished.value = false;
  }
  syncAutoTimer();
});

watch([isHovering, chatFinished], syncAutoTimer);

onMounted(() => {
  if (!rootRef.value) return;
  observer = new IntersectionObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    isInView.value = entry.isIntersecting && entry.intersectionRatio >= 0.35;
  }, {threshold: [0, 0.35, 0.6]});
  observer.observe(rootRef.value);
});

onUnmounted(() => {
  clearAutoTimer();
  observer?.disconnect();
  observer = null;
});

defineOptions({
  name: "PortalPromoCarousel"
});
</script>

<template>
  <div ref="rootRef" class="portal-promo-carousel" @mouseenter="isHovering = true" @mouseleave="isHovering = false">
    <!-- 轮播轨道 S -->
    <div class="portal-promo-carousel-viewport">
      <div class="portal-promo-carousel-track" :style="{transform: `translateX(-${activeIndex * 100}%)`}">
        <div v-for="(slide, slideIndex) in slides"
             :key="slide.key"
             class="portal-promo-carousel-slide"
             :aria-hidden="slideIndex !== activeIndex">
          <!-- AI 连接器宣传 S -->
          <v-container v-if="slide.key === 'aiConnector'" class="py-4">
            <v-row align="center">
              <v-col cols="12" md="4" lg="3">
                <h1 class="portal-promo-carousel-title text-amber mb-4">
                  {{ t('portal.promo.aiConnector.title') }}
                </h1>
                <p class="portal-promo-carousel-desc">
                  {{ t('portal.promo.aiConnector.description') }}
                </p>
                <v-row class="mt-5">
                  <v-col>
                    <v-btn
                        variant="tonal"
                        block
                        size="large"
                        color="var(--main-color)"
                        :to="{ name: 'AIConnector', params: { lang: route.params.lang } }">
                      {{ t('portal.promo.tutorial') }}
                    </v-btn>
                  </v-col>
                  <v-col>
                    <v-btn
                        variant="tonal"
                        block
                        size="large"
                        href="https://blog.glow-prow.top/docs/category/ai-%E8%BF%9E%E6%8E%A5%E5%99%A8"
                        target="_new">
                      {{ t('portal.promo.docs') }}
                    </v-btn>
                  </v-col>
                </v-row>
              </v-col>
              <v-col cols="12" md="8" lg="8" offset="0" offset-lg="1">
                <McpChatDemoWidget :playing="chatPlaying" @finished="onChatFinished" @replay="onChatReplay"/>
              </v-col>
            </v-row>
          </v-container>
          <!-- AI 连接器宣传 E -->

          <!-- 机器人宣传 S -->
          <v-container v-else class="py-4">
            <v-row align="stretch">
              <v-col cols="12" md="4" lg="3">
                <QQBotBannerWidget :is-show-detail="true" layout="vertical">
                  <template v-slot:description>
                    {{ t('apps.qqBot.description') }}
                  </template>
                </QQBotBannerWidget>
              </v-col>
              <v-col cols="12" md="8" lg="8" offset="0" offset-lg="1">
                <QQBotShowcaseWidget :card-height="575 / 1.5" :card-width="300 / 1.5"/>
              </v-col>
            </v-row>
          </v-container>
          <!-- 机器人宣传 E -->
        </div>
      </div>
    </div>
    <!-- 轮播轨道 E -->

    <!-- 轮播控制 S -->
    <div class="portal-promo-carousel-controls d-flex align-center justify-center ga-3">
      <v-btn icon="mdi-chevron-left" size="small" variant="tonal" color="amber" :aria-label="t('portal.promo.prev')" @click="onPrev"/>
      <div class="d-flex align-center ga-2">
        <button v-for="(slide, slideIndex) in slides"
                :key="slide.key"
                type="button"
                class="portal-promo-carousel-dot"
                :class="{'portal-promo-carousel-dot--active': slideIndex === activeIndex}"
                :aria-label="`${t('portal.promo.goTo')} ${slideIndex + 1}`"
                @click="goTo(slideIndex)"></button>
      </div>
      <v-btn icon="mdi-chevron-right" size="small" variant="tonal" color="amber" :aria-label="t('portal.promo.next')" @click="onNext"/>
    </div>
    <!-- 轮播控制 E -->
  </div>
</template>

<style scoped lang="less">
.portal-promo-carousel {
  position: relative;
  width: 100%;
  overflow: hidden;

  &-viewport {
    overflow: hidden;
    width: 100%;
  }

  &-track {
    display: flex;
    align-items: stretch;
    transition: transform 0.45s ease;
    will-change: transform;
  }

  &-slide {
    flex: 0 0 100%;
    min-width: 100%;
    display: flex;
    align-items: center;
  }

  &-title {
    line-height: 1.2;
    font-weight: 400;
    font-size: 3rem !important;
  }

  &-desc {
    font-size: 1rem;
    line-height: 1.8;
  }

  &-controls {
    padding: 8px 0 4px;
  }

  &-dot {
    width: 10px;
    height: 10px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.25);
    cursor: pointer;
    transition: width 0.25s ease, background-color 0.25s ease;

    &--active {
      width: 26px;
      border-radius: 6px;
      background: #ffc107;
    }
  }
}
</style>
