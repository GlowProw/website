<script setup lang="ts">
import {useI18n} from 'vue-i18n';

import HtmlLink from "@/components/HtmlLink.vue";
import MasteryControls from '@/components/mastery/MasteryControls.vue';

const {t} = useI18n();

const props = defineProps<{
  zoom: number;
  scaleExtent: number[];
  transformX: number;
  transformY: number;
  isDebug?: boolean;
}>();

const emit = defineEmits<{
  (e: 'zoom-in'): void;
  (e: 'zoom-out'): void;
  (e: 'set-scale', scale: number): void;
  (e: 'reset-view'): void;
}>();
</script>

<template>
  <v-card class="mastery-footer-toolbar d-flex align-center">
    <MasteryControls
        :zoom="zoom"
        :scale-extent="scaleExtent"
        @zoom-in="emit('zoom-in')"
        @zoom-out="emit('zoom-out')"
        @set-scale="emit('set-scale', $event)"
        @reset-view="emit('reset-view')"
    />

    <p class="mastery-footer-toolbar-source text-caption opacity-60">{{ t('mastery.dataSources') }}<HtmlLink :href="'https://skullandbonestools.de/en/loadout/mastery'">skullandbonestools</HtmlLink></p>

    <v-spacer></v-spacer>

    <!-- 调试信息 开始 -->
    <v-chip v-if="isDebug" color="error" size="small" variant="flat" class="font-weight-bold">
      <v-icon start size="14">mdi-bug</v-icon>
      {{ t('mastery.debugBadge') }}
    </v-chip>
    <!-- 调试信息 结束 -->

    <span class="mastery-footer-toolbar-coords ml-3 text-caption opacity-60 font-monospace">
      X: {{ Math.round(transformX) }} Y: {{ Math.round(transformY) }}
    </span>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.mastery-footer-toolbar {
  .page-layout-footer();

  &-source {
    flex: 0 1 auto;
    min-width: 0;
    padding-left: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &-coords {
    flex: 0 0 auto;
    white-space: nowrap;
  }

  @media (max-width: 599.98px) {
    &-source {
      padding-left: 8px;
      line-height: 18px;
      white-space: normal;
      overflow: hidden;
      text-overflow: clip;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow-wrap: anywhere;
    }
  }

  @media (max-width: 359.98px) {
    &-source {
      padding-left: 4px;
      font-size: 11px;
      line-height: 16px;
    }
  }
}
</style>
