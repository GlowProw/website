<script setup lang="ts">
import {computed, nextTick, provide, ref} from "vue";

import {createAssemblyPosterDefaults} from "@/assets/sripts/poster_config";

import AssemblyTagChip from "@/components/AssemblyTagChip.vue";
import AssemblyWidget from "@/components/AssemblyWidget.vue";
import PosterLayout from "@/components/poster/PosterLayout.vue";
import Textarea from "@/components/textarea/index.vue";

const props = defineProps({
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
  textization: {
    type: Array as () => string[],
    default: () => ['video']
  },
  pageInfo: {
    type: Object as () => { current: number; total: number },
    default: () => ({ current: 1, total: 1 })
  },
  isShowSlotTopView: {
    type: Boolean,
    default: false
  }
});

provide('item-slot-show-top-view', computed(() => props.isShowSlotTopView));

const captureRef = ref<any>(null);
const assemblyDetailRef = ref(null);

/**
 * 加载数据
 */
const loadAssemblyData = async () => {
  await nextTick(() => {
    if (assemblyDetailRef.value) {
      // @ts-ignore
      assemblyDetailRef.value
          .setSetting({
            isShowItemName: props.generateImageValue.isShowItemName,
            isFullName: props.generateImageValue.isFullName,
            isShowWeaponIconArray: props.generateImageValue.isShowWeaponIconArray,
            assemblyUseVersion: props.assemblyDetailData.assembly?.attr?.assemblyUseVersion
          })
          .onLoad(props.assemblyDetailData.data || props.assemblyDetailData.assembly?.data);
    }
  });
};

defineExpose({
  loadAssemblyData,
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
    <!-- 装配海报预览 S -->
    <v-card variant="text" v-if="assemblyDetailData.isVisibility">
      <AssemblyWidget ref="assemblyDetailRef"
                      :readonly="true"
                      :is-show-empty="generateImageValue.isShowEmptySlot"
                      :perfect-display="true"
                      :is-full-name="true"
                      :locale="generateImageValue.language">
        <template v-slot:image v-if="assemblyDetailData.assembly?.attr?.backgroundPresentation">
          <v-img cover class="pointer-events-none" :src="assemblyDetailData.assembly.attr?.backgroundPresentation"></v-img>
        </template>
      </AssemblyWidget>
    </v-card>
    <!-- 装配海报预览 E -->

    <div class="px-10">
      <!-- 标签与描述 S -->
      <div class="ga-2 mb-6 mt-4" v-if="assemblyDetailData.tags && generateImageValue.isShowTabs">
        <AssemblyTagChip
            class="mr-2 mb-2 pt-1 pb-1 pl-5 pr-5"
            v-for="(i, index) in assemblyDetailData.tags"
            :key="index"
            :tag="i"
            :locale="generateImageValue.language"/>
      </div>

      <Textarea class="mt-5" v-if="assemblyDetailData.description && generateImageValue.isShowDescription"
                readonly
                :toolbar="['emote', 'item', 'ship', 'mod', 'ultimate', 'mastery']"
                :min-height="'0'"
                :model-value="assemblyDetailData.description"
                :locale="generateImageValue.language"
                :textization="textization"></Textarea>
      <!-- 标签与描述 E -->
    </div>
  </PosterLayout>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";
</style>
