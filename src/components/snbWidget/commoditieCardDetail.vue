<script setup lang="ts">
import {Commodities, Commodity} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";

import LightRays from "../LightRays.vue"
import Banner from "@/components/Banner.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import CommoditieDescription from "@/components/snbWidget/commoditieDescription.vue";
import CommoditieName from "@/components/snbWidget/commoditieName.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemNameRarity from "@/components/snbWidget/itemNameRarity.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isShowDescription?: boolean,
  isWidget?: boolean,
}>(), {
  id: '',
  isShowOpenDetail: true,
  isShowDescription: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const {commoditie} = useI18nReadName()
const router = useRouter()
const {currentService: currentImageService} = useCDNAssetsServiceStore()
const wishlistStore = useWishlistStore()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const rarityColorConfig = rarity.color
const commoditiesValue = Commodities

let commoditiesCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['baseInfo', 'wishlist', 'obtainable'] : 'baseInfo'
})
const i: Ref<Commodity | null> = ref(null)

const hasDescription = computed(() => {
  const text = String(commoditie(props.id).description() || '').trim()
  return Boolean(text) && !text.startsWith('snb.')
})

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null
  return wishlistStore.getMatchForItem(i.value.id) || wishlistStore.getMatchForMod(i.value.id)
})

const onReady = async () => {
  i.value = (commoditiesValue as any)[props.id] || null

  commoditiesCardData.value.icon = currentImageService.url({
    id: props.id,
    category: 'commodities'
  });

  if (props.isWidget) {
    commoditiesCardData.value.panel = ['baseInfo', 'wishlist', 'obtainable'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'commoditie', id: props.id });
    }, 200);
  } else {
    commoditiesCardData.value.panel = 'baseInfo';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'CommoditieCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i.id">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ (commoditiesValue as any)[i.id]?.rarity || '' ]} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="material-card-name font-weight-bold w-66">
        <v-card variant="text" width="30" height="30" class="mb-2" v-if="i.faction">
          <FactionIconWidget class="d-inline-flex" size="30px" :name="i.faction.id" v-if="i.faction"></FactionIconWidget>
        </v-card>
        <ItemNameRarity :id="i.id">
          <CommoditieName :data="i"></CommoditieName>
        </ItemNameRarity>
      </h1>
      <p class="mb-1 mt-2">{{ i.id }}</p>

      <div class="d-flex ga-2 mt-3">
        <v-chip inline
                class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/commodities?category=${i.category}`"
                v-if="i.category">
          {{ t(`codex.categorys.${i.category}`) }}
        </v-chip>
        <v-chip class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/commoditie/rarity/${i.rarity}`"
                v-if="i.rarity">{{ t(`codex.raritys.${i.rarity}`) }}
        </v-chip>
      </div>
      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="commoditiesCardData.icon" class="material-mirror-image"></v-img>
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
      <template v-if="isShowDescription && hasDescription">
        <div class="mb-5 px-6 description">
          <CommoditieDescription :id="props.id"></CommoditieDescription>
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="commoditiesCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="baseInfo"
            v-if="(i as any).tier || (i as any).weight || (i as any).value">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <v-row dense class="px-2">
              <v-col cols="12" v-if="(i as any).tier">
                <v-text-field :value="(i as any).tier" readonly hide-details variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.item.tier') }}</p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="(i as any).weight">
                <v-text-field :value="(i as any).weight" readonly hide-details variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.item.weight') }}</p>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="(i as any).value">
                <v-text-field :value="(i as any).value" readonly hide-details variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.item.value') }}</p>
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
            value="wishlist"
            v-if="wishlistMatch">
          <template v-slot:title>
            <div class="title-long-flavor bg-black d-flex align-center ga-2 bg-black">
              {{ t('setting.wishlist.title') }}
            </div>
          </template>
          <template v-slot:text>
            <WishlistMatchWidget :id="i.id"></WishlistMatchWidget>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="obtainable"
            v-if="(i as any).obtainable">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.item.obtainable') }}
            </div>
          </template>
          <template v-slot:text>
            <ByObtainableWidget :data="i" byType="item" :is-widget="isWidget"></ByObtainableWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/commoditie/${i.id}`)">
        {{ t('codex.commoditie.lookDetail') }}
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

.material-mirror-image {
  transform: scaleX(-1);
}
</style>
