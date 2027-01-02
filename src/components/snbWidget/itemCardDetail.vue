<script setup lang="ts">
import {Cosmetics} from "glow-prow-data";
import {Item, Items} from "glow-prow-data/src/entity/Items";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {number, rarity} from "@/assets/sripts/index";
import {isItemSupportsModification} from "@/assets/sripts/modification_util";

import LightRays from "../LightRays.vue"
import Banner from "@/components/Banner.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import HtmlLink from "@/components/HtmlLink.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import DamageMitigationWidget from "@/components/snbWidget/damageMitigationWidget.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemContentWidget from "@/components/snbWidget/itemContentWidget.vue";
import ItemDamageTypeWidget from "@/components/snbWidget/itemDamageTypeWidget.vue";
import ItemDescription from "@/components/snbWidget/itemDescription.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import ItemNameRarity from "@/components/snbWidget/itemNameRarity.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import PerksWidget from "@/components/snbWidget/perksWidget.vue";
import ShipUpgradedDescription from "@/components/snbWidget/shipUpgradedDescription.vue";
import WeaponModificationWidget from "@/components/snbWidget/weaponModificationWidget.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";

import { notifyWidgetReady } from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isShowDescription?: boolean,
  isWidget?: boolean,
  data?: any,
  modifications?: any[],
}>(), {
  id: 'culverin1',
  isShowOpenDetail: true,
  isShowDescription: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const {item} = useI18nReadName()
const router = useRouter()
const cdnStore = useCDNAssetsServiceStore()
const wishlistStore = useWishlistStore()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const rarityColorConfig = rarity.color
const items = Items
const cosmetics = Cosmetics

let itemsCardData = ref({
  icon: '',
  panel: props.isWidget ? ['perks', 'wishlist', 'obtainable'] : 'perks'
})
const i: Ref<Item | null> = ref(null)
const itemContents: Ref<any[]> = ref([])

const hasDescription = computed(() => {
  const text = String(item(props.id).description() || '').trim()
  return Boolean(text) && !text.startsWith('snb.')
})

const onReady = async () => {
  i.value = props.data ? props.data : (items[props.id] || null)
  onSetIcon()

  if (i.value) {
     itemContents.value = [
      ...filterByObtainable(Object.values(items), props.id),
      ...filterByObtainable(Object.values(cosmetics), props.id)
    ]
  }

  if (props.isWidget) {
    setTimeout(() => {
      notifyWidgetReady({ category: 'item', id: props.id });
    }, 200);
  }
}

const filterByObtainable = (items: any[], targetId: string) => {
  return items.filter(item => {
    if (!item.obtainable) return false;

    const obtainable = item.obtainable;

    if (typeof obtainable === 'string') {
      return obtainable === targetId;
    }

    if (obtainable && typeof obtainable === 'object' && 'id' in obtainable) {
      return obtainable.id === targetId;
    }

    if (Array.isArray(obtainable)) {
      const flatArray = obtainable.flat()
      return flatArray.some(element => {
        if (typeof element === 'string') {
          return element === targetId;
        } else if (element && typeof element === 'object' && 'id' in element) {
          return element.id === targetId;
        }
        return false;
      })
    }

    return false;
  })
};

const onSetIcon = () => {
  itemsCardData.value.icon = cdnStore.currentService.image.url({
    id: props.id,
    category: i.value?.type || 'items'
  })
}

watch(() => props.id, () => {
  onReady()
})

watch(() => cdnStore.selectedService, (newValue, oldValue) => {
  if (newValue != oldValue)
    onSetIcon()
}, {immediate: true})

onMounted(() => {
  onReady()
})

const getType = (i: any) => i?.type

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null;
  return wishlistStore.getMatchForItem(i.value.id) || wishlistStore.getMatchForMod(i.value.id);
});

defineOptions({
  name: 'ItemCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i.id">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ items[i.id]?.rarity || '' ]} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="material-card-name font-weight-bold w-66">
        <ItemSlotBase size="28px" class="mb-2" :padding="0" v-if="i.faction">
          <FactionIconWidget class="bg-red d-inline-flex" :name="i.faction.id" v-if="i.faction"></FactionIconWidget>
        </ItemSlotBase>
        <ItemNameRarity :id="i.id">
          <ItemName :data="i"></ItemName>
        </ItemNameRarity>
      </h1>
      <p class="mb-1 mt-2">{{ i.id }}</p>

      <div class="d-flex ga-2 align-center mt-3 flex-wrap">
        <v-chip inline
                :to="`/codex/items?type=${i.type}`"
                class="badge-flavor text-center text-black" v-if="i.type">{{ t(`codex.types.${i.type}`) }}
        </v-chip>
        <v-chip class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/items?tier=${i.tier}`"
                v-if="i.tier">{{ t(`codex.tier`, {num: number.intToRoman(i.tier)}) }}
        </v-chip>
        <v-chip class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/items?rarity=${i.rarity}`"
                v-if="i.rarity">{{ t(`codex.raritys.${i.rarity}`) }}
        </v-chip>
        <WeaponModificationWidget
            v-if="isItemSupportsModification(i)"
            btn-class="px-3"
            :is-chip="true"
            :is-click-open="true"
            :data="i"
            :size="16"
            :border-width="8"
            :is-opaque-border="true"
            :readonly="true"
            :block="false"
            :model-value="props.modifications"></WeaponModificationWidget>
      </div>
      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="itemsCardData.icon" class="material-mirror-image"></v-img>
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
      <template v-if="isShowDescription && (hasDescription || (i && getType(i) === 'shipUpgrade'))">
        <div class="mb-5">
          <div v-if="hasDescription" class="px-6 description">
            <ItemDescription :id="props.id"></ItemDescription>
          </div>
          <div v-if="i && getType(i) === 'shipUpgrade'" class="px-6 description">
            <ShipUpgradedDescription :data="i"></ShipUpgradedDescription>
          </div>
        </div>
      </template>

      <template v-if="typeof i.damageMitigation == 'object'">
        <div class="mb-5 px-7">
          <DamageMitigationWidget direction="horizontal" type="armor" :isForciblyIcon="true" :data="i"></DamageMitigationWidget>
        </div>
      </template>

      <template v-if="i.damagePerShot">
        <div class="px-6">
          <v-row align="center">
            <v-col cols="auto">
              <v-card variant="text">
                <p class="text-caption opacity-60">{{ t('codex.item.damagePerShot') }}</p>
                <p class="tex-left">
                  <span v-if="i.projectilesPerShot && i.projectilesPerShot > 1"><HtmlLink :isIframeShow="false" :isIcon="false" :isOpen="false">{{ (i.damagePerShot || 0) * (i.projectilesPerShot || 0) }}</HtmlLink><v-icon size="12">mdi-equal</v-icon></span>
                  <span><HtmlLink :isIframeShow="false" :isIcon="false" :isOpen="false">{{ i.damagePerShot || 0 }}</HtmlLink></span>
                  <span v-if="i.projectilesPerShot && i.projectilesPerShot > 1"><v-icon size="12">mdi-close</v-icon>{{ i.projectilesPerShot || 1 }}</span>
                </p>
              </v-card>
            </v-col>
            <v-divider vertical :opacity=".2" :thickness="2" inset class="my-4"></v-divider>
            <v-col>
              <ItemDamageTypeWidget :data="i" iconType="aggressivity" sizeType="mini" :size="35"></ItemDamageTypeWidget>
            </v-col>
          </v-row>
        </div>
      </template>

      <template v-if="i.type =='chest' && itemContents.length > 0">
        <v-row class="px-8 mt-2">
          <ItemContentWidget :data="i" :size="50" :isOpenNewWindow="true" :isShowTitle="false" :isShowTooltip="false" :isCenter="false"></ItemContentWidget>
        </v-row>
      </template>
      <v-expansion-panels flat class="mt-5" v-model="itemsCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="perks"
            v-if="i.perks && i.perks.length > 0">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              <template v-if="i.type != 'consumable'">{{ t('codex.ship.perks') }}</template>
              <template v-if="i.type == 'consumable'">{{ t('codex.item.effect') }}</template>
            </div>
          </template>
          <template v-slot:text>
            <PerksWidget :data="i"></PerksWidget>

            <template v-if="i.buffDuration">
              <v-text-field :value="t('codex.item.buffDurationUnit', {value: i.buffDuration})" density="compact"
                            hide-details
                            readonly variant="underlined">
                <template v-slot:append-inner>
                  <p class="text-no-wrap">{{ t('codex.item.buffDuration') }}</p>
                </template>
              </v-text-field>
            </template>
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
            <ByObtainableWidget :data="i" byType="item" :is-widget="isWidget"></ByObtainableWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/item/${i.id}`)">
        {{ t('codex.item.lookDetail') }}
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
@import "@/assets/styles/link";

.material-mirror-image {
  transform: scaleX(-1);
}

.material-card-name {
  line-height: 1.2 !important;
}
</style>
