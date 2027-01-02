<script setup lang="ts">
import {Modifications} from "glow-prow-data";
import {computed, inject, onMounted, ref, type Ref, watch} from "vue";
import {useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";

import Banner from "@/components/Banner.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import ModDescription from "@/components/snbWidget/modDescription.vue";
import ModName from "@/components/snbWidget/modName.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(defineProps<{
  id: string,
  isShowDescription?: boolean,
  isShowOpenDetail?: boolean,
  isWidget?: boolean,
}>(), {
  id: 'dhow',
  isShowDescription: true,
  isShowOpenDetail: true,
  isWidget: false,
})

const {t} = useI18nUtils()
const {modification} = useI18nReadName()
const router = useRouter()
const {currentService: currentImageService} = useCDNAssetsServiceStore()
const wishlistStore = useWishlistStore()

// 注入外层提示框固定上下文
const cardTooltipContext = inject<{
  isPinned: Ref<boolean>;
  togglePin: () => void;
  setPinned: (val: boolean) => void;
} | null>('itemCardTooltipContext', null);

const modifications = Modifications
const i = ref<any>(null)
const modsData = ref<any>({
  icon: '',
  panel: props.isWidget ? ['wishlist'] : 'wishlist'
})

const wishlistMatch = computed(() => {
  if (!i.value?.id) return null
  return wishlistStore.getMatchForMod(i.value.id) || wishlistStore.getMatchForItem(i.value.id)
})

const hasDescription = computed(() => {
  const text = String(modification(props.id).description() || '').trim()
  return Boolean(text) && !text.startsWith('snb.')
})

const onReady = async () => {
  i.value = modifications[props.id] || {}

  modsData.value.icon = currentImageService.url({
    id: props.id,
    category: 'modifications'
  });

  if (props.isWidget) {
    modsData.value.panel = ['wishlist'];
    setTimeout(() => {
      notifyWidgetReady({ category: 'modifications', id: props.id });
    }, 200);
  } else {
    modsData.value.panel = 'wishlist';
  }
}

watch(() => props.id, () => {
  onReady()
})

onMounted(() => {
  onReady()
})

defineOptions({
  name: "ModCardDetail"
})
</script>

<template>
  <v-card class="demo-reel bg-black" :class="{'demo-reel--widget': isWidget}" flat :border="!isWidget" v-if="i">
    <Banner class="demo-reel-header pa-10">
      <h1 class="font-weight-bold">
        <ModName v-if="i?.id" :id="i.id" :grade="i.grade"></ModName>
      </h1>
      <p class="mb-1">{{ props.id }}</p>

      <v-img :src="modsData.icon" class="prohibit-drag right-show-image position-absolute w-33"  v-if="isWidget"></v-img>
    </Banner>
    <div :class="{'demo-reel-content': !isWidget}" class="background-flavor overflow-auto pt-6">
      <template v-if="isShowDescription">
        <div class="mb-5 px-6" v-if="$slots.description">
          <slot name="description"></slot>
        </div>
        <div class="mb-5 px-6 description" v-else-if="i && i.id && hasDescription">
          <ModDescription :id="props.id" :grade="i.grade" :variants="i.variants"></ModDescription>
        </div>
      </template>

      <v-expansion-panels flat class="mt-5" v-model="modsData.panel" :multiple="isWidget" static eager>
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
      <BtnWidget hotkey-action="openItemDetail" @action-complete="router.push(`/codex/modification/${props.id}`)">
        {{ t('codex.modifications.lookDetail') }}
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

.description {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
