<script setup lang="ts">
import {Ship, Ships} from "glow-prow-data";
import {computed, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useAppStore} from "~/stores/appStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";
import { useIconGlobalStyle } from "@/assets/sripts/use_icon_global_style";

import ItemCardTooltip from "@/components/snbWidget/itemCardTooltip.vue";
import ItemSlotCard from "@/components/snbWidget/ItemSlotCard.vue";
import ShipCardDetail from "@/components/snbWidget/shipCardDetail.vue";

const props = withDefaults(defineProps<{
      id: string,
      isOpenDetail?: boolean,
      isOpenNewWindow?: boolean,
      isShowOpenDetail?: boolean,
      isShowDescription?: boolean,
      isShowTooltip?: boolean,
      padding?: number,
      margin?: number
    }>(), {
      id: 'dhow',
      isOpenDetail: true,
      isOpenNewWindow: false,
      isShowOpenDetail: true,
      isShowDescription: true,
      isShowTooltip: true,
      padding: 0,
      margin: 0
    }),
    appStore = useAppStore(),
    {currentService: currentImageService} = useCDNAssetsServiceStore(),
    {t} = useI18nUtils(),
    ships = Ships,

    // 稀有度
    rarityColorConfig = rarity.color;


let i = ref(null),
    shipCardData = ref<any>({
      icon: '',
      model: false,
      panel: null
    }),
    isOpenNewWindow = computed({
      get: () => appStore.itemOpenNewWindow || props.isOpenNewWindow,
      set: (value) => appStore.toggleItemOpenNewWindow(value)
    })

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

const onReady = async () => {
  i.value = ships[props.id] || null

  shipCardData.value.panel = null;
  shipCardData.value.model = false;

  shipCardData.value.icon = currentImageService.url({
    'skull-and-bones-tools': {
      id: props.id,
      type: i.value.size,
      category: 'ship'
    },
    'glow-prow':{
      id: props.id,
      category: 'ships'
    },
    'glow-prow-zh-cn': {
      id: props.id,
      category: 'ships'
    },
    'local-test': {
      id: props.id,
      category: 'ships'
    },
  });
}

defineOptions({
  name: 'ShipIconWidget'
})

const { useIconImagePadding, useIconImageMargin } = useIconGlobalStyle();
const computedPadding = useIconImagePadding(props.padding);
const computedMargin = useIconImageMargin(props.margin);
</script>

<template>
  <ItemCardTooltip :disabled="!props.isShowTooltip">
    <template v-slot:activator="{ props: activatorProps }">
      <ItemSlotCard
          v-bind="activatorProps"
          :to="isOpenDetail ? `/codex/ship/${id}` : ''"
          :target="isOpenNewWindow ? '_blank' : '_self'"
          :rarity="(i as any)?.rarity || ''"
          :padding="props.padding"
          :margin="props.margin">
        <v-img
            :src="shipCardData.icon"
            aspect-ratio="1"
            referrerpolicy="no-referrer"
            class="pointer-events-none prohibit-drag w-100 h-100">
          <template v-slot:error>
            <div class="fill-height repeating-gradient d-flex justify-center align-center h-100">
              <v-icon icon="mdi-help" class="opacity-30"></v-icon>
            </div>
          </template>
          <template v-slot:placeholder>
            <div class="d-flex justify-center align-center h-100 opacity-60">
              <Loading size="30px" min-size="10px" max-size="50px"/>
            </div>
          </template>
        </v-img>
      </ItemSlotCard>
    </template>

    <ShipCardDetail
        :id="props.id"
        :is-show-description="props.isShowDescription"
        :is-show-open-detail="props.isShowOpenDetail"
    />
  </ItemCardTooltip>
</template>

<style scoped lang="less">
@import "@/assets/styles/demo-reel";
</style>
