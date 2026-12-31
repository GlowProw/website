<script setup lang="ts">
import {onMounted, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';
import {useDisplay} from 'vuetify/framework';

import {useNoticeStore} from '~/stores/noticeStore';

import {storage_account} from '@/assets/sripts/index';
import {DEFAULT_CATEGORY_ZOOM_CONFIG, getActiveCategoryZoomConfig} from '@/assets/sripts/map_zoom_config';
import Storage from '@/assets/sripts/storage';
import type {CategoryZoomRule} from '@/assets/types/Map';

const storage = new Storage();
const SAVED_CENTER_STORAGE_KEY = 'map.view.center';

const props = defineProps<{
  modelValue: boolean;
  getCategoryIcon: (category: string) => string;
  availableCategories?: any[];
  groupedCategories?: Record<string, any[]>;
}>();

const emit = defineEmits(['update:modelValue', 'config-changed']);
const {t} = useI18n();
const {mobile} = useDisplay();
const notice = useNoticeStore();
const activeTab = ref('general');
const openedPanels = ref<number[]>([0]);

// 常规设置：缩放工具可见性开关
const showZoomControls = ref(true);

// 常规设置：图层记忆开关
const rememberMarkerSelection = ref(true);

// 常规设置：地图游览记忆开关
const rememberMapCenter = ref(false);

// 自定义分类缩放配置（本地草稿状态）
const customConfig = ref<Record<string, CategoryZoomRule>>({});

/**
 * 加载当前已保存的地图常规设置与缩放规则
 */
const loadCurrentSettings = () => {
  showZoomControls.value = storage_account.getConfigurationItem('map', 'showZoomControls', {defaultValue: true});
  rememberMarkerSelection.value = storage_account.getConfigurationItem('map', 'rememberMarkerSelection', {defaultValue: true});
  rememberMapCenter.value = storage_account.getConfigurationItem('map', 'rememberMapCenter', {defaultValue: false});
  const active = getActiveCategoryZoomConfig();

  // 深拷贝分类配置草稿
  customConfig.value = structuredClone(active);
};

watch(() => props.modelValue, (val) => {
  if (val) {
    loadCurrentSettings();
  }
});

onMounted(() => {
  loadCurrentSettings();
});

/**
 * 切换地图缩放工具显示状态
 *
 * @param val 是否显示缩放工具
 */
const onToggleShowZoomControls = (val: boolean) => {
  storage_account.updateConfiguration('map', 'showZoomControls', Boolean(val));
  emit('config-changed');
};

/**
 * 切换图层记忆配置项
 *
 * @param val 开关布尔值
 */
const onToggleRememberSelection = (val: boolean) => {
  storage_account.updateConfiguration('map', 'rememberMarkerSelection', Boolean(val));

  if (!val) {
    storage_account.updateConfiguration('map', 'marker.select', null);
  }
};

/**
 * 切换地图游览记忆配置项
 *
 * @param val 开关布尔值
 */
const onToggleRememberMapCenter = (val: boolean) => {
  storage_account.updateConfiguration('map', 'rememberMapCenter', Boolean(val));

  if (!val) {
    storage.local.rem(SAVED_CENTER_STORAGE_KEY);
  }
};

/**
 * 获取指定分类的缩放规则草稿，缺失时用默认规则初始化
 *
 * @param category 标记分类键名
 */
const getCategoryRule = (category: string): CategoryZoomRule => {
  if (!customConfig.value[category]) {
    const fallback = DEFAULT_CATEGORY_ZOOM_CONFIG[category] || DEFAULT_CATEGORY_ZOOM_CONFIG.default;
    customConfig.value[category] = structuredClone(fallback);
  }

  return customConfig.value[category];
};

/**
 * 获取指定分类在给定缩放层级下的缩放比例
 *
 * @param category 标记分类键名
 * @param zoom 地图缩放层级
 */
const getCategoryScaleAtZoom = (category: string, zoom: number): number => {
  const rule = getCategoryRule(category);

  if (rule.scales && rule.scales[zoom] !== undefined) {
    return rule.scales[zoom];
  }

  return rule.baseScale || 0.12;
};

/**
 * 更新指定分类的最小与最大可见缩放范围
 *
 * @param category 标记分类键名
 * @param range 缩放范围元组
 */
const onUpdateCategoryZoomRange = (category: string, range: [number, number]) => {
  const rule = getCategoryRule(category);

  rule.minZoom = Math.min(range[0], range[1]);
  rule.maxZoom = Math.max(range[0], range[1]);
};

/**
 * 更新指定分类在特定缩放层级下的图标比例
 *
 * @param category 标记分类键名
 * @param zoom 地图缩放层级
 * @param scale 图标缩放比例
 */
const onUpdateCategoryScaleAtZoom = (category: string, zoom: number, scale: number) => {
  const rule = getCategoryRule(category);

  if (!rule.scales) {
    rule.scales = {};
  }

  rule.scales[zoom] = Number(scale.toFixed(2));
};

/**
 * 应用缩放配置预设方案
 *
 * @param type 预设类型
 */
const onApplyPreset = (type: 'default' | 'allVisible') => {
  if (type === 'default') {
    customConfig.value = structuredClone(DEFAULT_CATEGORY_ZOOM_CONFIG);

    notice.success(t('map.resetSuccess'));
  } else if (type === 'allVisible') {
    Object.keys(customConfig.value).forEach(cat => {
      customConfig.value[cat].minZoom = 12;
      customConfig.value[cat].maxZoom = 15;
    });

    notice.success(t('map.presetAlwaysVisible'));
  }
};

/**
 * 将所有分类缩放规则恢复为默认配置并清除本地自定义存储
 */
const onResetAllToDefault = () => {
  customConfig.value = structuredClone(DEFAULT_CATEGORY_ZOOM_CONFIG);
  storage_account.updateConfiguration('map', 'categoryZoomConfig', null);

  notice.success(t('map.resetSuccess'));

  emit('config-changed');
};

const onSaveSettings = () => {
  storage_account.updateConfiguration('map', 'showZoomControls', showZoomControls.value);
  storage_account.updateConfiguration('map', 'rememberMarkerSelection', rememberMarkerSelection.value);
  storage_account.updateConfiguration('map', 'rememberMapCenter', rememberMapCenter.value);
  storage_account.updateConfiguration('map', 'categoryZoomConfig', customConfig.value);

  if (!rememberMapCenter.value) {
    storage.local.rem(SAVED_CENTER_STORAGE_KEY);
  }

  notice.success(t('map.settingsSaved'));

  emit('config-changed');
  emit('update:modelValue', false);
};
</script>

<template>
  <v-dialog
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      max-width="850"
      scrollable
      :fullscreen="mobile">
    <v-card border class="map-setting-card pa-2">
      <v-card-title class="py-10 text-center rounded-lg bg-black create-marker-card">
        <v-icon size="80">mdi-map-marker</v-icon>
        <v-icon size="80" icon="mdi-cog" class="ml-2"></v-icon>
      </v-card-title>

      <v-card-item class="border-b pa-0 px-2 mx-n2">
        <v-tabs v-model="activeTab" color="amber" density="comfortable" class="">
          <v-tab value="general">
            {{ t('map.generalSettings') }}
          </v-tab>
          <v-tab value="zoom">
            {{ t('map.markerZoomSettings') }}
          </v-tab>
        </v-tabs>
      </v-card-item>

      <v-card-text class="px-2 py-5" style="max-height: 65vh">
        <!-- 常规设置 S -->
        <div v-show="activeTab === 'general'">
          <v-card border elevation="0">
            <v-list class="bg-transparent" lines="two">
              <v-list-item>
                <v-list-item-title class="font-weight-medium">
                  {{ t('map.showZoomControls') }}
                </v-list-item-title>
                <v-list-item-subtitle class="text-caption opacity-70">
                  {{ t('map.showZoomControlsDesc') }}
                </v-list-item-subtitle>
                <template v-slot:append>
                  <v-switch
                      v-model="showZoomControls"
                      color="amber"
                      hide-details
                      inset
                      @update:model-value="onToggleShowZoomControls">
                  </v-switch>
                </template>
              </v-list-item>

              <v-divider></v-divider>

              <v-list-item>
                <v-list-item-title class="font-weight-medium">
                  {{ t('map.rememberMarkerSelection') }}
                </v-list-item-title>
                <v-list-item-subtitle class="text-caption opacity-70">
                  {{ t('map.rememberMarkerSelectionDesc') }}
                </v-list-item-subtitle>
                <template v-slot:append>
                  <v-switch
                      v-model="rememberMarkerSelection"
                      color="amber"
                      hide-details
                      inset
                      @update:model-value="onToggleRememberSelection">
                  </v-switch>
                </template>
              </v-list-item>

              <v-divider></v-divider>

              <v-list-item>
                <v-list-item-title class="font-weight-medium">
                  {{ t('map.rememberMapCenter') }}
                </v-list-item-title>
                <v-list-item-subtitle class="text-caption opacity-70">
                  {{ t('map.rememberMapCenterDesc') }}
                </v-list-item-subtitle>
                <template v-slot:append>
                  <v-switch
                      v-model="rememberMapCenter"
                      color="amber"
                      hide-details
                      inset
                      @update:model-value="onToggleRememberMapCenter">
                  </v-switch>
                </template>
              </v-list-item>
            </v-list>
          </v-card>
        </div>
        <!-- 常规设置 E -->

        <!-- 标记缩放与尺寸设置 S -->
        <div v-show="activeTab === 'zoom'">
          <!-- 快速预设按钮栏 -->
          <v-row class="mb-3 mx-1">
            <v-col class="text-caption mr-2">{{ t('map.batchConfig') }}</v-col>
            <v-spacer></v-spacer>
            <v-col cols="auto" class="d-flex ga-2">
              <v-btn
                  size="small"
                  variant="tonal"
                  color="amber"
                  prepend-icon="mdi-restore"
                  @click="onApplyPreset('default')">
                {{ t('map.presetDefault') }}
              </v-btn>
              <v-btn
                  size="small"
                  variant="tonal"
                  prepend-icon="mdi-eye-outline"
                  @click="onApplyPreset('allVisible')">
                {{ t('map.presetAlwaysVisible') }}
              </v-btn>
            </v-col>
          </v-row>

          <!-- 分组配置折叠面板 -->
          <v-expansion-panels v-model="openedPanels" multiple :gap="10" variant="accordion" class="zoom-config-panels">
            <v-expansion-panel
                v-for="(categories, groupName) in groupedCategories"
                :key="groupName"
                :rounded="30"
                elevation="0">
              <v-expansion-panel-title class="py-2 px-4">
                <div class="d-flex align-center justify-space-between w-100 pr-2">
                  <div class="d-flex align-center font-weight-medium">
                    <span>{{ groupName === 'other' ? t('map.groups.other') : t(`map.groups.${groupName}`) }}</span>
                    <v-chip size="x-small" class="ml-2" variant="tonal">{{ categories.length }}</v-chip>
                  </div>
                </div>
              </v-expansion-panel-title>

              <v-expansion-panel-text class="bg-surface">
                <v-row density="comfortable">
                  <v-col
                      cols="12"
                      v-for="cat in categories"
                      :key="cat.value">
                    <v-row>
                      <v-col cols="auto">
                        <v-avatar class="mr-3">
                          <v-img :src="getCategoryIcon(cat.value)" cover width="24" height="24"></v-img>
                        </v-avatar>
                      </v-col>
                      <v-col>
                        <div class="d-flex align-center mb-3">
                          <div>
                            <div class="font-weight-medium ">{{ cat.text }}</div>
                            <div class="text-caption opacity-60">
                              {{ t('map.visibleZoomRange') }}:
                              Zoom {{ getCategoryRule(cat.value).minZoom }} - {{ getCategoryRule(cat.value).maxZoom }}
                            </div>
                          </div>
                        </div>

                        <!-- 可见层级范围 S -->
                        <div class="px-2 mb-2">
                          <div class="d-flex justify-space-between text-caption opacity-70 mb-1">
                            <span>{{ t('map.visibleZoomRange') }}</span>
                            <span class="font-weight-bold text-amber">
                            Zoom {{ getCategoryRule(cat.value).minZoom }} ~ {{ getCategoryRule(cat.value).maxZoom }}
                          </span>
                          </div>
                          <v-range-slider
                              :model-value="[getCategoryRule(cat.value).minZoom, getCategoryRule(cat.value).maxZoom]"
                              @update:model-value="onUpdateCategoryZoomRange(cat.value, $event)"
                              :min="12"
                              :max="15"
                              :step="1"
                              color="amber"
                              thumb-size="14"
                              show-ticks="always"
                              step-ticks
                              hide-details
                              density="compact">
                            <template v-slot:tick-label="{ tick }">
                              <span class="text-caption" style="font-size: 10px">{{ tick.value }}</span>
                            </template>
                          </v-range-slider>
                        </div>
                        <!-- 可见层级范围 E -->

                        <!-- 标记尺寸调整 S -->
                        <div class="px-2 pt-2 border-t mt-10">
                          <div class="text-caption opacity-70 mb-2">图标尺寸比例 (Scale):</div>
                          <v-row density="compact">
                            <v-col
                                cols="6"
                                sm="6"
                                class="d-flex align-center"
                                v-for="zoomLevel in [12, 13, 14, 15]"
                                :key="zoomLevel">
                              <div class="text-caption d-flex justify-space-between mr-5" style="font-size: 11px">
                                <span>Zoom {{ zoomLevel }}:</span>
                                <span class="font-weight-bold u ml-2">{{ (getCategoryScaleAtZoom(cat.value, zoomLevel)).toFixed(2) }}</span>
                              </div>
                              <v-slider
                                  :model-value="getCategoryScaleAtZoom(cat.value, zoomLevel)"
                                  @update:model-value="onUpdateCategoryScaleAtZoom(cat.value, zoomLevel, $event)"
                                  :min="0.05"
                                  :max="0.25"
                                  :step="0.01"
                                  color="amber"
                                  thumb-size="12"
                                  hide-details
                                  density="compact">
                              </v-slider>
                            </v-col>
                          </v-row>
                        </div>
                      </v-col>
                    </v-row>
                    <!-- 标记尺寸调整 E -->
                  </v-col>
                </v-row>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>

          <v-alert
              type="info"
              variant="tonal"
              density="compact"
              color="amber"
              icon="mdi-information-outline"
              class="my-2 text-caption">
            <div>{{ t('map.markerZoomSettingsDesc') }}</div>
            <div class="opacity-70 mt-1">{{ t('map.zoomLevelHint') }}</div>
          </v-alert>
        </div>
        <!-- 标记缩放与尺寸设置 E -->
      </v-card-text>

      <v-card-actions class="py-3 px-6 mx-n2 mb-n2 border-t bg-surface">
        <v-btn
            v-show="activeTab === 'zoom'"
            variant="text"
            color="error"
            density="comfortable"
            prepend-icon="mdi-restore"
            @click="onResetAllToDefault">
          {{ t('map.resetDefaults') }}
        </v-btn>
        <v-spacer></v-spacer>
        <v-btn
            variant="text"
            @click="emit('update:modelValue', false)">
          {{ t('basic.button.cancel') }}
        </v-btn>
        <v-btn
            variant="flat"
            color="amber"
            @click="onSaveSettings">
          {{ t('basic.button.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">
.map-setting-card {
  border-radius: 12px;
}

.zoom-config-panels :deep(.v-expansion-panel-title__overlay) {
  opacity: 0.04;
}
</style>
