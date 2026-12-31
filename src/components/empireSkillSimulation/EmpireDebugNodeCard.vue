<script setup lang="ts">
import {Seasons} from 'glow-prow-data/src/entity/Seasons';
import {computed, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';

const {t} = useI18n();

const props = defineProps<{
  selectedKey: string | null;
  skills: Record<string, any>;
  mobile: boolean;
  position?: { x: number; y: number } | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'changed'): void;
  (e: 'set-position', payload: { key: string; x: number; y: number }): void;
}>();

// 属性 JSON 与消耗 JSON 需要显式提交，避免半成品写回数据
const attrText = ref('{}');
const costText = ref('{}');
const attrError = ref('');
const costError = ref('');
const addReqValue = ref<string | null>(null);

const node = computed<any>(() => {
  const key = props.selectedKey;
  return key ? props.skills[key] : null;
});

const requisiteKeys = computed<string[]>(() => {
  const requisite = node.value?.requisite;
  return Array.isArray(requisite) ? requisite : [];
});

const typeItems = computed(() => {
  const types = new Set<string>();
  for (const skill of Object.values(props.skills)) {
    if ((skill as any)?.type) types.add((skill as any).type);
  }
  return [...types].sort().map(type => ({value: type, title: t(`codex.types.${type}`)}));
});

const seasonItems = computed(() => Object.keys(Seasons).map(key => ({value: key, title: key})));

const availableParentItems = computed(() => {
  const used = new Set(requisiteKeys.value);
  return Object.entries(props.skills)
      .filter(([key]) => key !== props.selectedKey && !used.has(key))
      .map(([key, skill]) => ({
        value: key,
        title: `${key} · ${t(`snb.empireSkills.${(skill as any).id}.name`)}`
      }));
});

watch(() => props.selectedKey, () => {
  attrText.value = JSON.stringify(node.value?.attr ?? {}, null, 2);
  costText.value = JSON.stringify(node.value?.requiredCost ?? {}, null, 2);
  attrError.value = '';
  costError.value = '';
  addReqValue.value = null;
}, {immediate: true});

/**
 * 把字段直接写回技能数据并通知画布重绘
 *
 * @param {string} field 字段名
 * @param {any} value 新的字段值
 */
const setField = (field: string, value: any) => {
  if (!node.value) return;
  node.value[field] = value;
  emit('changed');
};

/**
 * 把日期输入框的值转成日期对象写回数据
 *
 * @param {'dateAdded' | 'lastUpdated'} field 日期字段名
 * @param {string} value 日期字符串
 */
const setDateField = (field: 'dateAdded' | 'lastUpdated', value: string) => {
  if (!node.value || !value) return;
  node.value[field] = new Date(`${value}T00:00:00`);
  emit('changed');
};

/**
 * 把日期值格式化成日期输入框需要的 YYYY-MM-DD
 *
 * @param {any} value 日期对象或日期字符串
 *
 * @returns {string} 返回结果
 */
const toDateInput = (value: any): string => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

/**
 * 修改节点在画布上的坐标
 *
 * @param {'x' | 'y'} axis 坐标轴
 * @param {string | number} value 新的坐标值
 */
const onPositionInput = (axis: 'x' | 'y', value: string | number) => {
  const key = props.selectedKey;
  const num = Number(value);
  if (!key || Number.isNaN(num)) return;
  const current = props.position || {x: 0, y: 0};
  emit('set-position', axis === 'x'
      ? {key, x: num, y: current.y}
      : {key, x: current.x, y: num});
};

/**
 * 把选中的节点加入当前节点的前置列表
 *
 * @param {string | null} requisiteKey 前置节点 key
 */
const onAddRequisite = (requisiteKey: string | null) => {
  if (!node.value || !requisiteKey) return;
  node.value.requisite = [...requisiteKeys.value, requisiteKey];
  addReqValue.value = null;
  emit('changed');
};

/**
 * 从当前节点的前置列表里移除指定节点
 *
 * @param {string} requisiteKey 前置节点 key
 */
const onRemoveRequisite = (requisiteKey: string) => {
  if (!node.value) return;
  node.value.requisite = requisiteKeys.value.filter(key => key !== requisiteKey);
  emit('changed');
};

/**
 * 解析并写回 attr / requiredCost 的 JSON 文本
 *
 * @param {'attr' | 'requiredCost'} field 目标字段名
 * @param {string} text 输入框中的 JSON 文本
 */
const onApplyJson = (field: 'attr' | 'requiredCost', text: string) => {
  if (!node.value) return;
  try {
    node.value[field] = JSON.parse(text);
    if (field === 'attr') attrError.value = '';
    else costError.value = '';
    emit('changed');
  } catch (e: any) {
    const message = e?.message || t('empireSkillSimulation.debugCard.jsonInvalid');
    if (field === 'attr') attrError.value = message;
    else costError.value = message;
  }
};

/**
 * 切换节点所属赛季
 *
 * @param {string} seasonKey 赛季 key
 */
const onSeasonUpdate = (seasonKey: string) => {
  if (!node.value || !seasonKey) return;
  node.value.bySeason = (Seasons as any)[seasonKey];
  emit('changed');
};
</script>

<template>
  <v-card
      v-if="node"
      border
      elevation="12"
      class="empire-debug-node-card"
      :class="{'empire-debug-node-card--mobile': mobile}">
    <template v-slot:title>
      <div class="d-flex align-center ga-2">
        <v-icon color="error" size="20">mdi-bug-check-outline</v-icon>
        <span class="text-error text-h6">{{ t('empireSkillSimulation.debugEdit') }}</span>
      </div>
    </template>

    <template v-slot:append>
      <v-btn variant="tonal" icon @click="emit('close')">
        <v-icon>mdi-close</v-icon>
      </v-btn>
    </template>

    <!-- 卡片内容 S -->
    <div class="empire-debug-node-card-body">
    <!-- 基础信息 S -->
    <div class="empire-debug-node-card-title px-10 mx-n6 py-2 text-amber-lighten-4">{{ t('empireSkillSimulation.debugCard.sectionBasic') }}</div>
    <div class="py-3 px-5 mb-3">
      <v-row density="compact">
        <v-col cols="12">
          <v-text-field
              :model-value="node.id"
              :label="t('empireSkillSimulation.debugCard.fieldId')"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="setField('id', $event)"></v-text-field>
        </v-col>
        <v-col cols="6">
          <v-select
              :model-value="node.type"
              :items="typeItems"
              item-title="title"
              item-value="value"
              :label="t('empireSkillSimulation.debugCard.fieldType')"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="setField('type', $event)"></v-select>
        </v-col>
        <v-col cols="6">
          <v-text-field
              :model-value="node.faction"
              :label="t('empireSkillSimulation.debugCard.fieldFaction')"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="setField('faction', String($event ?? ''))"></v-text-field>
        </v-col>
        <v-col cols="6">
          <v-text-field
              :model-value="node.stage"
              :label="t('empireSkillSimulation.debugCard.fieldStage')"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="setField('stage', Number($event))"></v-text-field>
        </v-col>
        <v-col cols="6">
          <v-select
              :model-value="node.bySeason?.id"
              :items="seasonItems"
              item-title="title"
              item-value="value"
              :label="t('empireSkillSimulation.debugCard.fieldSeason')"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="onSeasonUpdate"></v-select>
        </v-col>
        <v-col cols="6">
          <v-text-field
              :model-value="toDateInput(node.dateAdded)"
              label="dateAdded"
              type="date"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="setDateField('dateAdded', $event)"></v-text-field>
        </v-col>
        <v-col cols="6">
          <v-text-field
              :model-value="toDateInput(node.lastUpdated)"
              label="lastUpdated"
              type="date"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="setDateField('lastUpdated', $event)"></v-text-field>
        </v-col>
      </v-row>
    </div>
    <!-- 基础信息 E -->

    <!-- 坐标 S -->
    <div class="empire-debug-node-card-title px-10 mx-n6 py-2 text-amber-lighten-4">{{ t('empireSkillSimulation.debugCard.sectionPosition') }}</div>
    <div class="py-3 px-5 mb-3">
      <v-row density="compact">
        <v-col cols="6">
          <v-text-field
              :model-value="Math.round(position?.x ?? 0)"
              :label="t('empireSkillSimulation.debugCard.coordX')"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="onPositionInput('x', $event)"></v-text-field>
        </v-col>
        <v-col cols="6">
          <v-text-field
              :model-value="Math.round(position?.y ?? 0)"
              :label="t('empireSkillSimulation.debugCard.coordY')"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="onPositionInput('y', $event)"></v-text-field>
        </v-col>
      </v-row>
      <p class="text-caption opacity-60 mb-0 mt-2">{{ t('empireSkillSimulation.debugCard.positionHint') }}</p>
    </div>
    <!-- 坐标 E -->

    <!-- 前置关系 S -->
    <div class="empire-debug-node-card-title px-10 mx-n6 py-2 text-amber-lighten-4">{{ t('empireSkillSimulation.debugCard.sectionRequisites') }}</div>
    <div class="py-3 px-5 mb-3">
      <div v-if="requisiteKeys.length" class="d-flex flex-wrap ga-2 mb-3">
        <v-chip
            v-for="reqKey in requisiteKeys"
            :key="reqKey"
            size="small"
            color="amber"
            variant="tonal"
            closable
            @click:close="onRemoveRequisite(reqKey)">
          <v-icon start size="14">mdi-arrow-up-bold-outline</v-icon>
          {{ t(`snb.empireSkills.${skills[reqKey]?.id || reqKey}.name`) }}
          <span class="opacity-60 ml-1">({{ reqKey }})</span>
        </v-chip>
      </div>
      <div v-else class="text-caption opacity-60 mb-3">{{ t('empireSkillSimulation.noRequisites') }}</div>
      <v-select
          v-model="addReqValue"
          :items="availableParentItems"
          item-title="title"
          item-value="value"
          density="compact"
          variant="outlined"
          hide-details
          :placeholder="t('empireSkillSimulation.addRequisiteKey')"
          @update:model-value="onAddRequisite"></v-select>
    </div>
    <!-- 前置关系 E -->

    <!-- 额外属性 S -->
    <div class="empire-debug-node-card-title px-10 mx-n6 py-2 text-amber-lighten-4">{{ t('empireSkillSimulation.debugCard.sectionAttr') }}</div>
    <div class="py-3 px-5 mb-3">
      <v-textarea
          v-model="attrText"
          rows="4"
          density="compact"
          variant="outlined"
          hide-details
          class="empire-debug-node-card-json"
          @update:model-value="attrError = ''"></v-textarea>
      <div class="d-flex align-center ga-2 mt-2">
        <v-btn size="small" color="amber" variant="tonal" @click="onApplyJson('attr', attrText)">
          <v-icon start icon="mdi-code-json" size="16"></v-icon>
          {{ t('empireSkillSimulation.debugCard.apply') }}
        </v-btn>
        <span v-if="attrError" class="text-error text-caption">{{ attrError }}</span>
      </div>
    </div>
    <!-- 额外属性 E -->

    <!-- 升级消耗 S -->
    <div class="empire-debug-node-card-title px-10 mx-n6 py-2 text-amber-lighten-4">{{ t('empireSkillSimulation.debugCard.sectionCost') }}</div>
    <div class="py-3 px-5 mb-3">
      <v-textarea
          v-model="costText"
          rows="4"
          density="compact"
          variant="outlined"
          hide-details
          class="empire-debug-node-card-json"
          @update:model-value="costError = ''"></v-textarea>
      <div class="d-flex align-center ga-2 mt-2">
        <v-btn size="small" color="amber" variant="tonal" @click="onApplyJson('requiredCost', costText)">
          <v-icon start icon="mdi-code-json" size="16"></v-icon>
          {{ t('empireSkillSimulation.debugCard.apply') }}
        </v-btn>
        <span v-if="costError" class="text-error text-caption">{{ costError }}</span>
      </div>
    </div>
    <!-- 升级消耗 E -->
    </div>
    <!-- 卡片内容 E -->
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.empire-debug-node-card {
  .page-layout-card();
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: hsl(from rgb(var(--v-theme-background)) h s l / .8);
  backdrop-filter: blur(20px);

  &--mobile {
    .page-layout-card-mobile();
  }

  &-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
  }

  &-title {
    background-color: hsl(from #000 h s l / .3);
  }

  &-json :deep(textarea) {
    font-family: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace;
    font-size: 12px;
  }
}
</style>
