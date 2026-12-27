<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from "vue";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {useAuthStore} from "~/stores/userAccountStore";
import {createMasteryPosterDefaults} from "@/assets/sripts/poster_config";

import Loading from "@/components/Loading.vue";
import MasteryView from "@/components/mastery/MasteryView.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MasteryIconWidget from "@/components/snbWidget/masteryIconWidget.vue";
import MasteryName from "@/components/snbWidget/masteryName.vue";
import PosterLayout from "@/components/poster/PosterLayout.vue";

const authStore = useAuthStore();

const props = defineProps({
  seasonId: {
    type: String,
    default: ''
  },
  seasonTitle: {
    type: String,
    default: ''
  },
  selectedNodeIds: {
    type: Object as () => Set<string>,
    default: () => new Set()
  },
  activeTree: {
    type: Object,
    default: () => ({})
  },
  localNodes: {
    type: Object,
    default: () => ({})
  },
  regularPointsSpent: {
    type: Number,
    default: 0
  },
  maxPoints: {
    type: Number,
    default: 40
  },
  activeSeasonalPerks: {
    type: Array as () => any[],
    default: () => []
  },
  aggregatedEffects: {
    type: Array as () => any[],
    default: () => []
  },
  generateImageValue: {
    type: Object,
    default: () => ({
      ...createMasteryPosterDefaults(),
      isShowHeader: true
    })
  },
  path: {
    type: String,
    default: ""
  },
  webPath: {
    type: String,
    default: ""
  },
  loading: {
    type: Boolean,
    default: false
  },
  getSkillName: {
    type: Function,
    default: (k: string) => k
  },
  getSkillDesc: {
    type: Function,
    default: (k: string) => ''
  },
  getNodeIconUrl: {
    type: Function,
    default: (k: string) => ''
  },
  getCategoryColor: {
    type: Function,
    default: (cat: string) => '#ffffff'
  },
  isNodeActive: {
    type: Function,
    default: () => false
  },
  isNodeAvailable: {
    type: Function,
    default: () => false
  },
  pageInfo: {
    type: Object as () => { current: number; total: number },
    default: () => ({ current: 1, total: 1 })
  }
});

const {t} = useI18nUtils(computed(() => props.generateImageValue.language));

const captureRef = ref<any>(null);
const masteryViewRef = ref<InstanceType<typeof MasteryView> | null>(null);

// 统计各分类投入点数
const categoryPoints = computed(() => {
  const stats: Record<string, number> = {
    defensive: 0,
    offensive: 0,
    impetus: 0,
    default: 0
  };
  for (const id of props.selectedNodeIds) {
    const node = props.localNodes[id] || (props.activeTree?.nodes && props.activeTree.nodes[id]);
    if (node && node.role !== 'seasonalPerk') {
      const cat = node.category || 'default';
      stats[cat] = (stats[cat] || 0) + 1;
    }
  }
  return stats;
});

// 计算覆盖全部节点的星图边界与 1.0 缩放参数
const treeBounds = computed(() => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const nodes = Object.values(props.localNodes || {}) as any[];

  for (const n of nodes) {
    if (n.position) {
      minX = Math.min(minX, n.position.x);
      maxX = Math.max(maxX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxY = Math.max(maxY, n.position.y);
    }
  }

  if (!isFinite(minX) || !isFinite(maxX)) {
    return {
      treeWidth: 5862,
      treeHeight: 4377,
      tx: 2931,
      ty: 2188
    };
  }

  const padding = 120; // 边距保证节点圆环、发光、图标及下方文字完整无裁切
  const treeWidth = Math.ceil((maxX - minX) + padding * 2);
  const treeHeight = Math.ceil((maxY - minY) + padding * 2);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  // 在 1.0 缩放下，将节点坐标中心映射到画布中心
  const tx = treeWidth / 2 - centerX * 1.0;
  const ty = treeHeight / 2 - centerY * 1.0;

  return {
    treeWidth,
    treeHeight,
    tx,
    ty
  };
});

const posterTreeWidth = computed(() => {
  return props.generateImageValue.width || 1200;
});

const treeDisplayScale = computed(() => {
  const tw = treeBounds.value.treeWidth || 5862;
  return posterTreeWidth.value / tw;
});

const treeDisplayHeight = computed(() => {
  const th = treeBounds.value.treeHeight || 4377;
  return Math.round(th * treeDisplayScale.value);
});

/**
 * 精通海报标题文本
 */
const posterTitle = computed(() => {
  return props.generateImageValue.filename || props.seasonTitle;
});

/**
 * 加载精通星图数据
 */
const loadMasteryData = async () => {
  await nextTick();
  if (masteryViewRef.value) {
    await masteryViewRef.value.preloadAllIcons?.();
    masteryViewRef.value.requestRender?.();
  }
};

watch([
  () => props.localNodes,
  () => props.selectedNodeIds,
  () => props.generateImageValue.width,
  () => props.seasonId
], () => {
  loadMasteryData();
}, {deep: true});

onMounted(async () => {
  await loadMasteryData();
});

defineExpose({
  loadMasteryData,
  posterEl: computed(() => captureRef.value?.posterEl || captureRef.value?.$el || captureRef.value)
});
</script>

<template>
  <PosterLayout
      ref="captureRef"
      :config="generateImageValue"
      :title="posterTitle"
      :path="path"
      :web-path="webPath"
      :language="generateImageValue.language"
      :loading="loading"
      :min-height="400"
      card-class="pt-6 pb-6"
      footer-class="px-8 pt-4"
      footer-row-class=""
      :hide-footer-on-loading="false"
      :show-qr-code="generateImageValue.isShowQrCode !== false"
      show-qr-caption
      :user-avatar="authStore.user?.userAvatar"
      :username="authStore.user?.alternativeName || authStore.user?.username || ''"
      bold-username
      :avatar-size="26"
      avatar-rounded
      :page-info="pageInfo"
      page-info-class="pb-3 pt-2"
      :overlay-opacity="0.9"
      :loading-size="100">
    <!-- 精通头部统计 S -->
    <template v-slot:header-right>
      <div class="masteryPoster-headerStats d-flex align-center">
        <div class="masteryPoster-headerStat">
          <div class="masteryPoster-headerStatValue text-h5 font-weight-bold text-amber">
            {{ regularPointsSpent || 0 }}<span class="text-caption opacity-50">/{{ maxPoints || 0 }}</span>
          </div>
          <div class="masteryPoster-headerStatLabel text-caption opacity-60">
            {{ t('mastery.share.pointsSpent') }}
          </div>
        </div>
        <v-divider vertical inset thickness="2" opacity=".3" class="mx-2"></v-divider>
        <div class="masteryPoster-headerStat">
          <div class="masteryPoster-headerStatValue text-h5 font-weight-bold">
            {{ selectedNodeIds.size || 0 }}
          </div>
          <div class="masteryPoster-headerStatLabel text-caption opacity-60">
            {{ t('mastery.share.activatedNodes') }}
          </div>
        </div>
        <template v-if="activeSeasonalPerks.length > 0">
          <v-divider vertical inset thickness="2" opacity=".3" class="mx-2"></v-divider>
          <div class="masteryPoster-headerStat">
            <div class="masteryPoster-headerStatValue text-h5 font-weight-bold text-amber-lighten-2">
              {{ activeSeasonalPerks.length }}
            </div>
            <div class="masteryPoster-headerStatLabel text-caption opacity-60">
              {{ t('mastery.share.activePerks') }}
            </div>
          </div>
        </template>
      </div>
    </template>
    <!-- 精通头部统计 E -->

    <!-- 赛季标识与数据看板 S -->
    <div class="px-6 d-flex align-center flex-wrap ga-4 mt-2 mb-2" v-if="generateImageValue.isShowTitle">
      <v-chip size="small" color="amber" variant="flat" class="font-weight-bold">
        {{ seasonTitle }}
      </v-chip>

      <div v-if="!generateImageValue.isShowHeader" class="d-flex align-center ga-4 text-body-2 opacity-80">
        <span>
          <span class="text-amber font-weight-bold">{{ regularPointsSpent || 0 }}</span>
          <span class="opacity-60">/{{ maxPoints || 0 }}</span>
          <span class="opacity-60 ml-1">{{ t('mastery.share.pointsSpent') }}</span>
        </span>
        <v-divider vertical inset thickness="2" opacity=".3"></v-divider>
        <span>
          <span class="font-weight-bold">{{ selectedNodeIds.size || 0 }}</span>
          <span class="opacity-60 ml-1">{{ t('mastery.share.activatedNodes') }}</span>
        </span>
        <template v-if="activeSeasonalPerks.length > 0">
          <v-divider vertical inset thickness="2" opacity=".3"></v-divider>
          <span>
            <span class="text-amber-lighten-2 font-weight-bold">{{ activeSeasonalPerks.length }}</span>
            <span class="opacity-60 ml-1">{{ t('mastery.share.activePerks') }}</span>
          </span>
        </template>
      </div>
    </div>
    <!-- 赛季标识与数据看板 E -->

    <!-- 专精星图预览 S -->
    <div class="mb-6" v-if="generateImageValue.isShowTree">
      <div
          v-if="Object.keys(localNodes || {}).length === 0"
          class="py-16 text-center opacity-50"
          style="min-height: 300px;">
        <Loading size="60"></Loading>
      </div>
      <div
          v-else
          class="mastery-tree-preview-container position-relative overflow-hidden"
          :style="{
            width: `${posterTreeWidth}px`,
            height: `${treeDisplayHeight}px`,
            background: 'transparent'
          }">
        <div
            :style="{
              width: `${treeBounds.treeWidth}px`,
              height: `${treeBounds.treeHeight}px`,
              transform: `scale(${treeDisplayScale})`,
              transformOrigin: 'top left',
              position: 'absolute',
              top: 0,
              left: 0,
              background: 'transparent'
            }">
          <MasteryView
              ref="masteryViewRef"
              :nodes="localNodes as any"
              :selected-node="null"
              :selected-node-ids="selectedNodeIds"
              :regular-points-spent="regularPointsSpent"
              :scale-extent="[0.1, 10]"
              :get-node-icon-url="getNodeIconUrl as any"
              :get-skill-name="getSkillName as any"
              :is-node-active="isNodeActive as any"
              :is-node-available="isNodeAvailable as any"
              :initial-scale="1"
              :initial-tx="treeBounds.tx"
              :initial-ty="treeBounds.ty"
              :readonly="true"
              :dpr="1"
          />
        </div>
      </div>
    </div>
    <!-- 专精星图预览 E -->

    <!-- 已激活赛季核心特长 S -->
    <div class="px-8 mb-6" v-if="generateImageValue.isShowSeasonal && activeSeasonalPerks.length > 0">
      <div class="d-flex align-center ga-2 mb-3">
        <span class="text-h5 text-uppercase tracking-wider text-amber">
          {{ t('mastery.share.seasonalTitle') }}
        </span>
        <v-chip size="x-small" color="amber" variant="tonal" class="ml-1">
          {{ activeSeasonalPerks.length }}
        </v-chip>
      </div>

      <v-row>
        <v-col
            v-for="perk in activeSeasonalPerks"
            :key="perk.key || perk.id"
            :cols="activeSeasonalPerks.length <= 2 ? 4 : (generateImageValue.width >= 1400 ? (activeSeasonalPerks.length <= 4 ? 3 : 4) : 4)">
          <v-row>
            <v-col cols="auto">
              <ItemSlotBase size="55px">
                <MasteryIconWidget :id="perk.key"></MasteryIconWidget>
              </ItemSlotBase>
            </v-col>
            <v-col>
              <div class="mb-1 d-flex ga-2 align-center text-subtitle-2 font-weight-bold text-truncate text-amber">
                <u class="u"><MasteryName :id="perk.id"></MasteryName></u>
                <div class="text-caption opacity-50">
                  {{ t('mastery.perkRequirement', {cost: perk.cost}) }}
                </div>
              </div>
              <div class="text-caption opacity-80 flex-grow-1" style="font-size: 11px !important; line-height: 1.45;">
                {{ getSkillDesc((perk as any).skill || perk.id, perk.key) }}
              </div>
            </v-col>
          </v-row>
        </v-col>
      </v-row>
    </div>
    <!-- 已激活赛季核心特长 E -->

    <!-- 专精聚合效果统计 S -->
    <div class="px-8 mb-6" v-if="generateImageValue.isShowEffects && aggregatedEffects.length > 0">
      <div class="d-flex align-center ga-2 mb-3">
        <span class="text-h5 text-uppercase tracking-wider text-amber">
          {{ t('mastery.share.effectsTitle') }}
        </span>
        <v-chip size="x-small" color="amber" variant="tonal" class="ml-1">
          {{ aggregatedEffects.length }}
        </v-chip>
      </div>

      <v-row density="compact">
        <v-col
            v-for="eff in aggregatedEffects"
            :key="eff.id"
            :cols="generateImageValue.width >= 1500 ? 3 : (generateImageValue.width >= 1800 ? 4 : 6)">
          <v-card variant="text" class="bg-surface-darken-2 d-flex align-center justify-space-between ga-2" rounded="lg">
            <div class="d-flex align-center ga-2 overflow-hidden">
              <div class="overflow-hidden">
                <div class="text-caption font-weight-bold text-truncate text-amber u" v-if="eff.name">
                  {{ eff.name }}

                  <v-chip
                      v-if="eff.contributors && eff.contributors.length > 1"
                      size="x-small"
                      variant="tonal"
                      color="amber"
                      class="font-weight-bold flex-shrink-0 ml-2">
                    ×{{ eff.contributors.length }}
                  </v-chip>
                </div>
                <div class="text-caption opacity-75 text-truncate opacity-60">{{ eff.renderedDescription }}</div>
              </div>
            </div>
          </v-card>
        </v-col>
      </v-row>
    </div>
    <!-- 专精聚合效果统计 E -->
  </PosterLayout>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";

.masteryPoster-headerStats {
  display: flex;
  align-items: center;

  .masteryPoster-headerStat {
    min-width: 88px;
    text-align: center;
  }

  .masteryPoster-headerStatLabel {
    line-height: 1.2;
  }
}

.mastery-tree-preview-container {
  background: transparent;
  display: block;
}
</style>
