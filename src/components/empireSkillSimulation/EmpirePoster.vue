<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from "vue";

import {useAuthStore} from "~/stores/userAccountStore";

import {number} from "@/assets/sripts";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {createEmpirePosterDefaults} from "@/assets/sripts/poster_config";

import EmpireCanvas from "@/components/empireSkillSimulation/EmpireCanvas.vue";
import Loading from "@/components/Loading.vue";
import PosterLayout from "@/components/poster/PosterLayout.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";

const authStore = useAuthStore();

const props = withDefaults(defineProps<{
  skills: Record<string, any>;
  skillPointsInput: Record<string, number>;
  generateImageValue: Record<string, any>;
  path?: string;
  webPath?: string;
  loading?: boolean;
  getIsSkillPointPossible?: (key: string) => boolean;
  pageInfo?: { current: number; total: number };
}>(), {
  path: '',
  webPath: '',
  loading: false,
  getIsSkillPointPossible: () => false,
  pageInfo: () => ({current: 1, total: 1}),
});

const {t, te} = useI18nUtils(computed(() => props.generateImageValue.language));

const captureRef = ref<any>(null);
const canvasRef = ref<InstanceType<typeof EmpireCanvas> | null>(null);

/**
 * 读取节点效果文本，按节点阶段与已投入点数取对应等级
 *
 * @param {any} skill 技能数据
 * @param {number} points 已投入点数
 *
 * @returns {string} 返回结果
 */
const getSkillEffect = (skill: any, points: number): string => {
  if (!skill) return '';
  const stage = Number(skill.stage) || 1;
  const level = Math.min(Math.max(Number(points) || 1, 1), stage);
  const params = {
    ...(skill.attr || {}),
    faction: t(`snb.factions.${skill.type}.name`),
  };
  let effectKey = '';
  if (stage > 1) {
    effectKey = `snb.empireSkills.${skill.id}.effects.${level}`;
  } else {
    const generalKey = `snb.empireSkills.${skill.id}.effects.general`;
    const firstKey = `snb.empireSkills.${skill.id}.effects.1`;
    effectKey = te(generalKey) ? generalKey : firstKey;
  }
  if (!te(effectKey)) return t('empireSkillSimulation.effectsNotContent');
  return t(effectKey, params);
};

// 已激活技能条目
const activeEntries = computed(() => {
  const entries: Array<{
    key: string;
    skill: any;
    points: number;
    stage: number;
    name: string;
    effect: string;
  }> = [];

  Object.entries(props.skillPointsInput || {}).forEach(([key, val]) => {
    const points = Number(val) || 0;
    const skill = props.skills?.[key];
    if (points <= 0 || !skill || key === 'root') return;
    const stage = Number(skill.stage) || 1;
    entries.push({
      key,
      skill,
      points,
      stage,
      name: t(`snb.empireSkills.${skill.id}.name`),
      effect: getSkillEffect(skill, points),
    });
  });

  return entries.sort((a, b) => {
    const typeCompare = String(a.skill.type || '').localeCompare(String(b.skill.type || ''));
    if (typeCompare !== 0) return typeCompare;
    return a.name.localeCompare(b.name);
  });
});

// 已投入总点数与已激活节点数
const totalPoints = computed(() =>
    activeEntries.value.reduce((sum, entry) => sum + entry.points, 0)
);
const activatedNodesCount = computed(() => activeEntries.value.length);

// 聚焦已选模式下需要显示的节点（已激活节点及其前置链）
const focusedKeys = computed<Set<string> | null>(() => {
  if (props.generateImageValue.viewMode !== 'active' || activeEntries.value.length === 0) return null;
  const keys = new Set<string>();
  const addWithRequisites = (key: string, depth = 0) => {
    if (!key || key === 'root' || keys.has(key) || depth > 50) return;
    const skill = props.skills?.[key];
    if (!skill) return;
    keys.add(key);
    (skill.requisite || []).forEach((reqKey: string) => addWithRequisites(reqKey, depth + 1));
  };
  activeEntries.value.forEach(entry => addWithRequisites(entry.key));
  return keys;
});

// 计算技能树边界与缩放参数
const treeBounds = computed(() => {
  const keys = focusedKeys.value
      ? Array.from(focusedKeys.value)
      : Object.keys(props.skills || {}).filter(key => key !== 'root');
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  for (const key of keys) {
    const skill = props.skills?.[key];
    if (!skill || typeof skill.x !== 'number' || typeof skill.y !== 'number') continue;
    minX = Math.min(minX, skill.x);
    maxX = Math.max(maxX, skill.x);
    minY = Math.min(minY, skill.y);
    maxY = Math.max(maxY, skill.y);
  }

  // 聚焦模式把根节点也纳入视野，保留从根节点出发的路径上下文
  if (focusedKeys.value) {
    minX = Math.min(minX, 0);
    maxX = Math.max(maxX, 0);
    minY = Math.min(minY, 0);
    maxY = Math.max(maxY, 0);
  }

  if (!isFinite(minX) || !isFinite(maxX) || !isFinite(minY) || !isFinite(maxY)) {
    return {width: 2860, height: 2340, centerX: 0, centerY: 0, isFocused: false};
  }

  const padding = focusedKeys.value ? 220 : 170;
  return {
    width: (maxX - minX) + padding * 2,
    height: (maxY - minY) + padding * 2,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    isFocused: !!focusedKeys.value,
  };
});

const posterWidth = computed(() => Number(props.generateImageValue.width) || 1200);

// 海报中技能树的绘制缩放，聚焦模式限制最大缩放避免节点过大
const treeScale = computed(() => {
  const bounds = treeBounds.value;
  const fit = posterWidth.value / (bounds.width || 1);
  return bounds.isFocused ? Math.min(fit, 1.2) : fit;
});

const treeDisplayHeight = computed(() =>
    Math.max(240, Math.round((treeBounds.value.height || 1) * treeScale.value))
);

// 传给只读画布的初始视野变换
const canvasTransform = computed(() => ({
  k: treeScale.value,
  x: posterWidth.value / 2 - treeBounds.value.centerX * treeScale.value,
  y: treeDisplayHeight.value / 2 - treeBounds.value.centerY * treeScale.value,
}));

const posterTitle = computed(() =>
    props.generateImageValue.filename || t('empireSkillSimulation.share.defaultTitle')
);

/**
 * 等待画布完成节点与阵营图标绘制
 */
const loadEmpireData = async () => {
  await nextTick();
  canvasRef.value?.resizeCanvas?.();
  canvasRef.value?.requestRender?.();
};

watch([
  () => props.skills,
  () => props.skillPointsInput,
  () => props.generateImageValue.width,
  () => props.generateImageValue.viewMode,
], () => {
  loadEmpireData();
}, {deep: true});

onMounted(async () => {
  await loadEmpireData();
});

defineExpose({
  loadEmpireData,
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
    <!-- 帝国技能头部统计 S -->
    <template v-slot:header-right>
      <div class="empire-poster-header-stats d-flex align-center">
        <div class="empire-poster-header-stat">
          <div class="empire-poster-header-stat-value text-h5 font-weight-bold text-amber">
            {{ totalPoints || 0 }}
          </div>
          <div class="empire-poster-header-stat-label text-caption opacity-60">
            {{ t('empireSkillSimulation.share.pointsSpent') }}
          </div>
        </div>
        <v-divider vertical inset thickness="2" opacity=".3" class="mx-2"></v-divider>
        <div class="empire-poster-header-stat">
          <div class="empire-poster-header-stat-value text-h5 font-weight-bold">
            {{ activatedNodesCount || 0 }}
          </div>
          <div class="empire-poster-header-stat-label text-caption opacity-60">
            {{ t('empireSkillSimulation.share.activatedNodes') }}
          </div>
        </div>
      </div>
    </template>
    <!-- 帝国技能头部统计 E -->

    <!-- 标题隐藏头部时的统计看板 S -->
    <div class="px-6 d-flex align-center flex-wrap ga-4 mt-2 mb-2" v-if="generateImageValue.isShowTitle && !generateImageValue.isShowHeader">
      <div class="d-flex align-center ga-4 text-body-2 opacity-80">
        <span>
          <span class="text-amber font-weight-bold">{{ totalPoints || 0 }}</span>
          <span class="opacity-60 ml-1">{{ t('empireSkillSimulation.share.pointsSpent') }}</span>
        </span>
        <v-divider vertical inset thickness="2" opacity=".3"></v-divider>
        <span>
          <span class="font-weight-bold">{{ activatedNodesCount || 0 }}</span>
          <span class="opacity-60 ml-1">{{ t('empireSkillSimulation.share.activatedNodes') }}</span>
        </span>
      </div>
    </div>
    <!-- 标题隐藏头部时的统计看板 E -->

    <!-- 帝国技能树预览 S -->
    <div class="mb-6" v-if="generateImageValue.isShowTree">
      <div
          class="empire-tree-preview-container position-relative overflow-hidden"
          :style="{
            width: `${posterWidth}px`,
            height: `${treeDisplayHeight}px`,
            background: 'transparent'
          }">
        <EmpireCanvas
            ref="canvasRef"
            :skills="skills"
            :selected-key="null"
            :skill-points-input="skillPointsInput"
            :scale-extent="[0.1, 10]"
            :is-debug="false"
            :get-is-skill-point-possible="getIsSkillPointPossible"
            :readonly="true"
            :initial-transform="canvasTransform"
            :dpr="1"
            :translator="t"
            :exists="te"
            class="empire-tree-preview-canvas"
        />
      </div>
    </div>
    <!-- 帝国技能树预览 E -->

    <!-- 已激活技能列表 S -->
    <div class="px-8 mb-6" v-if="generateImageValue.isShowSkills && activeEntries.length > 0">
      <div class="d-flex align-center ga-2 mb-3">
        <span class="text-h5 text-uppercase tracking-wider text-amber">
          {{ t('empireSkillSimulation.share.skillsTitle') }}
        </span>
        <v-chip size="x-small" color="amber" variant="tonal" class="ml-1">
          {{ activeEntries.length }}
        </v-chip>
      </div>

      <v-row density="compact">
        <v-col
            v-for="entry in activeEntries"
            :key="entry.key"
            :cols="posterWidth >= 1400 ? 6 : 12">
          <v-card variant="text" class="bg-surface-darken-2 pa-3 d-flex align-start ga-3" rounded="lg">
            <ItemSlotBase size="42px" :padding="0" class="flex-shrink-0 d-inline-flex">
              <FactionIconWidget :name="entry.skill.type" size="42px"></FactionIconWidget>
            </ItemSlotBase>
            <div class="overflow-hidden flex-grow-1">
              <div class="d-flex align-center ga-2 mb-1">
                <span class="text-subtitle-2 font-weight-bold text-amber text-truncate">{{ entry.name }}</span>
                <v-chip
                    v-if="entry.stage > 1"
                    size="x-small"
                    color="amber"
                    variant="tonal"
                    class="font-weight-bold flex-shrink-0">
                  {{ number.intToRoman(entry.points) }}
                </v-chip>
              </div>
              <div class="text-caption opacity-80 text-pre-line" style="line-height: 1.5;">
                {{ entry.effect }}
              </div>
            </div>
          </v-card>
        </v-col>
      </v-row>
    </div>
    <!-- 已激活技能列表 E -->
  </PosterLayout>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";

.empire-poster-header-stats {
  display: flex;
  align-items: center;

  .empire-poster-header-stat {
    min-width: 88px;
    text-align: center;
  }

  .empire-poster-header-stat-label {
    line-height: 1.2;
  }
}

.empire-tree-preview-container {
  background: transparent;
  display: block;
}

.empire-tree-preview-canvas {
  width: 100%;
  height: 100%;
}
</style>
