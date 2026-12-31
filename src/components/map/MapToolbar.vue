<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify/framework';

import { isImeComposing } from '@/assets/sripts';

import FullscreenBtn from "@/components/FullscreenBtn.vue";
import MapLocationName from "@/components/snbWidget/mapLocationName.vue";

const model = defineModel<any | null>({ required: true });
const search = defineModel<string>('search', { required: true });

withDefaults(defineProps<{
  searchSuggestions: any[];
  isLayerPanelVisible: boolean;
  isSettingsOpen?: boolean;
  isLogin?: boolean;
  marqueeMode?: boolean;
  getCategoryIcon: (category: string) => string;
}>(), {
  isSettingsOpen: false,
  isLogin: false,
  marqueeMode: false,
});

const emit = defineEmits(['search', 'toggle-layers', 'toggle-settings', 'update:fullscreen', 'toggle-marquee']);

const { t } = useI18n();
const { mobile } = useDisplay();

defineOptions({
  name: 'MapToolbar'
});
</script>

<template>
  <v-card border class="d-flex map-search-bar"
          :class="{'map-search-bar--mobile': mobile}">
    <!-- 建议列表已由地图控制器按名称/分类/分组过滤，no-filter 关闭组件内部二次过滤 -->
    <v-combobox
        v-model="model"
        v-model:search="search"
        :items="searchSuggestions"
        tile
        elevation="0"
        hide-details
        variant="solo"
        clearable
        no-filter
        class="bg-transparent"
        density="comfortable"
        :menu-props="{ maxHeight: '450px' }"
        :placeholder="t('map.searchPlaceholder')"
        @keydown.enter="(e: KeyboardEvent) => !isImeComposing(e) && emit('search')"
        prepend-inner-icon="mdi-magnify">
      <template v-slot:item="{ props, item }">
        <v-list-item v-bind="props">
          <template v-slot:prepend>
            <v-img
                :src="getCategoryIcon((item.raw ?? item).category)"
                width="24"
                height="24"
                class="mr-2"
                cover/>
          </template>
          <template v-slot:title>
            <MapLocationName :id="(item.raw ?? item).id" v-if="(item.raw ?? item).id"></MapLocationName>
          </template>
        </v-list-item>
      </template>
    </v-combobox>

    <v-btn tile stacked density="compact" @click="emit('toggle-settings')" :title="t('map.settings')">
      <v-icon :class="isSettingsOpen ? 'text-amber' : ''" :icon="`mdi-cog${!isSettingsOpen ? '-outline' : ''}`"></v-icon>
    </v-btn>

    <v-btn tile stacked density="compact" @click="emit('toggle-layers')" :title="t('map.layerControl')">
      <v-icon :class="isLayerPanelVisible ? 'text-amber' : ''" :icon="`mdi-layers${!isLayerPanelVisible ? '-outline' : ''}`"></v-icon>
    </v-btn>
    <v-divider vertical></v-divider>

    <FullscreenBtn @update:isFull="emit('update:fullscreen', $event)"></FullscreenBtn>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.map-search-bar {
  .page-layout-toolbar();
  background-color: hsl(from rgb(var(--v-theme-background)) h s l / .8);
  width: 550px;
  min-width: 300px;

  &--mobile {
    .page-layout-toolbar-mobile();
    min-width: 0;
  }
}
</style>
