<script setup lang="ts">
import {computed, nextTick, onMounted, ref} from "vue";
import {useRoute} from "vue-router";
import {useI18n} from "vue-i18n";
import {apis, getAppHost} from "@/assets/sripts/index";
import {notifyWidgetReady} from "@/widgets/widgetNotifier";
import AssemblyModulePoster from "@/components/AssemblyModulePoster.vue";
import {
  hasAssemblyInfoData,
  hasAssemblyWarehouseData,
  hasAssemblyWheelData
} from "@/assets/sripts/assembly_poster_modules";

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
  isShowEmptySlot: true,
  isShowItemName: true,
  isFullName: false,
  isShowWeaponIconArray: false,
  isShowHeader: false,
  isShowTitle: true,
  isShowTabs: true,
  isShowDescription: true,
  filename: '',
  width: 1200,
  format: 'jpg',
  quality: 1,
  background: '#000',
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
  if (route.query) {
    const query = {...route.query} as any;
    const booleanKeys = ['isShowEmptySlot', 'isShowItemName', 'isFullName', 'isShowWeaponIconArray', 'isShowHeader', 'isShowTitle', 'isShowTabs', 'isShowDescription'];
    const numberKeys = ['width', 'quality'];

    booleanKeys.forEach(key => {
      if (query[key] !== undefined) {
        query[key] = query[key] === 'true';
      }
    });

    numberKeys.forEach(key => {
      if (query[key] !== undefined) {
        query[key] = Number(query[key]);
      }
    });

    generateImageValue.value = Object.assign(generateImageValue.value, query);
  }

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

<style scoped>
.module-poster-widget {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
}
</style>
