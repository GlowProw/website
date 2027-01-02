<script setup lang="ts">
import {Cosmetic, Cosmetics} from "glow-prow-data";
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
import CosmeticDescription from "@/components/snbWidget/cosmeticDescription.vue";
import CosmeticEffectTagWidget from "@/components/snbWidget/cosmeticEffectTagWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";
import CosmeticPiecesTagWidget from "@/components/snbWidget/cosmeticPiecesTagWidget.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import LinkedEntitiesWidget from "@/components/snbWidget/LinkedEntitiesWidget.vue";
import SetAvailableWidget from "@/components/snbWidget/setAvailableWidget.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isShowDescription?: boolean,
  isWidget?: boolean,
}>(), {
  id: 'culverin1',
  isShowOpenDetail: true,
  isShowDescription: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const {cosmetic} = useI18nReadName()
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
const cosmeticsValue = Cosmetics

let cosmeticCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['set', 'linked', 'wishlist', 'obtainable'] : 'set'
})
const i: Ref<any> = ref(Cosmetic.fromRawData({}))

const hasDescription = computed(() => {
  const text = String(cosmetic(props.id).description() || '').trim()
  return Boolean(text) && !text.startsWith('snb.')
})

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null
  return wishlistStore.getMatchForItem(i.value.id) || wishlistStore.getMatchForMod(i.value.id)
})

const onReady = async () => {
  i.value = cosmeticsValue[props.id] || null

  cosmeticCardData.value.icon = currentImageService.url({
    id: props.id,
    category: 'vanities'
  });

  if (props.isWidget) {
    cosmeticCardData.value.panel = ['set', 'linked', 'wishlist', 'obtainable'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'cosmetic', id: props.id });
    }, 200);
  } else {
    cosmeticCardData.value.panel = 'set';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'CosmeticCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i.id">
    <Banner class="demo-reel-header pa-10"
            :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[i?.rarity || '']} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="font-weight-bold">
        <v-card variant="text" width="30" height="30" class="mb-2" v-if="i.faction">
          <FactionIconWidget class="bg-red d-inline-flex" size="30px" :name="i.faction.id" v-if="i.faction"></FactionIconWidget>
        </v-card>
        <CosmeticName :id="i.id"></CosmeticName>
      </h1>
      <p class="mb-1">{{ i.id }}</p>

      <div class="d-flex flex-wrap ga-2 align-center mt-3">
        <v-chip class="badge-flavor text-center tag-badge"
                v-if="i.type">
          {{ t(`codex.types.${i.type}`) }}
        </v-chip>
        <CosmeticPiecesTagWidget :pieces="i.pieces"></CosmeticPiecesTagWidget>
        <CosmeticEffectTagWidget :effect="i.effect"></CosmeticEffectTagWidget>
      </div>

      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="cosmeticCardData.icon" class="cosmetic-mirror-image"></v-img>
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
          <CosmeticDescription :id="props.id"></CosmeticDescription>
        </div>
      </template>

      <SetAvailableWidget v-if="i.set && i.set.id" :id="i.set.id" :is-widget="isWidget"></SetAvailableWidget>

      <v-expansion-panels flat class="mt-5" v-model="cosmeticCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="linked"
            v-if="i.linked && i.linked.length > 0">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.linked.title') }}
            </div>
          </template>
          <template v-slot:text>
            <LinkedEntitiesWidget :linked="i.linked" :is-widget="isWidget"></LinkedEntitiesWidget>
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
            v-if="i.obtainable">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.item.obtainable') }}
            </div>
          </template>
          <template v-slot:text>
            <ByObtainableWidget :data="i" byType="cosmetic" :is-widget="isWidget"></ByObtainableWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/cosmetic/${i.id}`)">
        {{ t('codex.cosmetic.lookDetail') }}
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

.cosmetic-mirror-image {
  transform: scaleX(-1);
}
</style>
