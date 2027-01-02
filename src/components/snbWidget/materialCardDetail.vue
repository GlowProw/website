<script setup lang="ts">
import {Material, Materials} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";

import Banner from "@/components/Banner.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import LightRays from "@/components/LightRays.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemMaterials from "@/components/snbWidget/itemMaterials.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MaterialDescription from "@/components/snbWidget/materialDescription.vue";
import MaterialName from "@/components/snbWidget/materialName.vue";
import MaterialNameRarity from "@/components/snbWidget/materialNameRarity.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowOpenDetail?: boolean,
  isShowDescription?: boolean,
  isWidget?: boolean,
}>(), {
  id: 'iron_ore',
  isShowOpenDetail: true,
  isShowDescription: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const {material} = useI18nReadName()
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
const materials = Materials

const materialsCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['materials', 'wishlist', 'obtainable'] : 'materials'
})
const i: Ref<Material | null> = ref(null)

const hasDescription = computed(() => {
  const text = String(material(props.id).description() || '').trim()
  return Boolean(text) && !text.startsWith('snb.')
})

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null
  return wishlistStore.getMatchForItem(i.value.id) || wishlistStore.getMatchForMod(i.value.id)
})

const onReady = async () => {
  i.value = (materials as any)[props.id] || null

  materialsCardData.value.icon = currentImageService.url({
    id: props.id,
    category: 'materials'
  })

  if (props.isWidget) {
    materialsCardData.value.panel = ['materials', 'wishlist', 'obtainable']
    setTimeout(() => {
      notifyWidgetReady({ category: 'material', id: props.id })
    }, 200)
  } else {
    materialsCardData.value.panel = 'materials'
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'MaterialCardDetail'
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i && i.id">
    <Banner class="demo-reel-header pa-10"
         :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ (materials as any)[i.id]?.rarity || '' ]} h s l) 10%, #000)`">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="material-card-name font-weight-bold w-66">
        <ItemSlotBase size="28px" class="mb-2" :padding="0" v-if="i.faction">
          <FactionIconWidget class="d-inline-flex" :name="i.faction.id" v-if="i.faction"></FactionIconWidget>
        </ItemSlotBase>
        <MaterialNameRarity :id="i.id">
          <MaterialName :id="i.id"></MaterialName>
        </MaterialNameRarity>
      </h1>
      <p class="mb-1 mt-2">{{ i.id }}</p>

      <div class="d-flex ga-2 mt-3">
        <v-chip inline
                :to="`/codex/materials?category=${i.category}`"
                class="badge-flavor text-center text-black" v-if="i.category">
          {{ t(`codex.categorys.${i.category}`) }}
        </v-chip>
        <v-chip class="badge-flavor text-center tag-badge text-black"
                :to="`/codex/materials?rarity=${i.rarity}`"
                v-if="i.rarity">{{ t(`codex.raritys.${i.rarity}`) }}
        </v-chip>
      </div>
      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="materialsCardData.icon" class="material-mirror-image"></v-img>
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
          <MaterialDescription :id="props.id"></MaterialDescription>
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="materialsCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="materials"
            v-if="i.required">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.item.materialsTitle') }}
            </div>
          </template>
          <template v-slot:text>
            <ItemMaterials :data="(i as any)" :is-title="false" :is-raw-materials="false"></ItemMaterials>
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
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/material/${i.id}`)">
        {{ t('codex.material.lookDetail') }}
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
  transform: scaleX(-1)
}

.material-card-name {
  line-height: 1.2 !important;
}
</style>
