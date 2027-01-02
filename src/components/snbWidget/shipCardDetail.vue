<script setup lang="ts">
import {Ships} from "glow-prow-data";
import {computed, inject, onMounted, ref, type Ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";

import EmptyView from "../EmptyView.vue";
import PerksWidget from "./perksWidget.vue";
import Banner from "@/components/Banner.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import ShinyText from "@/components/ShinyText.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import DamageMitigationWidget from "@/components/snbWidget/damageMitigationWidget.vue";
import ShipBaseInfoSlotWidget from "@/components/snbWidget/shipBaseInfoSlotWidget.vue";
import ShipDescription from "@/components/snbWidget/shipDescription.vue";
import ShipWeaponInfoSlotWidget from "@/components/snbWidget/shipWeaponInfoSlotWidget.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isShowDescription?: boolean,
  isWidget?: boolean,
}>(), {
  id: 'dhow',
  isShowOpenDetail: true,
  isShowDescription: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const {ship} = useI18nReadName()
const router = useRouter()
const {currentService: currentImageService} = useCDNAssetsServiceStore()
const wishlistStore = useWishlistStore()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const shipCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['baseInfo', 'perks', 'deckInfo', 'wishlist', 'obtainable'] : 'baseInfo'
})

const shipData = ref<any>({})

const hasDescription = computed(() => {
  const text = String(ship(props.id).description() || '').trim()
  return Boolean(text) && text !== '-' && !text.startsWith('snb.')
})

const wishlistMatch = computed(() => {
  if (!shipData.value?.id) return null
  return wishlistStore.getMatchForItem(shipData.value.id) || wishlistStore.getMatchForMod(shipData.value.id)
})

const onReady = async () => {
  shipData.value = (Ships as any)[props.id];
  shipCardData.value.icon = currentImageService.url({
    id: props.id,
    category: 'ships'
  });

  if (props.isWidget) {
    shipCardData.value.panel = ['baseInfo', 'perks', 'deckInfo', 'wishlist', 'obtainable'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'ship', id: props.id });
    }, 200);
  } else {
    shipCardData.value.panel = 'baseInfo';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'ShipCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="shipData && shipData.id">
    <Banner class="demo-reel-header pa-10">
      <h1 class="font-weight-bold">
        <ShinyText :text="t(`snb.ships.${props.id}.name`)" :speed="1" class-name="text-amber" ></ShinyText>
      </h1>
      <p class="mb-1">{{ props.id }}</p>

      <div class="d-flex ga-2">
        <v-chip inline
                class="badge-flavor text-center tag-badge"
                v-if="shipData && shipData.size">
          {{ t(`codex.size.${shipData.size}`) }}
        </v-chip>
        <v-chip inline
                class="badge-flavor text-center text-black tag-badge"
                v-if="shipData.archetype">
          {{ t(`codex.ships.archetypes.${shipData.archetype}.name`) }}
        </v-chip>
      </div>

      <v-img :src="shipCardData.icon" class="prohibit-drag right-show-image position-absolute w-33" v-if="isWidget"></v-img>
    </Banner>
    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6">
      <template v-if="isShowDescription && hasDescription">
        <div class="mb-5 px-6 description">
          <ShipDescription :id="props.id"></ShipDescription>
        </div>
      </template>

      <div class="mb-5 px-7">
        <DamageMitigationWidget direction="horizontal" type="armor" :isForciblyIcon="true" :data="shipData"></DamageMitigationWidget>
      </div>

      <v-expansion-panels flat class="mt-5" v-model="shipCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            selected-class="bg-black"
            class="bg-transparent"
            color="transparent"
            tile
            value="baseInfo"
            static>
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <ShipBaseInfoSlotWidget :data="shipData" :isSimulationShipSailSpeed="false"/>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            value="perks"
            static>
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.perks') }}
            </div>
          </template>
          <template v-slot:text>
            <PerksWidget class="mt-n0" :data="shipData" v-if="shipData?.perks?.length > 0"></PerksWidget>
            <template v-else>
              <EmptyView></EmptyView>
            </template>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            value="deckInfo"
            static>
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.deckInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <ShipWeaponInfoSlotWidget :data="shipData"/>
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
            <WishlistMatchWidget :id="shipData.id"></WishlistMatchWidget>
          </template>
        </v-expansion-panel>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="obtainable"
            v-if="shipData.obtainable">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.item.obtainable') }}
            </div>
          </template>
          <template v-slot:text>
            <ByObtainableWidget :data="shipData" byType="ship" :is-widget="isWidget"></ByObtainableWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/ship/${props.id}`)">
        {{ t('codex.ship.lookDetail') }}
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
</style>
