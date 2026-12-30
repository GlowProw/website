<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';
import type {Mastery} from 'glow-prow-data';
import {useMasteryController} from '@/assets/sripts/use_mastery_controller';
import MasteryView from '@/components/mastery/MasteryView.vue';
import MasteryToolbar from '@/components/mastery/MasteryToolbar.vue';
import MasteryInfoPanel from '@/components/mastery/MasteryInfoPanel.vue';
import MasteryNodeCard from '@/components/mastery/MasteryNodeCard.vue';
import MasteryDebugNodeCard from '@/components/mastery/MasteryDebugNodeCard.vue';
import MasteryFooter from '@/components/mastery/MasteryFooter.vue';
import MasteryDebugPanel from '@/components/mastery/MasteryDebugPanel.vue';
import MasteryShareDialog from '@/components/mastery/MasteryShareDialog.vue';
import MasterySaveDialog from '@/components/mastery/MasterySaveDialog.vue';
import SkillTreeSetting from '@/components/setting/SkillTreeSetting.vue';
import StylizedLineBackground from '@/components/StylizedLineBackground.vue';

const {t} = useI18n();
const masteryViewRef = ref<HTMLDivElement | null>(null);
const canvasCompRef = ref<InstanceType<typeof MasteryView> | null>(null);

const {
  route,
  router,
  isDebug,
  mobile,
  notify,
  svgScaleExtent,
  scaleExtent,
  transform,
  initialTransform,
  selectedSeasonId,
  seasonOptions,
  activeTree,
  maxPoints,
  localNodes,
  selectedNodeIds,
  selectedNode,
  regularPointsSpent,
  activeSeasonalPerks,
  aggregatedEffects,
  filteredAggregatedEffects,
  effectsFilter,
  expandedEffectIds,
  isAllEffectsExpanded,
  isLeftPanelOpen,
  panelExpanded,
  showShareDialog,
  searchSelected,
  searchItems,
  locateTargetNode,
  getSkillName,
  getSkillDesc,
  getNodeIconUrl,
  isNodeActive,
  isNodeAvailable,
  getNodeState,
  getNodeStateColor,
  getNodeStateText,
  getCategoryColor,
  getNodeRequirementItems,
  toggleNodeActivation,
  resetPoints,
  selectNode,
  locateNodeById,
  toggleEffectExpand,
  toggleAllEffectsExpanded,
  generateShareCode,
  getShareUrl,
  copyShareUrl,
  loadFromShareCode,
  initFromUrlParams,
  savedBuilds,
  showSaveDialog,
  saveBuild,
  deleteBuild,
  loadBuild,
  debugCreateNode,
  debugInsertNodeBetween,
  debugDeleteNode,
  debugUpdateNodeFields,
  debugRenameNode,
  debugToggleRequisite,
  exportRawSeasonTree,
} = useMasteryController({});

// 页面设置弹窗开关
const showSettingDialog = ref(false);

const shareUrl = computed(() => {
  if (selectedNodeIds.value) {
    // 建立依赖
  }
  return getShareUrl();
});

const shareCode = computed(() => {
  if (selectedNodeIds.value) {
    // 建立依赖
  }
  return generateShareCode();
});

const activeSeasonTitle = computed(() => {
  return seasonOptions.value?.find(s => s.id === selectedSeasonId.value)?.title || selectedSeasonId.value;
});

function onLocateNode(id: string) {
  locateNodeById(id);
  const node = localNodes.value[id];
  if (node) {
    canvasCompRef.value?.locateNode(node);
  }
}

watch(searchSelected, (val) => {
  if (val) {
    onLocateNode(val);
  }
});

watch(locateTargetNode, (node) => {
  if (node) {
    canvasCompRef.value?.locateNode(node as any);
  }
});

watch(selectedSeasonId, (newSeason) => {
  router.replace({
    query: {
      ...route.query,
      season: newSeason
    }
  });
});

function exportDebugJson() {
  // 导出当前赛季的原始数据
  // 而非运行时处理过的节点实例
  const data = exportRawSeasonTree();
  navigator.clipboard.writeText(data).then(() => {
    notify(t('mastery.debug.copied'), 'success');
  }).catch(() => {
    notify(t('mastery.shareDialog.copyFailed'), 'error');
  });
}

// localNodes 为浅拷贝的普通对象
// 缺少 Mastery 的 _entityType 标记，这里对齐既有做法做边界转换
const debugSelectedNode = computed<Mastery | null>(() => selectedNode.value as Mastery | null);

function requestCanvasRender() {
  canvasCompRef.value?.requestRender();
}

function onDebugAddNode(position: { x: number; y: number }) {
  debugCreateNode(position);
  requestCanvasRender();
}

function onDebugInsertNode(payload: { parentKey: string; childKey: string; position: { x: number; y: number } }) {
  debugInsertNodeBetween(payload.parentKey, payload.childKey, payload.position);
  requestCanvasRender();
}

/**
 * 调试模式下确认并删除指定专精节点
 *
 * @param node 目标节点信息
 */
async function onDebugDeleteNode(node: { key: string; id: string }) {
  const name = getSkillName(node.id, node.key);
  const { confirmDialog } = await import('@/assets/sripts/confirm_dialog');
  if (!(await confirmDialog(t('mastery.debugCard.deleteNodeConfirm', { name })))) return;
  debugDeleteNode(node.key);
  requestCanvasRender();
}

/**
 * 调试模式下按节点键名确认并删除专精节点
 *
 * @param key 节点唯一键名
 */
async function onDebugDeleteKey(key: string) {
  const node = localNodes.value[key];
  const name = node ? getSkillName(node.id, node.key) : key;
  const { confirmDialog } = await import('@/assets/sripts/confirm_dialog');
  if (!(await confirmDialog(t('mastery.debugCard.deleteNodeConfirm', { name })))) return;
  debugDeleteNode(key);
  requestCanvasRender();
}

function onDebugToggleRequisite(payload: { node: { key: string }; requisiteKey: string }) {
  debugToggleRequisite(payload.node.key, payload.requisiteKey);
  requestCanvasRender();
}

function onDebugRenameKey(payload: { oldKey: string; newKey: string }) {
  debugRenameNode(payload.oldKey, payload.newKey);
  requestCanvasRender();
}

function onAddRequisite(payload: { nodeKey: string; requisiteKey: string }) {
  debugToggleRequisite(payload.nodeKey, payload.requisiteKey);
  requestCanvasRender();
}

function onRemoveRequisite(payload: { nodeKey: string; requisiteKey: string }) {
  debugToggleRequisite(payload.nodeKey, payload.requisiteKey);
  requestCanvasRender();
}

function onApplyEffects(payload: { nodeKey: string; effects: any[] }) {
  debugUpdateNodeFields(payload.nodeKey, { effects: payload.effects });
  notify(t('mastery.debugCard.effectsApplied'), 'success');
  requestCanvasRender();
}

onMounted(() => {
  initFromUrlParams();
});
</script>

<template>
  <div class="mastery-container" id="mastery-simulation" ref="masteryViewRef">
    <StylizedLineBackground
        class="mastery-bg-layer"
        :offset-x="transform?.x ?? 0"
        :offset-y="transform?.y ?? 0">
      <MasteryView
          ref="canvasCompRef"
          :nodes="localNodes"
          :selected-node="selectedNode as any"
          :selected-node-ids="selectedNodeIds"
          :regular-points-spent="regularPointsSpent"
          :scale-extent="[svgScaleExtent[0], svgScaleExtent[1]]"
          :is-debug="isDebug"
          :initial-transform="initialTransform"
          :get-node-icon-url="getNodeIconUrl"
          :get-skill-name="getSkillName"
          :is-node-active="isNodeActive"
          :is-node-available="isNodeAvailable"
          :center-on-node-click="true"
          @select-node="selectNode"
          @toggle-activation="toggleNodeActivation"
          @update:transform="transform = $event"
          @debug-add-node="onDebugAddNode"
          @debug-insert-node="onDebugInsertNode"
          @debug-delete-node="onDebugDeleteNode"
          @debug-toggle-requisite="onDebugToggleRequisite"
      />
    </StylizedLineBackground>

    <!-- 顶部工具栏 -->
    <MasteryToolbar
        v-model:selected-season-id="selectedSeasonId"
        v-model:search-selected="searchSelected"
        :season-options="seasonOptions"
        :search-items="searchItems"
        :is-left-panel-open="isLeftPanelOpen"
        :view-ref="masteryViewRef"
        @toggle-panel="isLeftPanelOpen = !isLeftPanelOpen"
        @open-share="showShareDialog = true"
        @open-save="showSaveDialog = true"
        @open-settings="showSettingDialog = true"
    />

    <!-- 页面设置弹窗 S -->
    <SkillTreeSetting v-model="showSettingDialog" type="mastery" />
    <!-- 页面设置弹窗 E -->

    <!-- 左侧信息面板 -->
    <MasteryInfoPanel
        v-model="isLeftPanelOpen"
        :is-open="isLeftPanelOpen"
        :mobile="mobile"
        :selected-season-id="selectedSeasonId"
        :season-options="seasonOptions"
        @update:selected-season-id="selectedSeasonId = $event"
        v-model:panel-expanded="panelExpanded"
        v-model:effects-filter="effectsFilter"
        :regular-points-spent="regularPointsSpent"
        :max-points="maxPoints"
        :active-seasonal-perks="activeSeasonalPerks"
        :filtered-aggregated-effects="filteredAggregatedEffects"
        :total-effects-count="aggregatedEffects.length"
        :expanded-effect-ids="expandedEffectIds"
        :is-all-effects-expanded="isAllEffectsExpanded"
        :get-skill-name="getSkillName"
        :get-skill-desc="getSkillDesc"
        :get-category-color="getCategoryColor"
        @reset-points="resetPoints"
        @toggle-effect-expand="toggleEffectExpand"
        @toggle-all-effects-expand="toggleAllEffectsExpanded"
    />

    <!-- Debug 模式卡片 S -->
    <MasteryDebugNodeCard
        v-if="isDebug"
        :node="debugSelectedNode"
        :nodes="localNodes"
        :mobile="mobile"
        :get-skill-name="getSkillName"
        @close="selectNode(null)"
        @changed="requestCanvasRender"
        @rename-key="onDebugRenameKey"
        @delete-node="onDebugDeleteKey"
        @add-requisite="onAddRequisite"
        @remove-requisite="onRemoveRequisite"
        @apply-effects="onApplyEffects"
    />
    <!-- Debug 模式卡片 E -->

    <!-- 节点详情浮窗 S -->
    <MasteryNodeCard
        v-else
        :node="selectedNode as any"
        :mobile="mobile"
        :regular-points-spent="regularPointsSpent"
        :is-node-active="isNodeActive"
        :is-node-available="isNodeAvailable"
        :get-node-state="getNodeState"
        :get-node-state-color="getNodeStateColor"
        :get-node-state-text="getNodeStateText"
        :get-category-color="getCategoryColor"
        :get-skill-name="getSkillName"
        :get-skill-desc="getSkillDesc"
        :get-node-requirement-items="getNodeRequirementItems"
        @close="selectNode(null)"
        @toggle-activation="toggleNodeActivation"
        @locate-node="onLocateNode"
    />
    <!-- 节点详情浮窗 E -->

    <!-- 底部控制栏 S -->
    <MasteryFooter
        :zoom="transform?.k ?? 1"
        :scale-extent="scaleExtent"
        :transform-x="transform?.x ?? 0"
        :transform-y="transform?.y ?? 0"
        :is-debug="isDebug"
        @zoom-in="canvasCompRef?.zoomStep(0.2)"
        @zoom-out="canvasCompRef?.zoomStep(-0.2)"
        @set-scale="canvasCompRef?.setScale($event)"
        @reset-view="canvasCompRef?.resetView()"
    />
    <!-- 底部控制栏 E -->

    <!-- Debug 面板 S -->
    <MasteryDebugPanel
        v-if="isDebug"
        :is-debug="isDebug"
        :selected-node="selectedNode as any"
        @export-json="exportDebugJson"
    />
    <!-- Debug 面板 E -->

    <!-- 分享对话框 S -->
    <MasteryShareDialog
        v-model="showShareDialog"
        :season-id="selectedSeasonId"
        :share-url="shareUrl"
        :share-code="shareCode"
        :season-title="activeSeasonTitle"
        :points-spent="regularPointsSpent"
        :max-points="maxPoints"
        :selected-nodes-count="selectedNodeIds.size"
        @copy="copyShareUrl"
        @import-code="loadFromShareCode"
    />
    <!-- 分享对话框 E -->

    <!-- 保存方案对话框 S -->
    <MasterySaveDialog
        v-model="showSaveDialog"
        :saved-builds="savedBuilds"
        :season-title="activeSeasonTitle"
        :points-spent="regularPointsSpent"
        @save="saveBuild"
        @load="loadBuild"
        @delete="deleteBuild"
    />
    <!-- 保存方案对话框 E -->
  </div>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.mastery-container {
  .page-layout-root();
  background-color: transparent;
}

.mastery-bg-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
</style>
