<script setup lang="ts">
import {ref, onMounted, nextTick} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {apis, getAppHost} from "@/assets/sripts/index";
import {createAssemblyPosterDefaults, normalizePosterQueryConfig} from "@/assets/sripts/poster_config";

import AssemblyPoster from "@/components/AssemblyPoster.vue";

const route = useRoute();
const {locale} = useI18n();

const assemblyDetailData = ref<any>({});
const assemblyLoading = ref(true);
const assemblyLoadedOk = ref(false);

const generateImageValue = ref({
  ...createAssemblyPosterDefaults(),
  language: locale.value,
});

const captureRef = ref(null);

const path = ref("");
const webPath = ref(getAppHost());

onMounted(() => {
  generateImageValue.value = normalizePosterQueryConfig(route.query as Record<string, any>, generateImageValue.value);

  const detailPath = `/assembly/browse/${route.params.uid}/detail`;
  path.value = webPath.value + detailPath;

  getAssemblyDetail();
});

const getAssemblyDetail = async () => {
  try {
    const {uid} = route.params;
    const {password} = route.query;

    assemblyLoading.value = true;

    const result = await apis.assemblyApi().getAssemblyItem(<string>uid, {password: <string>password});
    const d = result.data;

    assemblyDetailData.value = d.data;
    generateImageValue.value.filename = assemblyDetailData.value.name as string;

    await loadAssemblyData();
    assemblyLoadedOk.value = Boolean(d?.data?.uuid || d?.data?.name);
  } catch (e) {
    console.error(e);
    assemblyLoadedOk.value = false;
  } finally {
    await nextTick();
    assemblyLoading.value = false;
  }
};

const loadAssemblyData = async () => {
  await nextTick(() => {
    if (captureRef.value) {
      // @ts-ignore
      captureRef.value.loadAssemblyData();
    }
  });
};
</script>

<template>
  <div class="assembly-widget" :data-loaded="!assemblyLoading && assemblyLoadedOk">
    <AssemblyPoster
      ref="captureRef"
      :assembly-detail-data="assemblyDetailData"
      :generate-image-value="generateImageValue"
      :path="path"
      :web-path="webPath"
      :assembly-loading="assemblyLoading"
    />
  </div>
</template>

<style scoped lang="less">
.assembly-widget {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
}
</style>
