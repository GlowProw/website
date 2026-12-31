<script setup lang="ts">
import {useI18n} from 'vue-i18n';

import RhombusWidget from '@/components/snbWidget/rhombusWidget.vue';

const {t} = useI18n();

const props = withDefaults(defineProps<{
  zoom: number;
  scaleExtent: number[];
  transformX: number;
  transformY: number;
  isDebug?: boolean;
}>(), {
  isDebug: false
});

const emit = defineEmits<{
  (e: 'set-scale', scale: number): void;
}>();
</script>

<template>
  <v-card class="skill-tree-footer-toolbar d-flex align-center">
    <v-card class="skill-tree-footer-toolbar-zoom d-inline-flex py-1 px-2 align-center">
      <v-icon class="mr-1 opacity-60" size="14">mdi-resize</v-icon>
      <span class="text-caption opacity-60 mr-2">{{ Math.abs(zoom).toFixed(1) }}</span>

      <div v-for="(z, zIndex) in scaleExtent" :key="zIndex" class="d-inline-flex">
        <RhombusWidget
            :size="6"
            :border-activate="z.toFixed(1) === Math.abs(zoom).toFixed(1)"
            :slot="z.toFixed(1) === Math.abs(zoom).toFixed(1)"
            :slot-activate="z.toFixed(1) === Math.abs(zoom).toFixed(1)"
            @click="emit('set-scale', z)"
            class="pa-1 cursor-pointer"
        ></RhombusWidget>
      </div>
    </v-card>

    <v-spacer></v-spacer>

    <v-chip v-if="isDebug" color="error" size="small" variant="flat" class="font-weight-bold">
      <v-icon start size="14">mdi-bug</v-icon>
      {{ t('empireSkillSimulation.debugMode') }}
    </v-chip>

    <span class="skill-tree-footer-toolbar-coords ml-3 text-caption opacity-60 font-monospace">
      X: {{ Math.round(transformX) }} Y: {{ Math.round(transformY) }}
    </span>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.skill-tree-footer-toolbar {
  .page-layout-footer();

  &-zoom {
    background-color: transparent;
    box-shadow: none;
  }

  &-coords {
    flex: 0 0 auto;
    white-space: nowrap;
  }
}
</style>
