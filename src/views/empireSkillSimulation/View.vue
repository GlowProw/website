<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';

import {useNoticeStore} from '~/stores/noticeStore';

import {copyTextToClipboard} from '@/assets/sripts';
import {useEmpireController} from '@/assets/sripts/use_empire_controller';

import EmpireCanvas from '@/components/empireSkillSimulation/EmpireCanvas.vue';
import EmpireDebugNodeCard from '@/components/empireSkillSimulation/EmpireDebugNodeCard.vue';
import EmpireDebugPanel from '@/components/empireSkillSimulation/EmpireDebugPanel.vue';
import EmpireFooter from '@/components/empireSkillSimulation/EmpireFooter.vue';
import EmpireNodeCard from '@/components/empireSkillSimulation/EmpireNodeCard.vue';
import EmpireSaveDialog from '@/components/empireSkillSimulation/EmpireSaveDialog.vue';
import EmpireSearchBar from '@/components/empireSkillSimulation/EmpireSearchBar.vue';
import EmpireShareDialog from '@/components/empireSkillSimulation/EmpireShareDialog.vue';
import SkillTreeSetting from '@/components/setting/SkillTreeSetting.vue';

const props = defineProps<{
  skills: Record<string, any>;
}>();

const empireSkillSimulationViewRef = ref<HTMLDivElement | null>(null);
const canvasCompRef = ref<InstanceType<typeof EmpireCanvas> | null>(null);
const notice = useNoticeStore();
const {
  route,
  router,
  t,
  mobile,
  isDebug,
  svgScaleExtent,
  scaleExtent,
  svgTransform,
  initialTransform,
  restoreRememberedState,
  model,
  selectShowKey,
  searchQuery,
  searchItems,
  foundNodes,
  skillPointsInput,
  totalPoints,
  activatedNodesCount,
  showShareDialog,
  showSaveDialog,
  savedBuilds,
  getIsSkillPointPossible,
  onSetSkillPoint,
  generateShareCode,
  getShareUrl,
  copyShareUrl,
  loadFromShareCode,
  initFromUrlParams,
  saveBuild,
  deleteBuild,
  loadBuild,
} = useEmpireController({skills: props.skills});

const shareUrl = computed(() => getShareUrl());
const shareCode = computed(() => generateShareCode());

// 页面设置弹窗开关
const showSettingDialog = ref(false);

// 拖拽过程中节点的实时坐标，供调试面板展示
const draggedNodePosition = ref<{ key: string; x: number; y: number } | null>(null);

// 调试面板展示的坐标：拖拽时取实时值，否则回读画布上的节点坐标
const debugNodePosition = computed<{ x: number; y: number } | null>(() => {
  const selected = selectShowKey.value;
  if (!selected) return null;
  const dragged = draggedNodePosition.value;
  if (dragged && dragged.key === selected) return {x: dragged.x, y: dragged.y};
  const node = canvasCompRef.value?.getNodeCoords(selected);
  return node ? {x: node.y, y: node.x} : null;
});

watch(selectShowKey, () => {
  draggedNodePosition.value = null;
});

/**
 * 记录画布拖拽中的节点坐标
 *
 * @param {{ key: string; x: number; y: number }} payload 节点 key 与拖拽后的世界坐标
 *
 * @param {{ key: string; x: number; y: number }} payload 事件数据
 */
const onNodePositionChanged = (payload: { key: string; x: number; y: number }) => {
  draggedNodePosition.value = payload;
};

/**
 * 把调试卡片里输入的坐标写回画布节点
 *
 * @param {{ key: string; x: number; y: number }} payload 节点 key 与目标坐标
 *
 * @param {{ key: string; x: number; y: number }} payload 事件数据
 */
const onSetPosition = (payload: { key: string; x: number; y: number }) => {
  canvasCompRef.value?.setNodePosition(payload.key, payload.x, payload.y);
  draggedNodePosition.value = payload;
};

/**
 * 展示画布抛出的调试提示
 *
 * @param {{ type: 'warning'; message: string }} payload 提示级别与文案
 *
 * @param {{ type: 'warning'; message: string }} payload 事件数据
 */
const onDebugNotice = (payload: { type: 'warning'; message: string }) => {
  notice.warning(payload.message, {mode: 'minimal'});
};

/**
 * 取消选中节点，关闭卡片并清理地址栏里的节点参数
 */
const clearSelectedNode = () => {
  model.value = false;
  selectShowKey.value = null;
  draggedNodePosition.value = null;

  if (route.query.key) {
    const query = {...route.query};
    delete query.key;
    router.replace({name: route.name as string, query});
  }
};

/**
 * 关闭卡片或点击空白处取消选中时，把节点高亮与地址栏参数一起还原
 *
 * @param {boolean} visible 卡片是否保持打开
 */
const onNodeCardVisibleChange = (visible: boolean) => {
  model.value = visible;
  if (!visible) {
    clearSelectedNode();
  }
};

/**
 * 处理画布节点选中
 *
 * @param {string | null} key 节点标识
 */
const onCanvasSelectNode = (key: string | null) => {
  if (!key) {
    clearSelectedNode();
    return;
  }
  selectShowKey.value = key;
  model.value = true;
  router.push({
    name: route.name as string,
    query: {...route.query, key}
  });
};

/**
 * 处理节点位置移动
 *
 * @param {string} key 节点标识
 */
const onMoveNode = (key: string) => {
  if (!key || key === 'root') return;
  selectShowKey.value = key;
  model.value = true;
  canvasCompRef.value?.locateNodeByKey(key);
};

/**
 * 搜索并定位技能节点
 */
const searchAndLocate = () => {
  if (!searchQuery.value) return;
  const query = searchQuery.value.toLowerCase();
  const descendants = canvasCompRef.value?.getAllDescendants() || [];
  foundNodes.value = [];

  for (const node of descendants) {
    const skillData = node.data.data;
    const skillName = t(`snb.empireSkills.${skillData.id}.name`);
    const categoryName = skillData.type ? t(`snb.factions.${skillData.type}.name`).toLowerCase() : '';

    if (
        (node.id || '').toLowerCase().includes(query) ||
        skillName.includes(query) ||
        (skillData.type && categoryName.includes(query))
    ) {
      foundNodes.value.push({
        title: skillName,
        value: node.id || '',
        node: node
      });
    }
  }

  if (foundNodes.value.length === 1) {
    const target = foundNodes.value[0];
    onMoveNode(target.value);
  }
};

/**
 * 处理搜索输入变化
 *
 * @param {any} value 字段值
 */
const onSearchInput = (value: any) => {
  if (typeof value === 'object' && value && value.node) {
    onMoveNode(value.value);
  } else {
    searchAndLocate();
    searchItems.value = foundNodes.value.map(item => ({
      title: item.title,
      value: item.value,
      node: item.node,
    }));
  }
};

/**
 * 处理阵营筛选变更
 *
 * @param {string} faction 阵营标识
 */
const onSelectFaction = (faction: string) => {
  const descendants = canvasCompRef.value?.getAllDescendants() || [];
  const factionNode = descendants.find(d => d.data.data.type === faction);
  if (factionNode) {
    onMoveNode(factionNode.id);
  }
};

/**
 * 导出调试模式下的帝国技能节点坐标与前置关系到剪贴板
 */
const onExportDebugConfig = async () => {
  const exported = canvasCompRef.value?.exportDebugConfig();
  if (!exported) return;
  const ok = await copyTextToClipboard(JSON.stringify(exported, null, 2));
  if (ok) {
    notice.success(t('basic.tips.copySuccess'), {mode: 'minimal'});
  } else {
    console.warn('exportDebugConfig', exported);
    notice.warning(t('basic.tips.copyFailed'), {mode: 'minimal'});
  }
};

onMounted(() => {
  initFromUrlParams();
  restoreRememberedState();

  const {key} = route.query;
  if (key && typeof key === 'string' && props.skills[key]) {
    setTimeout(() => {
      onMoveNode(key);
    }, 250);
  }
});
</script>

<template>
  <div class="skill-tree-container" id="empire-skill-simulation" ref="empireSkillSimulationViewRef">
    <!-- 画布 S -->
    <EmpireCanvas
        ref="canvasCompRef"
        :skills="skills"
        :selected-key="selectShowKey"
        :skill-points-input="skillPointsInput"
        :scale-extent="[svgScaleExtent[0], svgScaleExtent[1]]"
        :is-debug="isDebug"
        :get-is-skill-point-possible="getIsSkillPointPossible"
        :initial-transform="initialTransform"
        @select-node="onCanvasSelectNode"
        @update:node-position="onNodePositionChanged"
        @debug-notice="onDebugNotice"
        @update:transform="svgTransform = $event">
    </EmpireCanvas>
    <!-- 画布 E -->

    <!-- 顶部搜索栏组件 S -->
    <EmpireSearchBar
        v-model="searchQuery"
        :items="searchItems"
        :mobile="mobile"
        :view-ref="empireSkillSimulationViewRef"
        @search-input="onSearchInput"
        @search-enter="searchAndLocate"
        @open-share="showShareDialog = true"
        @open-save="showSaveDialog = true"
        @open-settings="showSettingDialog = true"/>
    <!-- 顶部搜索栏组件 E -->

    <!-- 页面设置弹窗 S -->
    <SkillTreeSetting v-model="showSettingDialog" type="empire" />
    <!-- 页面设置弹窗 E -->

    <!-- 卡片 S -->
    <EmpireDebugNodeCard
        v-if="isDebug"
        :selected-key="selectShowKey"
        :skills="skills"
        :mobile="mobile"
        :position="debugNodePosition"
        @close="clearSelectedNode"
        @changed="canvasCompRef?.drawTree()"
        @set-position="onSetPosition"/>
    <EmpireNodeCard
        v-else
        :model-value="model"
        :selected-key="selectShowKey"
        :skills="skills"
        :skill-points-input="skillPointsInput"
        :mobile="mobile"
        :get-is-skill-point-possible="getIsSkillPointPossible"
        @update:model-value="onNodeCardVisibleChange"
        @move-node="onMoveNode"
        @set-skill-point="onSetSkillPoint"/>
    <!-- 卡片 E -->

    <!-- Debug 面板 S -->
    <EmpireDebugPanel
        :is-debug="isDebug"
        :selected-key="selectShowKey"
        :skills="skills"
        :position="debugNodePosition"
        @export-json="onExportDebugConfig"/>
    <!-- Debug 面板 E -->

    <!-- 底部状态工具栏组件 S -->
    <EmpireFooter
        :zoom="svgTransform.k"
        :scale-extent="scaleExtent"
        :transform-x="svgTransform.x"
        :transform-y="svgTransform.y"
        :is-debug="isDebug"
        @set-scale="canvasCompRef?.setSvgScale($event)"/>
    <!-- 底部状态工具栏组件 E -->

    <!-- 分享对话框 S -->
    <EmpireShareDialog
        v-model="showShareDialog"
        :share-url="shareUrl"
        :share-code="shareCode"
        :points-spent="totalPoints"
        :activated-nodes-count="activatedNodesCount"
        @copy="copyShareUrl"
        @import-code="loadFromShareCode"/>
    <!-- 分享对话框 E -->

    <!-- 保存方案对话框 S -->
    <EmpireSaveDialog
        v-model="showSaveDialog"
        :saved-builds="savedBuilds"
        :points-spent="totalPoints"
        :activated-nodes-count="activatedNodesCount"
        @save="saveBuild"
        @load="loadBuild"
        @delete="deleteBuild"/>
    <!-- 保存方案对话框 E -->
  </div>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.skill-tree-container {
  .page-layout-root();
  background-color: transparent;
}
</style>
