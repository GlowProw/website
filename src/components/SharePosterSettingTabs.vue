<script setup lang="ts">
import {computed} from "vue";
import {useI18n} from "vue-i18n";

import {
  getSharePosterPanelTabs,
  type SharePosterPanelTab,
  type SharePosterPanelType
} from "@/assets/sripts/share_poster_tabs";

const props = withDefaults(defineProps<{
  modelValue?: SharePosterPanelTab;
  type?: SharePosterPanelType;
  hasMastery?: boolean;
}>(), {
  modelValue: 'common',
  type: 'assembly',
  hasMastery: false
});

const emit = defineEmits<{
  'update:modelValue': [value: SharePosterPanelTab];
}>();

const {t} = useI18n();

// 当前激活页签
const activeTab = computed({
  get: () => props.modelValue,
  set: (value: SharePosterPanelTab) => emit('update:modelValue', value)
});

// 页签列表（排行海报无页签）
const tabs = computed(() => getSharePosterPanelTabs(props.type, props.hasMastery, t as (key: string) => string));
</script>

<template>
  <v-tabs
      v-if="tabs.length > 0"
      v-model="activeTab"
      color="amber"
      class="share-poster-setting-tabs-tabs border-b px-2"
      show-arrows
      grow>
    <v-tab v-for="tab in tabs" :key="tab.value" :value="tab.value" class="text-caption">
      {{ tab.label }}
    </v-tab>
  </v-tabs>
</template>

<style scoped lang="less">
.share-poster-setting-tabs-tabs {
  flex: 0 0 auto;
}
</style>
