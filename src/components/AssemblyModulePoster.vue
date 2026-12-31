<script setup lang="ts">
import {Ships} from "glow-prow-data";
import {computed, nextTick, onMounted, ref, watch} from "vue";

import {normalizeAssemblyPayload} from "@/assets/sripts/assembly_calc";
import {createAssemblyPosterDefaults} from "@/assets/sripts/poster_config";

import AssemblyDataInfoResultWidget from "@/components/AssemblyDataInfoResultWidget.vue";
import PosterLayout from "@/components/poster/PosterLayout.vue";
import WarehouseShowWidget from "@/components/WarehouseShowWidget.vue";
import WheelShowWidget from "@/components/WheelShowWidget.vue";

const props = defineProps({
  module: {
    type: String as () => 'wheel' | 'warehouse' | 'info',
    default: 'wheel'
  },
  assemblyDetailData: {
    type: Object,
    default: () => ({})
  },
  generateImageValue: {
    type: Object,
    default: () => ({
      ...createAssemblyPosterDefaults(),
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
  assemblyLoading: {
    type: Boolean,
    default: false
  },
  pageInfo: {
    type: Object as () => { current: number; total: number },
    default: () => ({ current: 1, total: 1 })
  }
});

const captureRef = ref<any>(null);
const moduleRef = ref<any>(null);

/**
 * 标准化后的配装主体数据
 */
const assemblyPayload = computed(() => {
  return normalizeAssemblyPayload(
      props.assemblyDetailData?.data
      || props.assemblyDetailData?.assembly?.data
      || props.assemblyDetailData
  );
});

/**
 * 船仓海报依赖的船只信息
 */
const shipDetailInfo = computed(() => {
  const shipSlot = assemblyPayload.value?.shipSlot;
  const shipId = typeof shipSlot === 'string' ? shipSlot : shipSlot?.id;
  return (shipId && (Ships as any)[shipId]) ? (Ships as any)[shipId] : null;
});

onMounted(async () => {
  await loadModuleData();
});

watch(() => props.assemblyDetailData, () => {
  loadModuleData();
});

/**
 * 装载模块数据（轮盘与船仓需要主动导入数据，信息模块直接由配装数据计算）
 */
const loadModuleData = async () => {
  await nextTick();
  const target = moduleRef.value;
  if (!target) return;

  const detail = props.assemblyDetailData || {};

  if (props.module === 'wheel') {
    target.setSetting?.({
      wheelUseVersion: detail.wheel?.attr?.wheelUseVersion
    })?.onLoad?.(detail.wheel?.data);
  } else if (props.module === 'warehouse') {
    target.setSetting?.({
      warehouseUseVersion: detail.warehouse?.attr?.warehouseUseVersion
    })?.onLoad?.(detail.warehouse?.data);
  }
};

defineExpose({
  loadModuleData,
  posterEl: computed(() => captureRef.value?.posterEl || captureRef.value?.$el || captureRef.value)
});
</script>

<template>
  <PosterLayout
      ref="captureRef"
      :config="generateImageValue"
      :title="assemblyDetailData.name || ''"
      :right-text="assemblyDetailData?.uuid || ''"
      :path="path"
      :web-path="webPath"
      :language="generateImageValue.language"
      :loading="assemblyLoading"
      :min-height="300"
      card-class="pt-5"
      footer-class="px-10"
      :user-avatar="assemblyDetailData.userAvatar"
      :username="assemblyDetailData.username"
      :page-info="pageInfo">
    <!-- 模块海报主体 S -->
    <v-card variant="text" class="pb-2">
      <WheelShowWidget
          v-if="module === 'wheel'"
          ref="moduleRef"
          :readonly="true"
          :preview-all="true"
          :is-show-empty="false"/>
      <WarehouseShowWidget
          v-else-if="module === 'warehouse'"
          ref="moduleRef"
          :readonly="true"
          :is-show-empty="false"
          :ship="shipDetailInfo"
          :cargo="shipDetailInfo?.cargo"/>
      <AssemblyDataInfoResultWidget
          v-else-if="module === 'info'"
          ref="moduleRef"
          :assembly-data="assemblyPayload"
          :readonly="true"/>
    </v-card>
    <!-- 模块海报主体 E -->
  </PosterLayout>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";
</style>
