<script setup lang="ts">
import {TreasureMap, TreasureMaps} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";

import LightRays from "../LightRays.vue"
import Banner from "@/components/Banner.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import TreasureMapName from "@/components/snbWidget/treasureMapName.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isWidget?: boolean,
}>(), {
  id: '',
  isShowOpenDetail: true,
  isWidget: false,
})

const {t, te} = useI18nUtils()
const router = useRouter()
const {currentService: currentImageService} = useCDNAssetsServiceStore()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const rarityColorConfig = rarity.color
const treasureMapsValue = TreasureMaps

let treasureMapsCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['baseInfo', 'obtainable'] : 'baseInfo'
})
const i: Ref<TreasureMap | null> = ref(null)

const isTreasureMapDescription = computed(() => {
  if (!i.value?.id) return false;
  return te(`snb.treasureMaps.${i.value.id}.description`);
});

const isTreasureMapTypeDescription = computed(() => {
  if (!i.value?.category) return false;
  return te(`codex.treasureMap.descriptions.${i.value.category}`);
});

const onReady = async () => {
  i.value = (treasureMapsValue as any)[props.id] || null

  const category = `treasureMaps/${i.value?.category}`
  treasureMapsCardData.value.icon = currentImageService.url({
    'glow-prow': {
      id: props.id,
      category: category || 'AUTO_treasureMaps'
    },
    'glow-prow-zh-cn': {
      id: props.id,
      category: category || 'AUTO_treasureMaps'
    },
    'local-test': {
      id: props.id,
      category: category || 'AUTO_treasureMaps'
    }
  })

  if (props.isWidget) {
    treasureMapsCardData.value.panel = ['baseInfo', 'obtainable'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'treasureMap', id: props.id });
    }, 200);
  } else {
    treasureMapsCardData.value.panel = 'baseInfo';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'TreasureMapCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i.id">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ (treasureMapsValue as any)[i.id]?.rarity || '' ]} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="treasure-card-name card-name font-weight-bold w-66">
        <TreasureMapName :data="i"></TreasureMapName>
      </h1>
      <p class="card-id mb-1 mt-2">{{ i.id }}</p>

      <div class="card-chip d-flex ga-2 mt-3">
        <v-chip inline
                :to="`/codex/treasureMaps?type=${i.type}`"
                class="badge-flavor text-center text-black" v-if="i.type">{{ t(`codex.types.${i.type}`) }}
        </v-chip>
        <v-chip class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/treasureMaps?category=${i.category}`"
                v-if="i.category">{{ t(`codex.treasureMap.categorys.${i.category}`) }}
        </v-chip>
        <v-chip class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/treasureMaps?rarity=${i.rarity}`"
                v-if="i.rarity">{{ t(`codex.raritys.${i.rarity}`) }}
        </v-chip>
      </div>
      <div class="right-show-image pointer-events-none position-absolute w-50">
        <v-img :src="treasureMapsCardData.icon" class="treasure-mirror-image"></v-img>
      </div>

      <template v-if="i.rarity">
        <LightRays
            rays-origin="top-right"
            quality="low"
            :rays-color="rarityColorConfig[i.rarity]"
            :rays-speed="2"
            :light-spread="10"
            :ray-length="10"
            :follow-mouse="false"
            :mouse-influence="0"
            :noise-amount="0"
            :distortion="0"
            class="w-100 h-100 pointer-events-none position-absolute top-0 right-0"
        />
      </template>
    </Banner>
    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6">
      <div class="px-6 mb-5" v-if="isTreasureMapDescription || isTreasureMapTypeDescription">
        <p v-if="isTreasureMapDescription">{{ t(`snb.treasureMaps.${i.id}.description`) }}</p>
        <p v-if="isTreasureMapTypeDescription" :class="{'mt-3': isTreasureMapDescription}">
          {{ t(`codex.treasureMap.descriptions.${i.category}`) }}
        </p>
      </div>
      <v-expansion-panels flat class="mt-5" v-model="treasureMapsCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="baseInfo"
            v-if="i.territory">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <v-row dense class="px-2">
              <v-col cols="12" v-if="i.territory">
                <v-text-field :value="typeof i.territory === 'string' ? i.territory : ((i.territory as any)?.name || (i.territory as any)?.id)" readonly hide-details variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('map.territory') || '区域' }}</p>
                  </template>
                </v-text-field>
              </v-col>
            </v-row>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="obtainable"
            v-if="i.obtainable">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.item.obtainable') }}
            </div>
          </template>
          <template v-slot:text>
            <ByObtainableWidget :data="i" byType="treasureMap" :is-widget="isWidget"></ByObtainableWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/treasureMap/${i.id}`)">
        {{ t('codex.treasureMap.lookDetail') }}
      </BtnWidget>
      <BtnWidget
          v-if="cardTooltipContext"
          class="ml-4"
          hotkey-action="pinCardTooltip"
          :color="cardTooltipContext.isPinned.value ? 'var(--main-color)' : undefined"
          :icon="cardTooltipContext.isPinned.value ? 'mdi-pin-off-outline' : 'mdi-pin-outline'"
          @action-complete="cardTooltipContext.togglePin">
        {{ cardTooltipContext.isPinned.value ? t('codex.item.unpinCard') : t('codex.item.pinCard') }}
      </BtnWidget>
    </v-card-actions>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/demo-reel";

.right-show-image {
  transform: scale(1.5) translateX(calc(-50% + 70px)) translateY(calc(20%)) !important;
  top: 0 !important;
  right: 0 !important;
  mask-image: linear-gradient(to right, #00000000 0%, black 80%);
}
</style>
