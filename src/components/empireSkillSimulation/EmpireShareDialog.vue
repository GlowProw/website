<script setup lang="ts">
import {ref} from 'vue';
import {useI18n} from 'vue-i18n';

const {t} = useI18n();

const props = defineProps<{
  modelValue: boolean;
  shareUrl: string;
  shareCode: string;
  pointsSpent: number;
  activatedNodesCount: number;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void;
  (e: 'copy'): void;
  (e: 'import-code', code: string): void;
}>();

const importInput = ref('');

/**
 * 处理导入分享数据
 */
const onImport = () => {
  if (!importInput.value.trim()) return;
  emit('import-code', importInput.value.trim());
  importInput.value = '';
  emit('update:modelValue', false);
};

defineOptions({name: 'EmpireShareDialog'});
</script>

<template>
  <v-dialog
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      max-width="560">
    <v-card border class="bg-grey-darken-4 pa-2">
      <v-card-title class="py-10 border rounded-lg text-center bg-black mb-4">
        <v-icon size="80" class="mb-2">mdi-share-variant</v-icon>
        <p class="text-h6 font-weight-bold">{{ t('empireSkillSimulation.shareDialog.title') }}</p>
      </v-card-title>

      <v-card-text>
        <!-- 当前方案概要 -->
        <v-card border class="pa-3 mb-4 bg-surface-darken-2">
          <div class="d-flex align-center justify-space-between mb-2">
            <span class="text-caption opacity-60">{{ t('empireSkillSimulation.shareDialog.pointsSpent') }}</span>
            <span class="font-weight-bold text-amber text-body-2">{{ pointsSpent }}</span>
          </div>
          <div class="d-flex align-center justify-space-between">
            <span class="text-caption opacity-60">{{ t('empireSkillSimulation.shareDialog.activatedNodes') }}</span>
            <span class="font-weight-bold text-body-2">{{ activatedNodesCount }}</span>
          </div>
        </v-card>

        <!-- 分享链接 -->
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ t('empireSkillSimulation.shareDialog.shareLinkTitle') }}</div>
        <div class="text-caption opacity-60 mb-2">
          {{ t('empireSkillSimulation.shareDialog.shareLinkDesc') }}
        </div>

        <v-text-field
            :model-value="shareUrl"
            readonly
            density="compact"
            variant="outlined"
            prepend-inner-icon="mdi-link"
            append-inner-icon="mdi-content-copy"
            @click:append-inner="emit('copy')"
            class="mb-3 font-monospace text-caption"
        ></v-text-field>

        <div class="d-flex ga-3 mb-6">
          <v-btn
              class="flex-grow-1 font-weight-bold"
              color="amber"
              prepend-icon="mdi-content-copy"
              @click="emit('copy')">
            {{ t('empireSkillSimulation.shareDialog.copyLink') }}
          </v-btn>
          <v-btn
              variant="outlined"
              color="amber"
              prepend-icon="mdi-image-outline"
              class="font-weight-bold"
              :to="{ name: 'EmpireSkillSimulationShare', query: { share: shareCode } }">
            {{ t('empireSkillSimulation.shareDialog.createPoster') }}
          </v-btn>
        </div>

        <v-divider class="mb-4"></v-divider>

        <!-- 导入方案 -->
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ t('empireSkillSimulation.shareDialog.importTitle') }}</div>
        <div class="text-caption opacity-60 mb-2">
          {{ t('empireSkillSimulation.shareDialog.importDesc') }}
        </div>
        <div class="d-flex align-center gap-3">
          <v-text-field
              v-model="importInput"
              maxlength="2048"
              :placeholder="t('empireSkillSimulation.shareDialog.importPlaceholder')"
              density="compact"
              variant="outlined"
              hide-details
              hide-spin-buttons
              clearable
              prepend-inner-icon="mdi-link"
              class="flex-grow-1 font-monospace text-caption">
            <template v-slot:append-inner>
              <v-btn
                  variant="tonal"
                  density="compact"
                  :disabled="!importInput.trim()"
                  @click="onImport">
                {{ t('empireSkillSimulation.shareDialog.importAction') }}
              </v-btn>
            </template>
          </v-text-field>
        </div>
      </v-card-text>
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
</style>
