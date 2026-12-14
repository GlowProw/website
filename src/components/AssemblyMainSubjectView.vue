<script setup lang="ts">
import {assemblyViewConfig, storage_account} from "@/assets/sripts/index";
import {useRoute, useRouter} from "vue-router";
import {computed, nextTick, onMounted, Ref, ref, toRaw, useAttrs, watch} from "vue";
import {useDisplay} from "vuetify/framework";
import {useI18n} from "vue-i18n";
import {Ships} from "glow-prow-data";

import WarehouseShowWidget from "@/components/WarehouseShowWidget.vue";
import WheelWidget from "@/components/WheelShowWidget.vue";
import AssemblyWidget from "@/components/AssemblyWidget.vue";
import MasteryWidget from "@/components/MasteryWidget.vue";
import AssemblyDataInfoResultWidget from "@/components/AssemblyDataInfoResultWidget.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";

const props = withDefaults(defineProps<{
      assemblyBackground?: string,
      modelValue?: any,
      class?: string,
      readonly?: boolean,
      perfectDisplay?: boolean
    }>(), {
      assemblyBackground: '',
      modelValue: null,
      class: '',
      readonly: true,
      perfectDisplay: false,
    }),
    {t} = useI18n(),
    route = useRoute(),
    router = useRouter(),
    attrs = useAttrs(),
    emit = defineEmits(['update:tab', 'update:item-change', 'ready'])

/**
 * 递归判断轮盘 / 船仓等模块数据是否包含有效内容（排除空对象、空数组、全 null 槽位）
 */
const hasMeaningfulModuleData = (val: any): boolean => {
  if (val === null || val === undefined || val === '') return false;
  if (Array.isArray(val)) {
    return val.some((item) => hasMeaningfulModuleData(item));
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    if (keys.length === 0) return false;
    return keys.some((k) => {
      if (k === 'version' || k === 'v') return false;
      return hasMeaningfulModuleData(val[k]);
    });
  }
  return Boolean(val);
};

/**
 * 计算精通已点节点数量（兼容 nodes/n 及嵌套 data 结构）
 */
const masteryPointsCount = computed<number>(() => {
  const raw = toRaw(props.modelValue?.mastery?.data);
  if (!raw || typeof raw !== 'object') return 0;
  const payload = raw.data && typeof raw.data === 'object' ? raw.data : raw;
  const nodes = Array.isArray(payload.nodes)
      ? payload.nodes
      : (Array.isArray(payload.n) ? payload.n : []);
  if (nodes.length > 0) return nodes.length;
  const perks = Array.isArray(payload.perks)
      ? payload.perks
      : (Array.isArray(payload.sp) ? payload.sp : []);
  return perks.length;
});

/**
 * 检查模块在详情标签栏中是否可见（仅当明确关闭 isShowTab 时隐藏）
 */
const isTabVisible = (key: string): boolean => {
  if (['mastery', 'wheel', 'warehouse'].includes(key)) {
    const item = props.modelValue?.[key];
    if (props.readonly && item && (item.attr?.isShowTab === false || item.isShowTab === false)) {
      return false;
    }
  }
  return true;
};

/**
 * 判断标签页是否禁用（只读详情模式下，精通无点数、轮盘/船仓无数据时禁用且不可切换）
 */
const isTabDisabled = (key: string): boolean => {
  if ((key === 'warehouse' || key === 'info') && hasShip.value) {
    return true;
  }
  if (!props.readonly) {
    return false;
  }
  if (key === 'mastery') {
    return masteryPointsCount.value <= 0;
  }
  if (key === 'wheel') {
    return !hasMeaningfulModuleData(toRaw(props.modelValue?.wheel?.data));
  }
  if (key === 'warehouse') {
    return !hasMeaningfulModuleData(toRaw(props.modelValue?.warehouse?.data));
  }
  return false;
};

// 实际可用的标签页列表
const availableTabs = computed(() => {
  return assemblyViewConfig.onlyRead.filter(i => isTabVisible(i));
});

const getValidTag = (rawTag: any): string | null => {
  const tagStr = Array.isArray(rawTag) ? rawTag[0] : rawTag;
  if (typeof tagStr === 'string' && availableTabs.value.includes(tagStr) && !isTabDisabled(tagStr)) {
    return tagStr;
  }
  return null;
};

const updateUrlTag = (targetTag: string) => {
  if (router && route && route.query?.tag !== targetTag) {
    router.replace({
      query: {
        ...route.query,
        tag: targetTag
      }
    }).catch(() => {
    });
  }
};

let viewRootRef = ref(null),
    zoomableAreaRef: Ref<any> = ref(null),
    assemblyWorkshopRef: Ref<any> = ref(null),
    wheelWorkshopRef: Ref<any> = ref(null),
    warehouseWorkshopRef: Ref<any> = ref(null),
    masteryWorkshopRef: Ref<any> = ref(null),
    infoWorkshopRef: Ref<any> = ref(null),
    tab = ref('assembly'),
    refs: Ref<any> = ref({
      zoomableAreaRef: null,
      assembly: null,
      wheel: null,
      warehouse: null,
      mastery: null,
      info: null
    }),
    assemblyViewModel = ref('lock-window'),
    currentShipSlot = ref<any>(null),
    liveAssemblyData = ref<any>(null),
    currentAssemblyData = computed(() => {
      return liveAssemblyData.value
          || (assemblyWorkshopRef.value?.onExport ? assemblyWorkshopRef.value.onExport() : null)
          || (assemblyWorkshopRef.value?.workshopData?.value?.data || assemblyWorkshopRef.value?.workshopData?.data)
          || props.modelValue?.assembly?.data
          || null;
    }),
    shipDetailInfo = computed(() => {
      const shipSlot = currentShipSlot.value
          || (assemblyWorkshopRef.value?.getShip ? assemblyWorkshopRef.value.getShip() : null)
          || assemblyWorkshopRef.value?.workshopData?.value?.data?.shipSlot
          || assemblyWorkshopRef.value?.workshopData?.data?.shipSlot
          || assemblyWorkshopRef.value?.onExport?.()?.shipSlot;
      const shipId = shipSlot?.id;
      return (shipId && Ships[shipId]) ? Ships[shipId] : null;
    }),
    hasShip = computed(() => {
      return !shipDetailInfo.value;
    }),
    hasReadyEvent = computed(() => !!attrs.onReady),
    hasItemChangeEvent = computed(() => !!attrs.onUpdateItemChange)

watch(() => route?.query?.tag, (newTag) => {
  const validTag = getValidTag(newTag) || availableTabs.value[0] || 'assembly';

  if (validTag !== tab.value) {

    tab.value = validTag;
    syncAssemblyData();

    emit('update:tab', tab.value);
  }
});

watch(() => availableTabs.value, (tabs) => {
  if (!tabs.includes(tab.value)) {
    tab.value = tabs[0] || 'assembly';
    syncAssemblyData();
    emit('update:tab', tab.value);
  }
});

const updateSubjectRefs = () => {
  refs.value = {
    zoomableAreaRef: zoomableAreaRef.value,
    assembly: assemblyWorkshopRef.value,
    wheel: wheelWorkshopRef.value,
    warehouse: warehouseWorkshopRef.value,
    mastery: masteryWorkshopRef.value,
    info: infoWorkshopRef.value
  };
};

onMounted(() => {
  assemblyViewModel.value = storage_account.getConfigurationItem('assembly', 'viewModel', {defaultValue: 'lock-window'});

  const initialTag = getValidTag(route?.query?.tag);
  if (initialTag) {
    tab.value = initialTag;
  }

  updateSubjectRefs();

  emit('ready', refs);
  syncAssemblyData();

  // 初始验证
  emit('update:item-change', 'assembly');
});

const syncShip = () => {
  if (assemblyWorkshopRef.value) {
    const rawShip = assemblyWorkshopRef.value.getShip
        ? assemblyWorkshopRef.value.getShip()
        : (assemblyWorkshopRef.value.workshopData?.value?.data?.shipSlot || assemblyWorkshopRef.value.workshopData?.data?.shipSlot || assemblyWorkshopRef.value.onExport?.()?.shipSlot);

    if (rawShip !== undefined) {
      currentShipSlot.value = rawShip;
    }
  }
}

const syncAssemblyData = () => {
  syncShip()

  if (assemblyWorkshopRef.value) {
    const raw = assemblyWorkshopRef.value.onExport
        ? assemblyWorkshopRef.value.onExport()
        : (assemblyWorkshopRef.value.workshopData?.value?.data || assemblyWorkshopRef.value.workshopData?.data);

    if (raw) {
      liveAssemblyData.value = raw;
    }
  }
}

const onUpdateEvent = (workshopName: string) => {
  updateSubjectRefs();
  syncAssemblyData();
  emit('update:item-change', workshopName);
}

/**
 * 切换附件事件
 */
const onTabs = (newTab?: any) => {
  if (typeof newTab === 'string') {
    if (isTabDisabled(newTab)) return;
    tab.value = newTab;
  }
  syncAssemblyData()

  emit('update:tab', tab.value)
  updateUrlTag(tab.value)
}

/**
 * 检查widget内部数据
 */
const hasData = (name: string): boolean => {
  if (name === 'info') {
    return false;
  }
  if (!props.modelValue)
    return false

  const modelValue = toRaw(props.modelValue[name]?.data)
  if (modelValue == null || modelValue.length > 0 || Object.keys(modelValue).length > 0) {
    return false;
  }
  return true;
};

/**
 * 校验工坊主体及所有附件（配装、轮盘、船仓、精通）
 */
const verify = () => {
  const verification: { required: number; verify: Array<{ required: boolean; message: string; title?: string }> } = {
    required: 0,
    verify: []
  };

  const comps = [
    assemblyWorkshopRef.value,
    wheelWorkshopRef.value,
    warehouseWorkshopRef.value,
    masteryWorkshopRef.value
  ];

  for (const comp of comps) {
    if (comp && typeof comp.verify === 'function') {
      const compVerify = comp.verify();
      if (compVerify && compVerify.verify && compVerify.verify.length > 0) {
        verification.verify.push(...compVerify.verify);
        verification.required += (compVerify.required || 0);
      }
    }
  }

  return verification;
};

defineExpose({
  refs,
  tab,
  verify,
  assembly: assemblyWorkshopRef,
  wheel: wheelWorkshopRef,
  warehouse: warehouseWorkshopRef,
  mastery: masteryWorkshopRef,
  getSubjectRefs: () => ({
    zoomableAreaRef: zoomableAreaRef.value,
    assembly: assemblyWorkshopRef.value,
    wheel: wheelWorkshopRef.value,
    warehouse: warehouseWorkshopRef.value,
    mastery: masteryWorkshopRef.value,
    info: infoWorkshopRef.value
  })
})

defineOptions({
  name: 'AssemblyMainSubjectView'
})
</script>

<template>
  <v-card class="card-image-border-flavor mt-n3 mb-5 ml-n10 mr-n10 overflow-visible position-relative mb-n2"
          min-height="500"
          :class="props.class">
    <AffixContainerView :offsetTop="0">
      <div class="bg-black">
        <v-tabs
            v-model="tab"
            height="60"
            @update:model-value="onTabs"
            align-tabs="center">
          <v-tab :value="i"
                 v-for="(i,index) in availableTabs"
                 :disabled="isTabDisabled(i)"
                 @click="!isTabDisabled(i) && updateUrlTag(i)"
                 :key="index">{{ t(`assembly.additions.${i}`) }}<template v-if="i === 'mastery' && masteryPointsCount > 0">({{ masteryPointsCount }})</template>
          </v-tab>
        </v-tabs>
        <v-divider opacity=".06"></v-divider>
      </div>
    </AffixContainerView>

    <v-divider opacity=".08"></v-divider>

    <div ref="zoomableAreaRef">
      <div ref="viewRootRef">
        <v-container v-show="tab === 'assembly'">
          <AssemblyWidget ref="assemblyWorkshopRef"
                          @update:item-change="onUpdateEvent"
                          @update:ship-change="(ship) => { currentShipSlot = ship; syncAssemblyData(); }"
                          @update:model-value="(val) => { liveAssemblyData = val; }"
                          :readonly="readonly"
                          :perfect-display="perfectDisplay">
            <template v-slot:image v-if="assemblyBackground">
              <v-img cover class="pointer-events-none" :src="assemblyBackground"></v-img>
            </template>
          </AssemblyWidget>
        </v-container>
        <v-container v-show="tab === 'wheel'">
          <WheelWidget ref="wheelWorkshopRef"
                       @update:item-change="onUpdateEvent"
                       :readonly="readonly"></WheelWidget>
        </v-container>
        <v-container v-show="tab === 'warehouse'">
          <WarehouseShowWidget ref="warehouseWorkshopRef"
                               @update:item-change="onUpdateEvent"
                               :ship="shipDetailInfo"
                               :cargo="shipDetailInfo?.cargo"
                               :readonly="readonly"></WarehouseShowWidget>
        </v-container>
        <v-container v-show="tab === 'mastery'">
          <MasteryWidget ref="masteryWorkshopRef"
                         class="card-enlargement-flavor"
                         @update:item-change="onUpdateEvent"
                         :readonly="readonly"></MasteryWidget>
        </v-container>
        <v-container v-if="tab === 'info'">
          <AssemblyDataInfoResultWidget ref="infoWorkshopRef"
                                        :assembly-data="currentAssemblyData"
                                        :assembly-workshop-ref="assemblyWorkshopRef"
                                        :is-disabled-move-title="false"
                                        :readonly="readonly"></AssemblyDataInfoResultWidget>
        </v-container>
      </div>
    </div>
  </v-card>
</template>

<style scoped lang="less">
.overflow-visible {
  overflow: visible !important;
}
</style>
