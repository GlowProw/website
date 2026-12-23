<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from "vue";
import QRCode from "qrcode";
import {Ships} from "glow-prow-data";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {normalizeAssemblyPayload} from "@/assets/sripts/assembly_calc";

import Loading from "@/components/Loading.vue";
import Logo from "@/components/Logo.vue";
import AssemblySvgIcon from "@/components/AssemblySvgIcon.vue";
import UserAvatar from "@/components/UserAvatar.vue";
import WheelShowWidget from "@/components/WheelShowWidget.vue";
import WarehouseShowWidget from "@/components/WarehouseShowWidget.vue";
import AssemblyDataInfoResultWidget from "@/components/AssemblyDataInfoResultWidget.vue";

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
      isShowEmptySlot: true,
      isShowItemName: true,
      isFullName: false,
      isShowHeader: true,
      isShowTitle: true,
      isShowTabs: true,
      isShowDescription: true,
      filename: '',
      width: 1200,
      format: 'jpg',
      quality: 1,
      background: '#000',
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

const {t} = useI18nUtils(computed(() => props.generateImageValue.language));

const captureRef = ref(null);
const moduleRef = ref<any>(null);
const qrCanvasRef = ref(null);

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

watch(() => props.path, (newPath) => {
  if (newPath) onGenerateQRCode(newPath);
});

onMounted(async () => {
  if (props.path) {
    await onGenerateQRCode(props.path);
  }
  await loadModuleData();
});

watch(() => props.assemblyDetailData, () => {
  loadModuleData();
});

/**
 * 生成二维码
 * @param text
 */
const onGenerateQRCode = async (text: string) => {
  try {
    if (qrCanvasRef.value && text) {
      await QRCode.toCanvas(qrCanvasRef.value, text, {
        width: 100,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      });
    }
  } catch (err) {
    console.error(err);
  }
};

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
  posterEl: computed(() => captureRef.value?.$el || captureRef.value)
});
</script>

<template>
  <v-defaults-provider :defaults="{ VImg: { eager: true } }">
    <v-card id="capture" min-height="300" variant="text" ref="captureRef" class="share mx-auto pt-5" :style="`background: ${generateImageValue.background};width:${generateImageValue.width}px`">
      <v-row no-gutters class="px-5" align="center" v-if="generateImageValue.isShowHeader">
        <v-col cols="auto">
          <Logo></Logo>
        </v-col>
        <v-col class="d-flex">
          {{ t('name') }}
          <v-divider vertical inset class="mx-3" thickness="2" opacity=".3"></v-divider>
          {{ webPath }}
        </v-col>
        <v-col cols="auto" class="opacity-30">
          {{ assemblyDetailData?.uuid || '' }}
        </v-col>
      </v-row>

      <v-row class="px-6" :class="{'pt-5': !generateImageValue.isShowHeader}" v-if="assemblyDetailData.name && generateImageValue.isShowTitle">
        <b class="text-amber text-h4 w-100">{{ assemblyDetailData.name }}</b>
      </v-row>

      <!-- 模块海报主体 开始 -->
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
      <!-- 模块海报主体 结束 -->

      <div class="px-10">
        <v-row class="opacity-80 mt-5 pb-5" v-show="!assemblyLoading">
          <v-col>
            <div v-if="assemblyDetailData.userAvatar" class="mb-1">
              <div class="d-inline-flex">
                <v-card class="mr-1">
                  <UserAvatar size="25" :src="assemblyDetailData.userAvatar"></UserAvatar>
                </v-card>
                {{ assemblyDetailData.username || t('assembly.anonymous') }}
              </div>
            </div>

            <AssemblySvgIcon name="link"></AssemblySvgIcon>
            {{ path }}
          </v-col>
          <v-spacer></v-spacer>
          <v-col cols="auto">
            <canvas ref="qrCanvasRef" class="rounded-sm"></canvas>
          </v-col>
        </v-row>

        <div v-if="pageInfo && pageInfo.total > 1" class="text-center opacity-40 text-caption font-weight-bold pb-2 pt-1">
          {{ pageInfo.current }} / {{ pageInfo.total }}
        </div>
      </div>

      <v-overlay :model-value="assemblyLoading" contained :z-index="10" opacity="1" class="d-flex justify-center align-center">
        <Loading size="120"></Loading>
      </v-overlay>
    </v-card>
  </v-defaults-provider>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";

.share {
  pointer-events: none;
  user-select: none;

  &:after {
    content: "";
    position: absolute;
    z-index: 1;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
  }
}
</style>
