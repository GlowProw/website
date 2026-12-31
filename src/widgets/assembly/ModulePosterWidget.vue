<script setup lang="ts">
import {computed, nextTick, onMounted, ref} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {
  hasAssemblyInfoData,
  hasAssemblyWarehouseData,
  hasAssemblyWheelData
} from "@/assets/sripts/assembly_poster_modules";
import {apis, getAppHost} from "@/assets/sripts/index";
import {createAssemblyPosterDefaults, normalizePosterQueryConfig} from "@/assets/sripts/poster_config";

import AssemblyModulePoster from "@/components/AssemblyModulePoster.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = defineProps({
  module: {
    type: String as () => 'wheel' | 'warehouse' | 'info',
    default: 'wheel'
  }
});

const route = useRoute();
const {t, locale} = useI18n();

const assemblyDetailData = ref<any>({});
const loading = ref(true);

const generateImageValue = ref({
  ...createAssemblyPosterDefaults(),
  language: locale.value,
});

const captureRef = ref<any>(null);
const path = ref("");
const webPath = ref(getAppHost());

/**
 * 当前模块是否具备海报数据（模块开启且存在有效数据）
 */
const hasData = computed(() => {
  if (!assemblyDetailData.value?.isVisibility) return false;
  if (props.module === 'wheel') return hasAssemblyWheelData(assemblyDetailData.value);
  if (props.module === 'warehouse') return hasAssemblyWarehouseData(assemblyDetailData.value);
  return hasAssemblyInfoData(assemblyDetailData.value);
});

onMounted(() => {
  generateImageValue.value = normalizePosterQueryConfig(route.query as Record<string, any>, generateImageValue.value);

  const detailPath = `/assembly/browse/${route.params.uid}/detail`;
  path.value = webPath.value + detailPath;

  getAssemblyDetail();
});

const getAssemblyDetail = async () => {
  let isLoaded = false;
  try {
    const {uid} = route.params;
    const {password} = route.query;

    loading.value = true;

    const result = await apis.assemblyApi().getAssemblyItem(<string>uid, {password: <string>password});
    const d = result.data;

    assemblyDetailData.value = d.data;
    generateImageValue.value.filename = assemblyDetailData.value.name as string;

    await nextTick();
    if (captureRef.value?.loadModuleData) {
      await captureRef.value.loadModuleData();
    }
    isLoaded = true;
  } catch (e) {
    console.error(e);
  } finally {
    await nextTick();
    loading.value = false;
    if (isLoaded) {
      notifyWidgetReady({category: props.module, id: route.params.uid, hasData: hasData.value});
    }
  }
};
</script>

<template>
  <div :class="`${module}-poster-widget`" class="module-poster-widget" :data-loaded="!loading" :data-has-data="hasData">
    <AssemblyModulePoster
      v-if="hasData || loading"
      ref="captureRef"
      :module="module"
      :assembly-detail-data="assemblyDetailData"
      :generate-image-value="generateImageValue"
      :path="path"
      :web-path="webPath"
      :assembly-loading="loading"
    />
    <div v-else class="text-center pa-10 text-grey">
      {{ t('assembly.share.noData') }}
    </div>
  </div>
</template>

<style scoped lang="less">
.module-poster-widget {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
}
</style>
