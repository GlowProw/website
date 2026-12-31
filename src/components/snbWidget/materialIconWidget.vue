<script setup lang="ts">
import {Material, Materials} from "glow-prow-data";
import {computed, onMounted, type Ref, ref, watch} from "vue";

import {useAppStore} from "~/stores/appStore";
import {useAssetsStore} from "~/stores/assetsStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";
import { useIconGlobalStyle } from "@/assets/sripts/use_icon_global_style";

import Loading from "@/components/Loading.vue";
import ItemCardTooltip from "@/components/snbWidget/itemCardTooltip.vue";
import MaterialCardDetail from "@/components/snbWidget/materialCardDetail.vue";

const props = withDefaults(defineProps<{
      id: string,
      isShowOpenDetail?: boolean,
      isOpenDetail?: boolean,
      isOpenNewWindow?: boolean,
      isShowDescription?: boolean,
      isShowTooltip?: boolean,
      imageType?: string,
      size?: string | number,
      padding?: number,
      margin?: number
    }>(), {
      isShowOpenDetail: true,
      isOpenDetail: true,
      isOpenNewWindow: false,
      isShowDescription: true,
      isShowTooltip: true,
      size: 20,
      padding: 0,
      margin: 1
    }),
    appStore = useAppStore(),
    {t} = useI18nUtils(),
    {raritys: raritysAssets} = useAssetsStore(),
    {currentService: currentImageService} = useCDNAssetsServiceStore(),
    materials = Materials,

    // 稀有度
    rarityColorConfig = rarity.color

let materialsCardData = ref({
      icon: '',
    }) as Ref<{ icon: null | string }>,
    i: Ref<Material | null> = ref(null),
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
  i.value = materials[props.id] || null

  materialsCardData.value.icon = currentImageService.url({
    'skull-and-bones-tools': {
      id: props.id,
      type: i.value.category,
      category: 'material'
    },
    'glow-prow':{
      id: props.id,
      category: 'materials',
    },
    'glow-prow-zh-cn': {
      id: props.id,
      category: 'materials',
    },
    'local-test': {
      id: props.id,
      category: 'materials',
    },
  })
}

const { useIconImagePadding, useIconImageMargin } = useIconGlobalStyle();
const computedPadding = useIconImagePadding(props.padding);
const computedMargin = useIconImageMargin(props.margin);

defineOptions({
  name: 'MaterialIconWidget'
})
</script>

<template>
  <ItemCardTooltip
      v-if="i && i.id"
      :disabled="!props.isShowTooltip">
    <template v-slot:activator="{ props: activatorProps }">
      <v-card
          ref="targetElement"
          width="100%"
          height="100%"
          variant="text"
          class="border"
          translate
          v-bind="activatorProps"
          :to="isOpenDetail ? `/codex/material/${i?.id}` : ''"
          :target="isOpenNewWindow ? '_blank' : '_self'"
          :style="`background: hsl(from ${rarityColorConfig[i?.rarity]} h s calc(l * .2)); aspect-ratio: 1 / 1;`"
          :class="[
              'prohibit-drag',
              `ma-${computedMargin}`,
              `pa-${computedPadding}`,
          ]">
        <div class="d-flex align-center justify-center w-100 h-100">
          <v-img
              aspect-ratio="1"
              referrerpolicy="no-referrer"
              class="prohibit-drag w-100 h-100"
              :src="materialsCardData.icon">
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
        </div>
      </v-card>
    </template>
    <MaterialCardDetail
        :id="props.id"
        :is-show-description="props.isShowDescription"
        :is-show-open-detail="props.isShowOpenDetail"
    />
  </ItemCardTooltip>
</template>

<style scoped lang="less">
@import "@/assets/styles/demo-reel";

.material-card {
  &::after {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 40;
    border-radius: inherit;
  }

  .material-mirror-image {
    transform: scaleX(-1)
  }

  .material-card-name {
    line-height: 1.2 !important;
  }
}
</style>
