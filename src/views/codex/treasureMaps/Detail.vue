<script setup lang="ts">
import {useHead} from "@unhead/vue";
import {TreasureMap, TreasureMaps} from "glow-prow-data";
import {computed, onMounted, Ref, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import {useAppStore} from "~/stores/appStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useAuthStore} from "~/stores/userAccountStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useCodexDetailHotkeys} from "@/assets/sripts/codex_detail_hotkeys";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {rarity, storage, getAppUrl} from "@/assets/sripts/index";

import AffixContainerView from "@/components/AffixContainerView.vue";
import Banner from "@/components/Banner.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import BySeasonWidget from "@/components/BySeasonCardWidget.vue";
import CodexItemStatsCard from "@/components/CodexItemStatsCard.vue";
import CollectionToggle from "@/components/CollectionToggle.vue";
import CommentWidget from "@/components/CommentWidget.vue";
import ImageMagnifyingGlass from "@/components/ImageMagnifyingGlass.vue";
import LikeWidget from "@/components/LikeWidget.vue";
import ShareWidget from "@/components/ShareWidget.vue";
import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";
import ItemContentWidget from "@/components/snbWidget/itemContentWidget.vue";
import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import ItemNameRarity from "@/components/snbWidget/itemNameRarity.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import TreasureMapIconWidget from "@/components/snbWidget/treasureMapIconWidget.vue";
import TreasureMapName from "@/components/snbWidget/treasureMapName.vue";
import TreasureMapSameArea from "@/components/snbWidget/treasureMapSameArea.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";
import Time from "@/components/Time.vue";
import TimeView from "@/components/TimeView.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const {t, te, messages} = useI18n(),
    router = useRouter(),
    route = useRoute(),
    appStore = useAppStore(),
    i18nReadName = useI18nReadName(),
    authStore = useAuthStore(),
    cdnStore = useCDNAssetsServiceStore(),
    wishlistStore = useWishlistStore(),
    maps = TreasureMaps as Record<string, any>,
    rarityColorConfig = rarity.color;

const id = computed(() => {
  const paramId = route.params.id;
  return Array.isArray(paramId) ? paramId[0] : paramId;
});

const mapDetailData = computed(() => {
  if (!id.value) return {};
  return maps[id.value] || {};
});

const wishlistMatch = computed(() => {
  if (!mapDetailData.value?.id) return null
  return wishlistStore.getMatchForItem(mapDetailData.value.id) || wishlistStore.getMatchForMod(mapDetailData.value.id)
});

const isTreasureMapDescription = computed(() => {
  if (!mapDetailData.value?.id) return false;
  return te(`snb.treasureMaps.${mapDetailData.value.id}.description`);
});

const isTreasureMapTypeDescription = computed(() => {
  if (!mapDetailData.value?.category) return false;
  return te(`codex.treasureMap.descriptions.${mapDetailData.value.category}`);
});

const headData = computed(() => {
  if (!id.value) return null;
  return i18nReadName.treasureMap(id.value);
});

const headName = computed(() => {
  if (!headData.value) return '';
  return headData.value.name(mapDetailData.value?.category) || '';
});

const headDescription = computed(() => {
  if (!headData.value) return '';
  return headData.value.description() || '';
});

useCodexDetailHotkeys({
  targetType: 'treasureMap',
  targetId: () => mapDetailData.value?.id || id.value || '',
  targetName: () => headName.value,
  list: () => Object.keys(maps).map(key => ({id: key})),
})

const imageUrl = computed(() => {
  if (!id.value) return '';
  const mapCat = mapDetailData.value?.category
      ? (mapDetailData.value.category === 'legend' ? 'treasureMaps/legendary' : `treasureMaps/${mapDetailData.value.category}`)
      : 'AUTO_treasureMaps';
  return cdnStore.currentService.image.url({
    id: id.value,
    category: mapCat
  });
});

useHead(() => {
  const currentName = headName.value;
  const currentDesc = headDescription.value;
  const currentId = id.value || '';
  const currentImg = imageUrl.value;

  const titleText = currentName
      ? `${currentName} - ${t(route.meta.title as string || 'codex.treasureMap.title')}`
      : t(route.meta.title as string || 'codex.treasureMap.title');

  return {
    title: titleText,
    titleTemplate: `%s | ${t('name')}`,
    meta: [
      {name: 'description', content: currentDesc},
      {
        name: 'keywords',
        content: t(route.meta.keywords as string || 'codex.treasureMap.meta.keywords', {
          keywords: Object.keys(messages.value).map(lang => {
            return headData.value?.keysName?.map((key: any) => i18nReadName.getValue(messages.value[lang], key)).filter((i: any) => i != null) || [];
          }).concat([currentId]) + `,${t('home.meta.keywords')}`
        })
      },
      {property: 'og:type', content: 'website'},
      {property: 'og:title', content: `${currentName || titleText} | ${t('name')}`},
      {property: 'og:description', content: currentDesc},
      {property: 'og:image', content: currentImg},
      {property: 'og:url', content: typeof window !== 'undefined' ? window.location.href : getAppUrl(route.fullPath || route.path)},
      {property: 'og:site_name', content: t('name')},
      {name: 'twitter:card', content: 'summary_large_image'},
      {name: 'twitter:title', content: `${currentName || titleText} | ${t('name')}`},
      {name: 'twitter:description', content: currentDesc},
      {name: 'twitter:image', content: currentImg}
    ]
  };
});

onMounted(() => {
  if (!id.value) {
    router.push('/codex/treasureMaps');
    return;
  }
  if (!maps[id.value]) {
    router.push({name: 'NotFound'});
    return;
  }
  onCodexHistory();
});

const onCodexHistory = () => {
  if (typeof window === 'undefined' || !id.value) return;
  let name = 'codex.history';
  const d = storage.session.get(name);
  storage.session.set(name, {
    ...d?.data?.value || {},
    [id.value]: {
      id: id.value,
      category: 'treasureMap',
      time: new Date().getTime()
    }
  });
};
</script>

<template>
  <v-breadcrumbs density="compact" class="ma-0 pa-0 bg-black">
    <v-container>
      <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item to="/codex">{{ t('codex.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item to="/codex/treasureMaps">{{ t('codex.treasureMaps.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item>{{ t('codex.treasureMap.title') }}</v-breadcrumbs-item>
    </v-container>
  </v-breadcrumbs>
  <v-divider opacity=".01"></v-divider>
  <div class="cosmetic-detail">
    <Banner class="cosmetic-detail-header">
      <v-container class="position-relative">
        <v-row class="mt-5">
          <v-col cols="8">
            <h1 class="text-amber text-h2 singe-line">
              <TreasureMapName :data="mapDetailData"></TreasureMapName>
            </h1>
            <p class="mt-2 mb-3">
              <v-icon icon="mdi-identifier"/>
              {{ mapDetailData.id || 'none' }}
            </p>

            <div class="mt-5 d-flex ga-2">
              <v-chip class="badge-flavor text-center tag-badge text-black"
                      v-if="mapDetailData.type">{{ t(`codex.types.${mapDetailData.type}`) }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black"
                      v-if="mapDetailData.category">{{ t(`codex.treasureMap.categorys.${mapDetailData.category}`) }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black"
                      v-if="mapDetailData.rarity">{{ t(`codex.raritys.${mapDetailData.rarity}`) }}
              </v-chip>
            </div>
          </v-col>
          <v-spacer></v-spacer>
          <v-col cols="auto">
            <div class="d-flex ga-2">
              <v-btn v-if="authStore.isLogin" border>
                <LikeWidget targetType="treasureMap"
                            :isShowCount="true"
                            :targetId="mapDetailData.id">
                  <template v-slot:activate>
                    <v-icon icon="mdi-thumb-up"></v-icon>
                  </template>
                  <template v-slot:unActivate>
                    <v-icon icon="mdi-thumb-up-outline"></v-icon>
                  </template>
                </LikeWidget>
              </v-btn>

              <CollectionToggle target-type="treasureMap" :target-id="mapDetailData.id"></CollectionToggle>
              <ShareWidget type="treasureMap" :target-id="mapDetailData.id" />
            </div>
          </v-col>
        </v-row>
      </v-container>
    </Banner>
    <div class="background-flavor">
      <v-container>
        <v-row>
          <v-col cols="12" sm="12" md="8" lg="8" order="2" order-sm="1">
            <v-row>
              <v-col cols="auto">
                <ItemSlotBase size="130px">
                  <TreasureMapIconWidget :id="mapDetailData.id" :isOpenDetail="false" :isShowOpenDetail="false"></TreasureMapIconWidget>
                </ItemSlotBase>
              </v-col>
              <v-col>
                <template v-if="isTreasureMapDescription">
                  <p>{{ t(`snb.treasureMaps.${mapDetailData.id}.description`) }}</p>
                </template>
                <template v-if="isTreasureMapTypeDescription">
                  <p class="mt-3">{{ t(`codex.treasureMap.descriptions.${mapDetailData.category}`) }}</p>
                </template>
              </v-col>
              <v-col cols="12">
                <ImageMagnifyingGlass
                    :scale="1.3"
                    position="top-right">
                  <TreasureMapIconWidget
                      class="w-100 rounded-lg img-wrap pa-lg-10 pa-5"
                      :padding="4"
                      :id="mapDetailData.id"
                      :is-show-tooltip="false"
                      :is-open-detail="false"
                      :is-show-open-detail="false"></TreasureMapIconWidget>
                </ImageMagnifyingGlass>
              </v-col>
            </v-row>
            <v-divider class="mt-10 mb-6"></v-divider>

            <v-row class="mb-5">
              <v-col cols="12" sm="12" lg="6" xl="6">
                <template v-if="appStore.isDebug">
                  {{ mapDetailData }}
                </template>
                <template v-if="mapDetailData.id">
                  <v-text-field :value="mapDetailData.id" readonly
                                hide-details
                                variant="underlined" density="compact">
                    <template v-slot:append-inner>
                      <p class="text-no-wrap">ID</p>
                    </template>
                  </v-text-field>
                </template>
              </v-col>
              <v-col cols="12" lg="12" sm="12" xl="12" v-if="wishlistMatch">
                <!-- 愿望清单栏目 S -->
                <v-divider>
                  {{ t('setting.wishlist.title') }}
                </v-divider>
                <WishlistMatchWidget :id="mapDetailData.id"></WishlistMatchWidget>
                <!-- 愿望清单栏目 E -->
              </v-col>
              <v-col cols="12">
                <v-divider>{{ t('codex.treasureMap.treasureMapSameArea') }}</v-divider>
                <TreasureMapSameArea :data="mapDetailData"></TreasureMapSameArea>
              </v-col>
            </v-row>

            <template v-if="mapDetailData.id">
              <div class="mt-10">
                <CommentWidget :id="mapDetailData.id" type="treasureMap" placeholder=""></CommentWidget>
              </div>
            </template>
          </v-col>
          <v-col cols="12" sm="12" md="4" lg="4" order="1" order-sm="2">
            <BySeasonWidget :data="mapDetailData"></BySeasonWidget>

            <AffixContainerView :offsetTop="80">
              <VerticalScrollList :force-draggable="false" :is-indicator="false" height="calc(100vh - 120px)">
                <!-- 愿望清单栏目 S -->
                <template v-if="wishlistMatch">
                  <p class="text-no-wrap font-weight-bold mb-2 mt-2 d-flex align-center ga-1 text-amber">
                    <v-icon icon="mdi-playlist-star" size="18"></v-icon>
                    <span>{{ t('setting.wishlist.title') }}</span>
                  </p>
                  <WishlistMatchWidget :id="mapDetailData.id"></WishlistMatchWidget>
                </template>
                <!-- 愿望清单栏目 E -->

                <ByObtainableWidget :data="mapDetailData" byType="treasureMap">
                  {{ t('codex.item.obtainable') }}
                </ByObtainableWidget>

                <template v-if="mapDetailData.rarity">
                  <v-text-field readonly
                                hide-details
                                variant="underlined" density="compact">
                    <template v-slot:prepend>
                      <v-badge dot inline :color="rarityColorConfig[mapDetailData.rarity]" class="ma-1 pt-0"></v-badge>
                    </template>
                    <template v-slot:prepend-inner>
                      <ItemNameRarity :id="mapDetailData.id">
                        <router-link :to="`/codex/item/rarity/${mapDetailData.rarity}`" class="text-no-wrap">
                          {{ t(`codex.raritys.${mapDetailData.rarity}`) || 'none' }}
                        </router-link>
                      </ItemNameRarity>
                    </template>
                    <template v-slot:append-inner>
                      <p class="text-no-wrap">{{ t('codex.item.rarity') }}</p>
                    </template>
                  </v-text-field>
                </template>

                <v-text-field readonly
                              hide-details
                              v-if="mapDetailData.dateAdded"
                              variant="underlined" density="compact">
                  <template v-slot:prepend-inner>
                    <TimeView :time="mapDetailData.dateAdded" class="singe-line">
                    </TimeView>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ship.dateAdded') }}</p>
                  </template>
                </v-text-field>
                <v-text-field readonly
                              hide-
                              v-if="mapDetailData.lastUpdated"
                              variant="underlined" density="compact">
                  <template v-slot:prepend-inner>
                    <TimeView :time="mapDetailData.lastUpdated" class="singe-line">
                    </TimeView>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ship.lastUpdated') }}</p>
                  </template>
                </v-text-field>

                <CodexItemStatsCard v-if="mapDetailData?.id || id" target-type="treasureMap" :target-id="mapDetailData?.id || id" class="mt-4"></CodexItemStatsCard>
              </VerticalScrollList>
            </AffixContainerView>
          </v-col>
        </v-row>
      </v-container>
    </div>
  </div>
</template>

<style scoped lang="less">
.cosmetic-detail {
  .cosmetic-detail-header {
    background-color: #000;
    position: relative;
    padding-bottom: 40px;
    min-height: 320px;
  }

  .raw-list {
    list-style-type: none !important;
  }
}
</style>
