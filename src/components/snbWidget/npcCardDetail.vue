<script setup lang="ts">
import {Npc, Npcs} from "glow-prow-data";
import {computed, inject, onMounted, type Ref, ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {rarity} from "@/assets/sripts/index";

import Banner from "@/components/Banner.vue";
import LightRays from "@/components/LightRays.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import MapLocationName from "@/components/snbWidget/mapLocationName.vue";
import NpcName from "@/components/snbWidget/npcName.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id?: string,
  data?: Npc,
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
const cdnStore = useCDNAssetsServiceStore()
const {currentService: currentImageService} = cdnStore

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const rarityColorConfig = rarity.color
const npcs = Npcs
const npcDictionaries = {
  "vendor": ['vendor-rempahWarrior', 'vendor-overseasSmuggler'],
  "trader": ['rempahTrader', 'rogueTrader'],
  "cache": ['warehouse', 'cache'],
  "theHelm": ['managerOfLePontMuet', 'helmLiaison']
}

const npcsCardData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['locations'] : 'locations'
})
const i: Ref<Npc | null> = ref(null)

const onReady = async () => {
  i.value = (npcs as any)[props?.data?.key || props?.id || ''] || null

  if (i.value) {
    npcsCardData.value.icon = currentImageService.url({
      'glow-prow':{
        id: i.value.id,
        category: 'npcs',
      },
      'glow-prow-zh-cn': {
        id: i.value.id,
        category: 'npcs',
      },
      'local-test': {
        id: i.value.id,
        category: 'npcs',
      },
    })
  }

  if (props.isWidget) {
    npcsCardData.value.panel = ['locations'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'npc', id: props?.data?.key || props?.id || '' });
    }, 200);
  } else {
    npcsCardData.value.panel = 'locations';
  }
}

// 切换图片服务后重新解析图标地址
watch(() => cdnStore.selectedService, () => {
  onReady()
})

watch(() => props.id, () => {
  onReady()
})

watch(() => props.data, () => {
  onReady()
}, {deep: true})

onMounted(() => {
  onReady()
})

defineOptions({
  name: 'NpcCardDetail'
})
</script>

<template>
  <v-card :border="!isWidget" class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat v-if="i && i.id">
    <Banner :style="`background-color: color-mix(in srgb, hsl(from ${rarityColorConfig[ (npcs as any)[i.id]?.rarity || '' ]} h s l) 10%, #000)`"
         class="demo-reel-header pa-10">
      <div class="v-skeleton-loader__bone v-skeleton-loader__image opacity-30 position-absolute left-0 top-0 w-100 h-100"></div>

      <h1 class="material-card-name font-weight-bold w-66">
        <NpcName :data="i"></NpcName>
      </h1>
      <p class="mb-1 mt-2">{{ i.id }}</p>

      <div class="d-flex ga-2 mt-3" v-if="(npcs as any)[i.id]">
        <v-chip inline class="badge-flavor text-center text-black" v-if="i.type">
          {{ t(`codex.npc.types.${i.type}`) || i.type }}
        </v-chip>
        <template v-for="cat in ((npcs as any)[i.id].category || [])" :key="cat">
          <v-chip inline
                  class="badge-flavor text-center text-black"
                  v-if="(npcDictionaries as any)['job'] && !(npcDictionaries as any)['job'].includes(cat)">
            {{ t(`codex.npc.categorys.${cat}`) || t(`codex.types.${cat}`) || cat }}
          </v-chip>
        </template>
      </div>

      <div class="right-show-image pointer-events-none position-absolute w-33" v-if="isWidget">
        <v-img :src="npcsCardData.icon" class="npc-mirror-image"></v-img>
      </div>

      <template v-if="(i as any).rarity">
        <LightRays
            :distortion="0"
            :follow-mouse="false"
            :light-spread="10"
            :mouse-influence="0"
            :noise-amount="0"
            :ray-length="10"
            :rays-color="rarityColorConfig[(i as any).rarity]"
            :rays-speed="2"
            class="w-100 h-100 pointer-events-none position-absolute top-0 right-0"
            quality="low"
            rays-origin="top-right"
        />
      </template>
    </Banner>
    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6" v-if="i.location && i.location.length">
      <v-expansion-panels flat class="mt-5" v-model="npcsCardData.panel" :multiple="isWidget" static eager>
        <v-expansion-panel
            class="bg-transparent"
            color="transparent"
            tile
            static
            value="locations">
          <template v-slot:title>
            <div class="title-long-flavor bg-black">
              {{ t('codex.npc.locations') }}
            </div>
          </template>
          <template v-slot:text>
            <div class="d-flex flex-wrap ga-2">
              <v-chip
                  v-for="loc in i.location"
                  :key="loc"
                  :to="`/codex/mapLocations/${loc}`">
                <MapLocationName :id="loc"></MapLocationName>
              </v-chip>
            </div>
          </template>
        </v-expansion-panel>
      </v-expansion-panels>
    </div>
    <v-divider v-if="isShowOpenDetail" opacity=".06"></v-divider>
    <v-card-actions class="demo-reel-content px-10 py-5 overflow-auto d-flex align-center" v-if="isShowOpenDetail">
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/npc/${i.key}`)">
        {{ t('codex.npc.lookDetail') }}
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

<style lang="less" scoped>
@import "@/assets/styles/demo-reel";

.npc-mirror-image {
  position: absolute;
  right: 0;
  transform: scaleX(-1);
  width: 80px;
}
</style>
