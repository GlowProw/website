<script setup lang="ts">
import {useI18n} from "vue-i18n";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

const {t} = useI18n();
const cdnStore = useCDNAssetsServiceStore();

const onUpdateAssetsModeServices = (value: any) => {
  cdnStore.setSelectedModeService(typeof value === 'string' ? value : value?.name);
};
</script>

<template>
  <v-card :variant="'text'">
    <div>
      <v-row align="center">
        <v-col cols="12">
          {{ t('setting.routine.modelCdnTitle') }}
          <div class="mt-2 opacity-60">
            <p class="text-caption">{{ t('setting.routine.modelCdnDesc') }}</p>
          </div>
        </v-col>
        <v-col cols="12">
          <!-- 服务名同时作为取值，下拉框才能按字符串回显当前选中的服务 -->
          <v-select :model-value="cdnStore.selectedModeService" :items="cdnStore.modeServices"
                    item-title="name" item-value="name"
                    @update:modelValue="onUpdateAssetsModeServices">
            <template v-slot:item="{props, item}">
              <v-list-item v-bind="props" :title="((item as any).raw ?? item).name"></v-list-item>
            </template>
            <template v-slot:selection="{item}">
              {{ ((item as any).raw ?? item).name }}
            </template>
          </v-select>
        </v-col>
      </v-row>
    </div>
  </v-card>
</template>

<style scoped lang="less">

</style>
