<script setup lang="ts">
import {computed} from "vue";
import {useI18n} from "vue-i18n";

import languagesConfig from "@/config/languages";

import {
  getSharePosterPanelTabs,
  type SharePosterPanelTab,
  type SharePosterPanelType
} from "@/assets/sripts/share_poster_tabs";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";

const props = withDefaults(defineProps<{
  type?: SharePosterPanelType;
  activeTab?: SharePosterPanelTab;
  hasMastery?: boolean;
  hasWheel?: boolean;
  hasWarehouse?: boolean;
  hasInfo?: boolean;
  assemblyModelValue?: any;
  masteryModelValue?: any;
  empireModelValue?: any;
  rankingModelValue?: any;
  generateImageConfig?: any;
}>(), {
  type: 'assembly',
  activeTab: 'common',
  hasMastery: false,
  hasWheel: true,
  hasWarehouse: true,
  hasInfo: true,
  assemblyModelValue: () => ({}),
  masteryModelValue: () => ({}),
  empireModelValue: () => ({}),
  rankingModelValue: () => ({}),
  generateImageConfig: () => ({
    widths: [1050, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 2048],
    formats: ['png', 'jpg', 'webp'],
    qualitys: [.6, .8, .9, 1],
    backgrounds: ['#1a1a1a', '#000', '#0a0d12', '#121924', 'rgb(35,26,0)'],
    languages: languagesConfig.child
  })
});

const emit = defineEmits<{
  'update:assemblyModelValue': [val: any];
  'update:masteryModelValue': [val: any];
  'update:empireModelValue': [val: any];
  'update:rankingModelValue': [val: any];
}>();

const {t} = useI18n();

const showRankingOnly = computed(() => props.type === 'ranking');
const showAssembly = computed(() => props.type === 'assembly' || props.type === 'both');
const showMastery = computed(() => props.type === 'mastery' || (props.type === 'both' && props.hasMastery));
const showEmpire = computed(() => props.type === 'empire');
const showWheel = computed(() => props.type === 'both');
const showWarehouse = computed(() => props.type === 'both');
const showInfo = computed(() => props.type === 'both');

/**
 * 通用配置数据源：配装/合并模式使用配装配置，精通独立模式使用精通配置
 */
const commonModel = computed(() => {
  if (props.type === 'mastery') return props.masteryModelValue;
  if (props.type === 'empire') return props.empireModelValue;
  if (props.type === 'ranking') return props.rankingModelValue;
  return props.assemblyModelValue;
});

/**
 * 页签列表（排行海报无页签）
 */
const tabs = computed(() => getSharePosterPanelTabs(props.type, props.hasMastery, t as (key: string) => string));

/**
 * 当前实际展示的窗口（页签被隐藏时自动回退到通用）
 */
const activeWindow = computed<SharePosterPanelTab | 'ranking'>(() => {
  if (showRankingOnly.value) return 'ranking';
  if (tabs.value.some(tab => tab.value === props.activeTab)) return props.activeTab;
  return tabs.value[0]?.value || 'common';
});

/**
 * 语言友好标签解析（兼容下划线和连字符格式）
 */
const getLanguageLabel = (val: any) => {
  if (!val) return "";
  const raw = typeof val === 'object' ? (val.value || val.label || val.title || '') : String(val);
  const normalized = raw.replace("_", "-").toLowerCase();
  const found = languagesConfig.child.find((item: any) => item.value.toLowerCase() === normalized);
  return found ? found.label : raw;
};
</script>

<template>
  <div class="share-poster-setting-panel-root">
    <v-window class="mt-2 px-5" :model-value="activeWindow">
      <!-- 排行海报设置页 S -->
      <v-window-item value="ranking" v-if="showRankingOnly">
        <v-row>
          <v-col cols="12">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.filename') }}</div>
            <v-text-field
                v-model="rankingModelValue.filename"
                maxlength="100"
                density="comfortable"
                variant="filled"
                hide-details></v-text-field>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.width') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="rankingModelValue.width"
                :items="generateImageConfig.widths"
                hide-details>
            </v-select>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.format') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="rankingModelValue.format"
                :items="generateImageConfig.formats"
                hide-details>
            </v-select>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.quality') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="rankingModelValue.quality"
                :items="generateImageConfig.qualitys"
                hide-details>
            </v-select>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.language') }}</div>
            <v-select
                variant="filled"
                item-value="value"
                item-title="label"
                density="comfortable"
                v-model="rankingModelValue.language"
                :items="generateImageConfig.languages"
                hide-details>
              <template v-slot:selection="{ item }">
                {{ getLanguageLabel((item as any)?.value || rankingModelValue.language) }}
              </template>
            </v-select>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.backgroundColor') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="rankingModelValue.background"
                :items="generateImageConfig.backgrounds"
                hide-details>
              <template v-slot:append>
                <v-card border variant="text">
                  <ItemSlotBase size="40px" :padding="0" :style="`background: ${rankingModelValue.background}`"></ItemSlotBase>
                </v-card>
              </template>
              <template v-slot:item="{props: itemProps, item}">
                <v-list-item v-bind="itemProps">
                  <template v-slot:append>
                    <ItemSlotBase size="30px" :padding="0" :style="`background: ${(item as any).raw ?? item}`"></ItemSlotBase>
                  </template>
                </v-list-item>
              </template>
            </v-select>
          </v-col>

          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="rankingModelValue.isShowItemName" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showItemName') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="rankingModelValue.isShowTitle" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="rankingModelValue.isShowHeader" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="rankingModelValue.isShowTabs" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTabs') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="rankingModelValue.isShowDescription" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showDescription') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 排行海报设置页 E -->

      <!-- 通用设置页 S -->
      <v-window-item value="common" v-if="!showRankingOnly">
        <v-row>
          <v-col cols="12">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.filename') }}</div>
            <v-text-field
                v-model="commonModel.filename"
                maxlength="100"
                density="comfortable"
                variant="filled"
                hide-details></v-text-field>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.width') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="commonModel.width"
                :items="generateImageConfig.widths"
                hide-details>
            </v-select>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.format') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="commonModel.format"
                :items="generateImageConfig.formats"
                hide-details>
            </v-select>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.quality') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="commonModel.quality"
                :items="generateImageConfig.qualitys"
                hide-details>
            </v-select>
          </v-col>

          <v-col cols="6">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.language') }}</div>
            <v-select
                variant="filled"
                item-value="value"
                item-title="label"
                density="comfortable"
                v-model="commonModel.language"
                :items="generateImageConfig.languages"
                hide-details>
              <template v-slot:selection="{ item }">
                {{ getLanguageLabel((item as any)?.value || commonModel.language) }}
              </template>
            </v-select>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <div class="mb-2 text-caption opacity-80">{{ t('assembly.share.backgroundColor') }}</div>
            <v-select
                variant="filled"
                density="comfortable"
                v-model="commonModel.background"
                :items="generateImageConfig.backgrounds"
                hide-details>
              <template v-slot:append>
                <v-card border variant="text">
                  <ItemSlotBase size="40px" :padding="0" :style="`background: ${commonModel.background}`"></ItemSlotBase>
                </v-card>
              </template>
              <template v-slot:item="{props: itemProps, item}">
                <v-list-item v-bind="itemProps">
                  <template v-slot:append>
                    <ItemSlotBase size="30px" :padding="0" :style="`background: ${(item as any).raw ?? item}`"></ItemSlotBase>
                  </template>
                </v-list-item>
              </template>
            </v-select>
          </v-col>

          <v-col cols="12" v-if="type === 'both'">
            <v-divider>{{ t('assembly.share.mergeTitle') }}</v-divider>
          </v-col>

          <v-col cols="12" v-if="type === 'both'">
            <v-switch v-model="assemblyModelValue.isMergePoster" inset hide-details density="compact">
              <template v-slot:append>
                <span class="text-caption">{{ t('assembly.share.mergePoster') }}</span>
              </template>
            </v-switch>
            <div class="text-caption opacity-60 mt-1">
              {{ t('assembly.share.mergePosterHint') }}
            </div>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 通用设置页 E -->

      <!-- 配装海报设置页 S -->
      <v-window-item value="assembly" v-if="showAssembly">
        <v-row>
          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowEmptySlot" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showEmptySlot') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowItemName" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showItemName') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isFullName" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.fullName') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowWeaponIconArray" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showWeaponIconArray') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowTitle" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowHeader" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowTabs" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTabs') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.isShowDescription" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showDescription') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 配装海报设置页 E -->

      <!-- 精通海报设置页 S -->
      <v-window-item value="mastery" v-if="showMastery">
        <v-row>
          <v-col cols="12">
            <div class="mb-2 text-caption opacity-80">{{ t('mastery.share.treeTitle') }} ({{ t('mastery.share.imageStyleTitle') }})</div>
            <v-btn-toggle
                v-model="masteryModelValue.viewMode"
                mandatory
                density="compact"
                color="amber"
                class="w-100">
              <v-btn value="full" class="flex-grow-1">
                {{ t('mastery.share.viewFullTree') }}
              </v-btn>
              <v-btn value="active" class="flex-grow-1">
                {{ t('mastery.share.viewActivePath') }}
              </v-btn>
            </v-btn-toggle>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="masteryModelValue.isShowHeader" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('mastery.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="masteryModelValue.isShowTitle" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('mastery.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="masteryModelValue.isShowTree" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('mastery.share.showTree') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="masteryModelValue.isShowSeasonal" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('mastery.share.showSeasonal') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="masteryModelValue.isShowEffects" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('mastery.share.showEffects') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="masteryModelValue.isShowQrCode" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('mastery.share.showQrCode') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 精通海报设置页 E -->

      <!-- 帝国技能海报设置页 S -->
      <v-window-item value="empire" v-if="showEmpire">
        <v-row>
          <v-col cols="12">
            <div class="mb-2 text-caption opacity-80">{{ t('empireSkillSimulation.share.treeTitle') }} ({{ t('assembly.share.imageStyleTitle') }})</div>
            <v-btn-toggle
                v-model="empireModelValue.viewMode"
                mandatory
                density="compact"
                color="amber"
                class="w-100">
              <v-btn value="full" class="flex-grow-1">
                {{ t('empireSkillSimulation.share.viewFullTree') }}
              </v-btn>
              <v-btn value="active" class="flex-grow-1">
                {{ t('empireSkillSimulation.share.viewActivePath') }}
              </v-btn>
            </v-btn-toggle>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="empireModelValue.isShowHeader" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="empireModelValue.isShowTitle" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="empireModelValue.isShowTree" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('empireSkillSimulation.share.showTree') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="empireModelValue.isShowSkills" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('empireSkillSimulation.share.showSkills') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="empireModelValue.isShowQrCode" inset hide-details density="compact">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('empireSkillSimulation.share.showQrCode') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 帝国技能海报设置页 E -->

      <!-- 轮盘海报设置页 S -->
      <v-window-item value="wheel" v-if="showWheel">
        <v-row>
          <v-col cols="12">
            <v-switch v-model="assemblyModelValue.isShowWheel" inset hide-details density="compact" :disabled="!hasWheel">
              <template v-slot:append>
                <span class="text-caption">{{ t('assembly.share.showWheelPoster') }}</span>
              </template>
            </v-switch>
            <div class="text-caption opacity-60 mt-1">
              {{ hasWheel ? t('assembly.share.modulePosterHint') : t('assembly.share.noWheelData') }}
            </div>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.wheelShowHeader" inset hide-details density="compact" :disabled="!hasWheel || !assemblyModelValue.isShowWheel">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.wheelShowTitle" inset hide-details density="compact" :disabled="!hasWheel || !assemblyModelValue.isShowWheel">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 轮盘海报设置页 E -->

      <!-- 船仓海报设置页 S -->
      <v-window-item value="warehouse" v-if="showWarehouse">
        <v-row>
          <v-col cols="12">
            <v-switch v-model="assemblyModelValue.isShowWarehouse" inset hide-details density="compact" :disabled="!hasWarehouse">
              <template v-slot:append>
                <span class="text-caption">{{ t('assembly.share.showWarehousePoster') }}</span>
              </template>
            </v-switch>
            <div class="text-caption opacity-60 mt-1">
              {{ hasWarehouse ? t('assembly.share.modulePosterHint') : t('assembly.share.noWarehouseData') }}
            </div>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.warehouseShowHeader" inset hide-details density="compact" :disabled="!hasWarehouse || !assemblyModelValue.isShowWarehouse">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.warehouseShowTitle" inset hide-details density="compact" :disabled="!hasWarehouse || !assemblyModelValue.isShowWarehouse">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 船仓海报设置页 E -->

      <!-- 信息海报设置页 S -->
      <v-window-item value="info" v-if="showInfo">
        <v-row>
          <v-col cols="12">
            <v-switch v-model="assemblyModelValue.isShowInfo" inset hide-details density="compact" :disabled="!hasInfo">
              <template v-slot:append>
                <span class="text-caption">{{ t('assembly.share.showInfoPoster') }}</span>
              </template>
            </v-switch>
            <div class="text-caption opacity-60 mt-1">
              {{ hasInfo ? t('assembly.share.modulePosterHint') : t('assembly.share.noInfoData') }}
            </div>
          </v-col>

          <v-col cols="12">
            <v-divider>{{ t('assembly.share.imageStyleTitle') }}</v-divider>
          </v-col>

          <v-col cols="12">
            <v-row>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.infoShowHeader" inset hide-details density="compact" :disabled="!hasInfo || !assemblyModelValue.isShowInfo">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showHeader') }}</span>
                  </template>
                </v-switch>
              </v-col>
              <v-col cols="6">
                <v-switch v-model="assemblyModelValue.infoShowTitle" inset hide-details density="compact" :disabled="!hasInfo || !assemblyModelValue.isShowInfo">
                  <template v-slot:append>
                    <span class="text-caption">{{ t('assembly.share.showTitle') }}</span>
                  </template>
                </v-switch>
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-window-item>
      <!-- 信息海报设置页 E -->
    </v-window>
  </div>
</template>
