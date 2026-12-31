<script setup lang="ts">
import {useI18n} from 'vue-i18n';

import {isImeComposing} from '@/assets/sripts';

import FullscreenBtn from '@/components/FullscreenBtn.vue';

const props = defineProps<{
  modelValue: string | null;
  items: any[];
  mobile: boolean;
  viewRef?: any;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | null): void;
  (e: 'search-input', value: any): void;
  (e: 'search-enter'): void;
  (e: 'open-share'): void;
  (e: 'open-save'): void;
  (e: 'open-settings'): void;
}>();

const {t} = useI18n();
</script>

<template>
  <v-card
      border
      class="d-flex skill-tree-search-bar"
      :class="{'skill-tree-search-bar--mobile': mobile}">
    <v-combobox
        :model-value="modelValue"
        :items="items"
        :placeholder="t('empireSkillSimulation.searchPlaceholder')"
        tile
        elevation="0"
        hide-details
        variant="solo"
        clearable
        density="comfortable"
        :menu-props="{ maxHeight: '450px' }"
        prepend-inner-icon="mdi-magnify"
        @update:model-value="emit('search-input', $event); emit('update:modelValue', typeof $event === 'string' ? $event : (($event as any)?.title ?? null))"
        @keydown.enter="(e: KeyboardEvent) => !isImeComposing(e) && emit('search-enter')"></v-combobox>

    <!-- 页面设置按钮 -->
    <v-btn
        tile
        stacked
        density="compact"
        :title="t('skillTreeSetting.title')"
        @click="emit('open-settings')">
      <v-icon icon="mdi-cog-outline"></v-icon>
    </v-btn>

    <!-- 分享方案按钮 -->
    <v-btn
        tile
        stacked
        density="compact"
        :title="t('empireSkillSimulation.shareDialog.buttonTitle')"
        @click="emit('open-share')">
      <v-icon icon="mdi-share-variant-outline"></v-icon>
    </v-btn>

    <!-- 保存方案按钮 -->
    <v-btn
        tile
        stacked
        density="compact"
        :title="t('empireSkillSimulation.saveDialog.title')"
        @click="emit('open-save')">
      <v-icon icon="mdi-bookmark-multiple-outline"></v-icon>
    </v-btn>

    <v-divider vertical></v-divider>

    <FullscreenBtn :viewRef="viewRef"></FullscreenBtn>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.skill-tree-search-bar {
  .page-layout-toolbar();
  width: 450px;

  &--mobile {
    .page-layout-toolbar-mobile();
  }

  :deep(.v-btn) {
    min-width: 48px;
  }

  @media (max-width: 599.98px) {
    :deep(.v-btn) {
      min-width: 40px;
      width: 40px;
    }
  }

  @media (max-width: 359.98px) {
    :deep(.v-btn) {
      min-width: 36px;
      width: 36px;
    }
  }
}
</style>
