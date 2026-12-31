<script setup lang="ts">
import {useI18n} from 'vue-i18n';

const {t} = useI18n();

defineProps<{
  isDebug?: boolean;
  selectedKey?: string | null;
  skills: Record<string, any>;
  position?: { x: number; y: number } | null;
}>();

const emit = defineEmits<{
  (e: 'export-json'): void;
}>();
</script>

<template>
  <v-card
      v-if="isDebug"
      border
      elevation="20"
      width="300"
      class="empire-debug-panel bg-surface-darken-2">
    <div class="empire-debug-panel-header d-flex align-center justify-space-between pa-2 bg-error text-white font-weight-bold text-caption">
      <span><v-icon size="14" start>mdi-bug</v-icon>{{ t('empireSkillSimulation.debugEdit') }}</span>
      <v-btn icon="mdi-content-copy" size="x-small" variant="text"
             :title="t('empireSkillSimulation.exportAllNodes')"
             @click="emit('export-json')"></v-btn>
    </div>
    <div class="pa-3 text-caption">
      <div v-if="selectedKey" class="mb-2">
        <div class="text-truncate">
          <strong>{{ t(`snb.empireSkills.${skills[selectedKey]?.id || selectedKey}.name`) }}</strong>
        </div>
        <div class="text-truncate opacity-60">{{ selectedKey }}</div>
        <div class="opacity-70">
          {{ t('empireSkillSimulation.nodePosition') }}
          X: {{ Math.round(position?.x ?? 0) }}，Y: {{ Math.round(position?.y ?? 0) }}
        </div>
      </div>
      <p class="mb-0 opacity-60">{{ t('empireSkillSimulation.dragHint') }}</p>
    </div>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.empire-debug-panel {
  position: absolute;
  left: var(--page-inset);
  .page-layout-above-footer();
  z-index: 85;
  border-radius: 8px;
  pointer-events: auto;
}

.empire-debug-panel-header {
  border-top-left-radius: 8px;
  border-top-right-radius: 8px;
}
</style>
