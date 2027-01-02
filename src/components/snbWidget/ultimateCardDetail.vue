<script setup lang="ts">
import {Ultimate, Ultimates} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";

import LightRays from "../LightRays.vue"
import Banner from "@/components/Banner.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import UltimateDescription from "@/components/snbWidget/ultimateDescription.vue";
import UltimateName from "@/components/snbWidget/ultimateName.vue";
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
const {ultimate} = useI18nReadName()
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
const ultimatesMap = Ultimates

let ultimatesData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['baseInfo', 'wishlist'] : 'baseInfo'
})
const i: Ref<Ultimate | null> = ref(null)

const hasDescription = computed(() => {
  const text = String(ultimate(props.id).description() || '').trim()
  return Boolean(text) && text !== '-' && !text.startsWith('snb.')
})

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null
  return wishlistStore.getMatchForItem(i.value.id) || wishlistStore.getMatchForMod(i.value.id)
})

const onReady = async () => {
  i.value = ultimatesMap[props.id] || null

  ultimatesData.value.icon = currentImageService.url({
    id: props.id,
    category: 'ultimates'
  })

  if (props.isWidget) {
    ultimatesData.value.panel = ['baseInfo', 'wishlist'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'ultimate', id: props.id });
    }, 200);
  } else {
    ultimatesData.value.panel = 'baseInfo';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'UltimateCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i.id">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ i?.rarity || '' ]} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="treasure-card-name card-name font-weight-bold w-66">
        <UltimateName :id="i.id"></UltimateName>
      </h1>
      <p class="card-id mb-1 mt-2">{{ i.id }}</p>

      <div class="card-chip d-flex ga-2 mt-3">
        <v-chip inline
                :to="`/codex/ultimates?type=${i.type}`"
                class="badge-flavor text-center text-black" v-if="i.type">{{ t(`codex.types.${i.type}`) }}
        </v-chip>
        <v-chip inline
                :to="`/codex/ultimates?type=${i.rarity}`"
                class="badge-flavor text-center text-black" v-if="i.rarity">{{ t(`codex.raritys.${i.rarity}`) }}
        </v-chip>
      </div>
      <div class="right-show-image pointer-events-none position-absolute w-50" v-if="isWidget">
        <v-img :src="ultimatesData.icon" class="treasure-mirror-image"></v-img>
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
          <UltimateDescription :id="i.id"></UltimateDescription>
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="ultimatesData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="baseInfo"
            v-if="i.chargeRequired">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.ship.baseInfo') }}
            </div>
          </template>
          <template v-slot:text>
            <v-row dense class="px-2">
              <v-col cols="12" v-if="i.chargeRequired">
                <v-text-field :value="i.chargeRequired" readonly hide-details variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ultimate.chargeRequired') || '充能需求' }}</p>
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
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/ultimate/${i.id}`)">
        {{ t('codex.ultimate.lookDetail') }}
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
