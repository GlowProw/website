<script setup lang="ts">
import {Sets, Set} from "glow-prow-data";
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
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import LinkedEntitiesWidget from "@/components/snbWidget/LinkedEntitiesWidget.vue";
import SetAvailableWidget from "@/components/snbWidget/setAvailableWidget.vue";
import SetDescription from "@/components/snbWidget/setDescription.vue";
import SetName from "@/components/snbWidget/setName.vue";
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
const {set} = useI18nReadName()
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
const setsValue = Sets

let setCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['pieces', 'linked', 'wishlist', 'obtainable'] : 'pieces',
})
const i: Ref<any> = ref(Set)

const hasDescription = computed(() => {
  const text = String(set(props.id).description() || '').trim()
  return Boolean(text) && !text.startsWith('snb.')
})

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null
  return wishlistStore.getMatchForItem(i.value.id) || wishlistStore.getMatchForMod(i.value.id)
})

const onReady = async () => {
  i.value = setsValue[props.id] || null

  setCardData.value.icon = currentImageService.url({
    'skull-and-bones-tools': {
      id: `${props.id}Set`,
      category: 'vanities'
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

  if (props.isWidget) {
    setCardData.value.panel = ['pieces', 'linked', 'wishlist', 'obtainable'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'set', id: props.id });
    }, 200);
  } else {
    setCardData.value.panel = 'pieces';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'SetCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i?.id">
    <Banner class="demo-reel-header pa-10"
            :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[i?.rarity || '']} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="font-weight-bold">
        <FactionIconWidget class="bg-red d-inline-flex" :name="i.faction.id" size="28px" v-if="i.faction"></FactionIconWidget>
        <SetName :id="i.id"></SetName>
      </h1>
      <p class="mb-1">{{ i.id }}</p>

      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="setCardData.icon" class="set-mirror-image"></v-img>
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
          <SetDescription :id="props.id"></SetDescription>
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="setCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="pieces">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.set.setAvailableTitle') }}
            </div>
          </template>
          <template v-slot:text>
            <SetAvailableWidget :id="i.id" :is-widget="isWidget"></SetAvailableWidget>
          </template>
        </v-expansion-panel>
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
            <div class="title-long-flavor bg-black d-flex align-center ga-2">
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
            <ByObtainableWidget :data="i" byType="set" :is-widget="isWidget"></ByObtainableWidget>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/set/${i.id}`)">
        {{ t('codex.set.lookDetail') }}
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

.set-mirror-image {
  transform: scaleX(-1);
}
</style>
