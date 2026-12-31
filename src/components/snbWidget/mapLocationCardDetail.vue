<script setup lang="ts">
import {MapLocation, MapLocations} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useAssetsStore} from "~/stores/assetsStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";

import LightRays from "../LightRays.vue"
import Banner from "@/components/Banner.vue";
import ByMapWidget from "@/components/ByMapWidget.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import MapLocationName from "@/components/snbWidget/mapLocationName.vue";

import { notifyWidgetReady } from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  data?: MapLocation | null,
  isShowOpenDetail?: boolean,
  isWidget?: boolean,
}>(), {
  id: '',
  data: null,
  isShowOpenDetail: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const router = useRouter()
const assetsStore = useAssetsStore()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const rarityColorConfig = rarity.color
const mapLocationsValue = MapLocations

let mapLocationsCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['obtainable'] : 'obtainable'
})
const mapIcons = ref<any>({})
const i: Ref<MapLocation | null> = ref(null)

const codexCategories = ['den', 'outpost', 'capitalSettlement', 'settlement', 'foundry', 'lumberyard', 'weaver', 'militaryBase', 'megafort'];

const isCodexLocation = computed(() => {
  if (!i.value) return false;
  return codexCategories.includes(i.value.category);
});

const hasCoords = computed(() => {
  return i.value?.longitude !== undefined && i.value?.longitude !== '' &&
      i.value?.latitude !== undefined && i.value?.latitude !== '';
});

const onReady = async () => {
  mapIcons.value = assetsStore.getMapImages();

  let loc = props.data || (mapLocationsValue as any)[props.id] || null;
  if (!loc && props.id) {
    loc = Object.values(mapLocationsValue).find((l: any) => l?.id === props.id || l?.category === props.id) || null;
  }
  if (!loc && props.id) {
    loc = {
      id: props.id,
      category: props.id,
    } as any;
  }

  i.value = loc;

  if (i.value?.icon && mapIcons.value[i.value.icon]) {
    mapLocationsCardData.value.icon = mapIcons.value[i.value.icon];
  } else if (i.value?.category && mapIcons.value[i.value.category]) {
    mapLocationsCardData.value.icon = mapIcons.value[i.value.category];
  } else if (props.id && mapIcons.value[props.id]) {
    mapLocationsCardData.value.icon = mapIcons.value[props.id];
  } else if (mapIcons.value['default']) {
    mapLocationsCardData.value.icon = mapIcons.value['default'];
  }

  if (props.isWidget) {
    mapLocationsCardData.value.panel = ['obtainable'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'mapLocation', id: props.id });
    }, 200);
  } else {
    mapLocationsCardData.value.panel = 'obtainable';
  }
}

watch(() => [props.id, props.data], () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'MapLocationCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && (i.id || props.id)">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ (mapLocationsValue as any)[i.id]?.rarity || '' ]} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="map-location-card-name font-weight-bold w-66">
        <MapLocationName :id="i.id || i.category"></MapLocationName>
      </h1>
      <p class="mb-1 mt-2">{{ i.id }}</p>

      <div class="d-flex ga-2 mt-3" v-if="i.category">
        <v-chip inline
                :to="isCodexLocation ? `/codex/mapLocations?category=${i.category}` : undefined"
                class="badge-flavor text-center text-black">
          {{ t(`map.types.${i.category}.name`) || t(`codex.types.${i.category}`) || i.category }}
        </v-chip>
      </div>
      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="mapLocationsCardData.icon" class="map-location-mirror-image"></v-img>
      </div>

      <template v-if="(i as any).rarity">
        <LightRays
            rays-origin="top-right"
            quality="low"
            :rays-color="rarityColorConfig[(i as any).rarity]"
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
    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto">
      <v-expansion-panels flat class="mt-5" v-model="mapLocationsCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="obtainable"
            v-if="i.id">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.item.byMap') }}
            </div>
          </template>
          <template v-slot:text>
            <ByMapWidget
              :draggable="false"
              :zoomable="false"
              :initial-zoom="0.3"
              :force-show-target="true"
              :target-x="hasCoords ? i.longitude : undefined"
              :target-y="hasCoords ? i.latitude : undefined"
              :target-key="!hasCoords ? i.id : undefined"></ByMapWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/mapLocation/${props.id || i.id}`)">
        {{ t('codex.mapLocation.lookDetail') }}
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

.map-location-mirror-image {
  transform: scaleX(-1)
}

.map-location-card-name {
  line-height: 1.2 !important;
}
</style>
