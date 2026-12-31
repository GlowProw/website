<script setup lang="ts">
import {Sets, Set} from "glow-prow-data";
import {computed, onMounted, type Ref, ref, watch} from "vue";

import {useAppStore} from "~/stores/appStore";
import {useAssetsStore} from "~/stores/assetsStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";
import {useIntersectionObserver} from "@/assets/sripts/intersection_observer";
import {useIconGlobalStyle} from "@/assets/sripts/use_icon_global_style";

import Loading from "../Loading.vue";
import ItemCardTooltip from "@/components/snbWidget/itemCardTooltip.vue";
import SetCardDetail from "@/components/snbWidget/setCardDetail.vue";

const
    {asString, sanitizeString} = useI18nUtils(),
    {raritys} = useAssetsStore(),
    {currentService: currentImageService} = useCDNAssetsServiceStore(),

    props = withDefaults(defineProps<{
      id: string,
      isOpenDetail?: boolean,
      isOpenNewWindow?: boolean,
      isShowOpenDetail?: boolean,
      isShowTooltip?: boolean,
      padding?: number,
      margin?: number
    }>(), {
      id: 'culverin1',
      isOpenDetail: true,
      isOpenNewWindow: false,
      isShowOpenDetail: true,
      isShowTooltip: true,
      padding: 0,
      margin: 1,
    }),
    appStore = useAppStore(),
    sets = Sets,

    // 稀有度
    rarityColorConfig = rarity.color;

const {targetElement, isVisible} = useIntersectionObserver({
  threshold: .7,
})

const {useIconImagePadding, useIconImageMargin} = useIconGlobalStyle();
const computedPadding = useIconImagePadding(props.padding);
const computedMargin = useIconImageMargin(props.margin);

let setCardData = ref({
      icon: '',
    }),
    i: Ref<any> = ref(Set),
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
  i.value = sets[props.id] || null

  setCardData.value.icon = currentImageService.url({
    'skull-and-bones-tools': {
      id: `${props.id}`,
      type: i.value.type,
      category: 'set'
    },
    'glow-prow': {
      id: props.id,
      category: 'sets'
    },
    'glow-prow-zh-cn': {
      id: props.id,
      category: 'sets'
    },
    'local-test': {
      id: props.id,
      category: 'sets'
    },
  });
}

defineOptions({
  name: 'SetIconWidget'
})
</script>

<template>
  <ItemCardTooltip
      v-if="i && i?.id"
      :disabled="!props.isShowTooltip">
    <template v-slot:activator="{ props: activatorProps }">
      <v-card
          ref="targetElement"
          width="100%"
          height="100%"
          variant="text"
          class="border"
          v-bind="activatorProps"
          :to="isOpenDetail ? `/codex/set/${i.id}` : ''"
          :target="isOpenNewWindow ? '_blank' : '_self'"
          :style="`background: hsl(from ${rarityColorConfig[i?.rarity || '']} h s calc(l * .2)); aspect-ratio: 1 / 1;`"
          :class="[
              'prohibit-drag',
              `ma-${computedMargin}`,
              `pa-${computedPadding}`,
              `set-card-header-rarity-${i.rarity}`
          ]">
        <template v-slot:image v-if="i.rarity">
          <v-img :src="raritys[`set-rarity-${i.rarity}`]" width="100%" height="100%" class="opacity-30 prohibit-drag"/>
        </template>

        <div class="d-flex align-center justify-center w-100 h-100">
          <v-img
              aspect-ratio="1"
              referrerpolicy="no-referrer"
              class="prohibit-drag w-100 h-100"
              :src="setCardData.icon">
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
    <SetCardDetail
        :id="props.id"
        :is-show-open-detail="props.isShowOpenDetail"
    />
  </ItemCardTooltip>
</template>

<style scoped lang="less">
@import "@/assets/styles/demo-reel";

.set-mirror-image {
  transform: scaleX(-1);
}

.set-card {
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
}
</style>
