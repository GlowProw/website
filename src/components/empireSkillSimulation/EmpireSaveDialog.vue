<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';

import {formatDateInUserTimezone, isImeComposing} from '@/assets/sripts';
import type {EmpireSavedBuild} from '@/assets/types/Empire';

const {t} = useI18n();

const props = defineProps<{
  modelValue: boolean;
  savedBuilds: EmpireSavedBuild[];
  pointsSpent: number;
  activatedNodesCount: number;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void;
  (e: 'save', name: string): void;
  (e: 'load', build: EmpireSavedBuild): void;
  (e: 'delete', id: string): void;
}>();

const buildName = ref('');
const confirmDeleteId = ref<string | null>(null);

watch(() => props.modelValue, (v) => {
  if (!v) buildName.value = '';
});

/**
 * 保存当前帝国技能加点方案，输入法组词阶段忽略回车触发
 *
 * @param {KeyboardEvent | Event} event 键盘或点击事件
 */
const onSave = (event?: KeyboardEvent | Event) => {
  if (isImeComposing(event)) return;
  if (!buildName.value.trim()) return;
  emit('save', buildName.value.trim());
  buildName.value = '';
};

/**
 * 加载指定已保存方案并关闭弹窗
 *
 * @param {EmpireSavedBuild} build 目标加点方案
 */
const onLoad = (build: EmpireSavedBuild) => {
  emit('load', build);
  emit('update:modelValue', false);
};

/**
 * 二次点击确认删除指定方案
 *
 * @param {string} id 方案唯一标识
 */
const onDelete = (id: string) => {
  if (confirmDeleteId.value === id) {
    emit('delete', id);
    confirmDeleteId.value = null;
  } else {
    confirmDeleteId.value = id;
    setTimeout(() => {
      if (confirmDeleteId.value === id) confirmDeleteId.value = null;
    }, 3000);
  }
};

/**
 * 将时间戳格式化为用户时区可读时间
 *
 * @param {number} ts 毫秒时间戳
 *
 * @returns {string} 返回结果
 */
const formatDate = (ts: number): string => {
  return formatDateInUserTimezone(ts, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const sortedBuilds = computed(() =>
    props.savedBuilds.toSorted((a, b) => b.updatedAt - a.updatedAt)
);

defineOptions({name: 'EmpireSaveDialog'});
</script>

<template>
  <v-dialog
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      max-width="580">
    <v-card border class="bg-grey-darken-4 pa-2">
      <v-card-title class="py-10 border rounded-lg text-center bg-black mb-4">
        <v-icon size="80" class="mb-2">mdi-bookmark-multiple</v-icon>
        <p class="text-h6 font-weight-bold">{{ t('empireSkillSimulation.saveDialog.title') }}</p>
      </v-card-title>

      <div class="pa-5">
        <!-- 保存当前方案 -->
        <div class="text-subtitle-2 text-medium-emphasis mb-2">
          {{ t('empireSkillSimulation.saveDialog.saveCurrentTitle') }}
        </div>
        <v-card class="pa-3 mb-5 bg-surface-darken-2" border>
          <div class="d-flex align-center ga-2 mb-2 text-caption text-medium-emphasis">
            <v-icon size="14">mdi-sword-cross</v-icon>
            {{ t('empireSkillSimulation.saveDialog.pointsSpent', {pts: pointsSpent}) }}
            &bull;
            {{ t('empireSkillSimulation.saveDialog.activatedNodes', {count: activatedNodesCount}) }}
          </div>
          <div class="d-flex align-center ga-2">
            <v-text-field
                v-model="buildName"
                :label="t('empireSkillSimulation.saveDialog.namePlaceholder')"
                variant="outlined"
                density="compact"
                hide-details
                maxlength="40"
                prepend-inner-icon="mdi-bookmark-outline"
                class="flex-grow-1"
                @keydown.enter="onSave"
            />
            <v-btn
                color="amber"
                variant="flat"
                :disabled="!buildName.trim()"
                prepend-icon="mdi-content-save"
                class="flex-shrink-0"
                @click="onSave">
              {{ t('empireSkillSimulation.saveDialog.saveBtn') }}
            </v-btn>
          </div>
        </v-card>

        <!-- 已保存方案 -->
        <div class="text-subtitle-2 text-medium-emphasis mb-2 d-flex align-center justify-space-between">
          <span>{{ t('empireSkillSimulation.saveDialog.savedTitle') }}</span>
          <v-chip size="x-small" variant="tonal" color="amber">{{ savedBuilds.length }}</v-chip>
        </div>

        <div v-if="sortedBuilds.length === 0"
             class="text-center text-medium-emphasis text-caption py-6">
          <v-icon size="32" class="mb-2 opacity-40">mdi-bookmark-off-outline</v-icon>
          <div>{{ t('empireSkillSimulation.saveDialog.empty') }}</div>
        </div>

        <v-list v-else class="pa-0 d-flex flex-column ga-2" style="max-height:320px;overflow-y:auto;">
          <v-card
              v-for="build in sortedBuilds"
              :key="build.id"
              border
              flat
              class="build-item pa-3">
            <div class="d-flex align-start justify-space-between">
              <div class="flex-grow-1 min-width-0">
                <div class="d-flex align-center ga-2 mb-1">
                  <v-icon size="14" color="amber">mdi-bookmark</v-icon>
                  <span class="text-body-2 font-weight-medium text-truncate">{{ build.name }}</span>
                </div>
                <div class="text-caption text-medium-emphasis d-flex flex-column ga-1">
                  <span>
                    <v-icon size="11" class="mr-1">mdi-sword-cross</v-icon>
                    {{ t('empireSkillSimulation.saveDialog.pointsSpent', {pts: build.points}) }}
                    &bull;
                    {{ t('empireSkillSimulation.saveDialog.activatedNodes', {count: build.nodes}) }}
                  </span>
                  <span>
                    <v-icon size="11" class="mr-1">mdi-clock-plus-outline</v-icon>
                    {{ t('empireSkillSimulation.saveDialog.createdAt') }}: {{ formatDate(build.createdAt) }}
                  </span>
                  <span v-if="build.updatedAt !== build.createdAt">
                    <v-icon size="11" class="mr-1">mdi-clock-edit-outline</v-icon>
                    {{ t('empireSkillSimulation.saveDialog.updatedAt') }}: {{ formatDate(build.updatedAt) }}
                  </span>
                </div>
              </div>

              <div class="d-flex align-center ga-1 ml-2 flex-shrink-0">
                <v-btn
                    size="small"
                    variant="tonal"
                    icon="mdi-play-circle-outline"
                    :title="t('empireSkillSimulation.saveDialog.loadBtn')"
                    @click="onLoad(build)"
                />
                <v-btn
                    size="small"
                    :variant="confirmDeleteId === build.id ? 'flat' : 'tonal'"
                    :color="confirmDeleteId === build.id ? 'error' : 'default'"
                    :icon="confirmDeleteId === build.id ? 'mdi-check' : 'mdi-trash-can-outline'"
                    :title="confirmDeleteId === build.id ? t('empireSkillSimulation.saveDialog.confirmDelete') : t('empireSkillSimulation.saveDialog.deleteBtn')"
                    @click="onDelete(build.id)"
                />
              </div>
            </div>
          </v-card>
        </v-list>
      </div>
      <v-card-actions class="px-4 pb-4">
        <v-spacer></v-spacer>
        <v-btn variant="tonal" color="amber" @click="emit('update:modelValue', false)">
          {{ t('common.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">
.build-item {
  background: rgb(var(--v-theme-surface-darken-2));
  transition: background 0.2s ease;

  &:hover {
    background: rgb(var(--v-theme-surface-darken-1));
  }
}
</style>
