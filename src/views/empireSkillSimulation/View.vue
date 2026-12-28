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
        @search-input="handleSearchInput"
        @search-enter="searchAndLocate"/>
    <!-- 顶部搜索栏组件 E -->

    <!-- 卡片 S -->
    <EmpireDebugNodeCard
        v-if="isDebug"
        :selected-key="selectShowKey"
        :skills="skills"
        :mobile="mobile"
        :position="debugNodePosition"
        @close="onCloseDebugNodeCard"
        @changed="canvasCompRef?.drawTree()"
        @set-position="onSetPosition"/>
    <EmpireNodeCard
        v-else
        v-model="model"
        :selected-key="selectShowKey"
        :skills="skills"
        :skill-points-input="skillPointsInput"
        :mobile="mobile"
        :get-is-skill-point-possible="getIsSkillPointPossible"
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
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {copyTextToClipboard} from '@/assets/sripts';
import {useNoticeStore} from '~/stores/noticeStore';
import {useEmpireController} from '@/assets/sripts/use_empire_controller';

import EmpireCanvas from '@/components/empireSkillSimulation/EmpireCanvas.vue';
import EmpireSearchBar from '@/components/empireSkillSimulation/EmpireSearchBar.vue';
import EmpireNodeCard from '@/components/empireSkillSimulation/EmpireNodeCard.vue';
import EmpireDebugNodeCard from '@/components/empireSkillSimulation/EmpireDebugNodeCard.vue';
import EmpireFooter from '@/components/empireSkillSimulation/EmpireFooter.vue';
import EmpireDebugPanel from '@/components/empireSkillSimulation/EmpireDebugPanel.vue';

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
  model,
  selectShowKey,
  searchQuery,
  searchItems,
  foundNodes,
  skillPointsInput,
  getIsSkillPointPossible,
  onSetSkillPoint,
} = useEmpireController({skills: props.skills});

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
 * @param payload 节点 key 与拖拽后的世界坐标
 */
function onNodePositionChanged(payload: { key: string; x: number; y: number }) {
  draggedNodePosition.value = payload;
}

/**
 * 把调试卡片里输入的坐标写回画布节点
 *
 * @param payload 节点 key 与目标坐标
 */
function onSetPosition(payload: { key: string; x: number; y: number }) {
  canvasCompRef.value?.setNodePosition(payload.key, payload.x, payload.y);
  draggedNodePosition.value = payload;
}

/**
 * 展示画布抛出的调试提示
 *
 * @param payload 提示级别与文案
 */
function onDebugNotice(payload: { type: 'warning'; message: string }) {
  notice.warning(payload.message, {mode: 'minimal'});
}

/**
 * 关闭调试编辑卡片并清空当前选中节点
 */
function onCloseDebugNodeCard() {
  model.value = false;
  selectShowKey.value = null;
  draggedNodePosition.value = null;

  if (route.query.key) {
    const query = {...route.query};
    delete query.key;
    router.replace({name: route.name as string, query});
  }
}

function onCanvasSelectNode(key: string | null) {
  selectShowKey.value = key;
  model.value = !!key;
  if (key) {
    router.push({
      name: route.name as string,
      query: {...route.query, key}
    });
  }
}

function onMoveNode(key: string) {
  if (!key || key === 'root') return;
  selectShowKey.value = key;
  model.value = true;
  canvasCompRef.value?.locateNodeByKey(key);
}

function searchAndLocate() {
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
}

function handleSearchInput(value: any) {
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
}

function onSelectFaction(faction: string) {
  const descendants = canvasCompRef.value?.getAllDescendants() || [];
  const factionNode = descendants.find(d => d.data.data.type === faction);
  if (factionNode) {
    onMoveNode(factionNode.id);
  }
}

/**
 * 导出调试模式下的帝国技能节点坐标与前置关系到剪贴板
 */
async function onExportDebugConfig() {
  const exported = canvasCompRef.value?.exportDebugConfig();
  if (!exported) return;
  const ok = await copyTextToClipboard(JSON.stringify(exported, null, 2));
  if (ok) {
    notice.success(t('basic.tips.copySuccess'), {mode: 'minimal'});
  } else {
    console.warn('exportDebugConfig', exported);
    notice.warning(t('basic.tips.copyFailed'), {mode: 'minimal'});
  }
}

onMounted(() => {
  const {key} = route.query;
  if (key && typeof key === 'string' && props.skills[key]) {
    setTimeout(() => {
      onMoveNode(key);
    }, 250);
  }
});
</script>

<style scoped lang="less">
.skill-tree-container {
  width: 100%;
  height: calc(80vh + 128px);
  overflow: hidden;
  position: relative;
  background-color: transparent;
  user-select: none;
}
</style>
