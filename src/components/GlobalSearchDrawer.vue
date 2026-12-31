<script setup lang="ts">
import {storeToRefs} from "pinia";
import {computed, onMounted, type Ref, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {useAppStore} from "~/stores/appStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {storage_account} from "@/assets/sripts/index";

import GlobalSearchCoreView from "@/components/GlobalSearchCoreView.vue";
import SwipeDrawer from "@/components/SwipeDrawer.vue";

const {t} = useI18n(),
    route = useRoute(),
    {sanitizeString, asString} = useI18nUtils(),
    appStore = useAppStore()

// 全局共享的搜索抽屉开关状态
const {globalSearchDrawer: model} = storeToRefs(appStore)

let searchSettingConfig: Ref<{ headerSearchSwitch?: boolean }> = ref({
      headerSearchSwitch: true
    }),
    isSearchPage = computed(() => route.name == 'Search')

/**
 * 是否可见按钮
 */
let isSeeIcon = computed(() => {
  if (model.value || isSearchPage.value)
    return false
  return true
})

watch(() => route.fullPath, () => {
  model.value = false
})

onMounted(() => {
  getConfig()
})

/**
 * 获取搜索配置
 */
const getConfig = () => {
  const headerSearchSwitch = storage_account.getConfigurationItem('search', 'header.switch', {defaultValue: true})

  searchSettingConfig.value = {
    headerSearchSwitch,
  }
}

/**
 * 打开搜索抽屉
 */
const onOpenModel = () => {
  if (isSeeIcon.value)
    model.value = true
}

defineOptions({
  name: 'GlobalSearchDrawer'
})
</script>

<template>
  <div @click.prevent="onOpenModel"
       v-if="searchSettingConfig?.headerSearchSwitch"
       :style="{'opacity': isSeeIcon ? 1 : .4}">
    <slot></slot>
  </div>

  <SwipeDrawer v-model="model" side="right" width="90vw" max-width="1024px">
    <v-card tile variant="text" class="global-search-drawer-card d-flex flex-column border-l">
      <!-- 内容主体 S -->
      <div class="global-search-drawer-body flex-grow-1 px-4 px-lg-8 pt-2">
        <GlobalSearchCoreView embedded :active="model" @close="model = false">
          <template #close>
            <v-btn
                icon="mdi-close"
                variant="text"
                :aria-label="t('common.close')"
                @click="model = false"></v-btn>
          </template>
        </GlobalSearchCoreView>
      </div>
      <!-- 内容主体 E -->
    </v-card>
  </SwipeDrawer>
</template>

<style scoped lang="less">
.global-search-drawer {
  &-card {
    flex: 1 1 0;
    min-height: 0;
    max-height: 100%;
    overflow: hidden;
    background-color: transparent;
  }

  &-body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}
</style>
