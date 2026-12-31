<script setup lang="ts">

import {useHead} from "@unhead/vue";
import {Materials} from "glow-prow-data";
import {computed,onMounted, Ref, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {useAppStore} from "~/stores/appStore";
import {useCalculatorStore} from "~/stores/calculatorStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useNoticeStore} from "~/stores/noticeStore";
import {useAuthStore} from "~/stores/userAccountStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useCodexDetailHotkeys} from "@/assets/sripts/codex_detail_hotkeys";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {rarity, storage, getAppUrl} from "@/assets/sripts/index";

import AffixContainerView from "@/components/AffixContainerView.vue";
import Banner from "@/components/Banner.vue";
import ByBluePrintWidget from "@/components/ByBluePrintWidget.vue";
import ByEventWidget from "@/components/ByEventWidget.vue";
import ByObtainableWidget from "@/components/ByObtainableWidget.vue";
import BySeasonWidget from "@/components/BySeasonCardWidget.vue";
import ByWorldEventWidget from "@/components/ByWorldEventWidget.vue";
import CodexItemStatsCard from "@/components/CodexItemStatsCard.vue";
import CollectionToggle from "@/components/CollectionToggle.vue";
import CommentWidget from "@/components/CommentWidget.vue";
import LikeWidget from "@/components/LikeWidget.vue";
import ShareWidget from "@/components/ShareWidget.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemMaterials from "@/components/snbWidget/itemMaterials.vue";
import ItemNameRarity from "@/components/snbWidget/itemNameRarity.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MaterialDescription from "@/components/snbWidget/materialDescription.vue";
import MaterialIconWidget from "@/components/snbWidget/materialIconWidget.vue";
import MaterialName from "@/components/snbWidget/materialName.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";
import Time from "@/components/Time.vue";
import TimeView from "@/components/TimeView.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const {t, messages} = useI18n(),
    route = useRoute(),
    appStore = useAppStore(),
    i18nReadName = useI18nReadName(),
    authStore = useAuthStore(),
    cdnStore = useCDNAssetsServiceStore(),
    calculatorStore = useCalculatorStore(),
    noticeStore = useNoticeStore(),
    wishlistStore = useWishlistStore(),
    materials = Materials,
    rarityColorConfig = rarity.color

const
    id = computed(() => (route.params.id as string) || ''),
    materialDetailData = computed(() => (id.value ? materials[id.value] : {})),
    wishlistMatch = computed(() => {
      if (!materialDetailData.value?.id) return null
      return wishlistStore.getMatchForItem(materialDetailData.value.id) || wishlistStore.getMatchForMod(materialDetailData.value.id)
    }),

    headTitle = computed(() => {
      if (!id.value || !materials[id.value]) return t(route.meta?.title as string || 'codex.material.title');
      const headData = i18nReadName.material(id.value);
      const headName = headData.name();
      return headName ? `${headName} - ${t(route.meta?.title as string || 'codex.material.title')}` : t(route.meta?.title as string || 'codex.material.title');
    }),

    headDescription = computed(() => {
      if (!id.value || !materials[id.value]) return '';
      const headData = i18nReadName.material(id.value);
      return (headData.description() as string) || '';
    });

useCodexDetailHotkeys({
  targetType: 'material',
  targetId: () => id.value,
  targetName: () => i18nReadName.material(id.value).name(),
  list: () => Object.keys(materials).map(key => ({id: key})),
})

useHead({
  title: headTitle,
  titleTemplate: `%s | ${t('name')}`,
  meta: computed(() => {
    if (!id.value || !materials[id.value]) return [];
    const headData = i18nReadName.material(id.value);
    const headName = headData.name();
    const desc = headData.description() || '';
    const imageUrl = cdnStore.currentService.image.url({
      id: id.value,
      category: 'materials'
    });

    return [
      {name: 'description', content: desc},
      {
        name: 'keywords', content: t(route.meta?.keywords as string || '', {
          keywords: Object.keys(messages.value).map(lang => {
            return headData.keysName.map((key: any) => i18nReadName.getValue(messages.value[lang], key)).filter((i: any) => i != null)
          }).concat([id.value]) + `,${t('home.meta.keywords')}`
        })
      },
      {property: 'og:type', content: 'website'},
      {property: 'og:title', content: `${headName} | ${t('name')}`},
      {property: 'og:description', content: desc},
      {property: 'og:image', content: imageUrl},
      {property: 'og:url', content: typeof window !== 'undefined' ? window.location.href : getAppUrl(route.fullPath || route.path)},
      {property: 'og:site_name', content: t('name')},
      {name: 'twitter:card', content: 'summary_large_image'},
      {name: 'twitter:title', content: `${headName} | ${t('name')}`},
      {name: 'twitter:description', content: desc},
      {name: 'twitter:image', content: imageUrl}
    ];
  })
})

onMounted(() => {
  if (typeof window !== 'undefined' && id.value) {
    onCodexHistory()
  }
})

const onCodexHistory = () => {
  const {id} = route.params;

  let name = 'codex.history'

  const d = storage.session.get(name)

  storage.session.set(name, {
    ...d?.data?.value || {},
    [id as string]: {
      id,
      category: 'material',
      time: new Date().getTime()
    }
  })
}

/**
 * 添加到量化
 */
const onAddCalculator = () => {
  if (materialDetailData.value && materialDetailData.value.id) {
    calculatorStore.addTarget(materialDetailData.value.id, 'material')
    noticeStore.success(t('calculator.addedSuccess'))
  }
}
</script>

<template>
  <v-breadcrumbs density="compact" class="ma-0 pa-0 bg-black">
    <v-container>
      <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item to="/codex">{{ t('codex.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item to="/codex/materials">{{ t('codex.materials.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item>{{ t('codex.material.title') }}</v-breadcrumbs-item>
    </v-container>
  </v-breadcrumbs>
  <v-divider opacity=".01"></v-divider>
  <div class="cosmetic-detail">
    <Banner class="cosmetic-detail-header">
      <v-container class="position-relative">
        <v-row class="mt-5">
          <v-col cols="8">
            <h1 class="text-amber text-h2 singe-line">
              <MaterialName :id="materialDetailData.id"></MaterialName>
            </h1>
            <p class="mt-2 mb-3">
              <v-icon icon="mdi-identifier"/>
              {{ materialDetailData.id || 'none' }}
            </p>

            <div class="mt-5 d-flex ga-2">
              <v-chip class="badge-flavor text-center tag-badge text-black" v-if="materialDetailData.effectType">
                {{ materialDetailData.effectType }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black" v-if="materialDetailData.damageType">
                {{ materialDetailData.damageType }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black" v-if="materialDetailData.category">
                {{ t(`codex.categorys.${materialDetailData.category}`) }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black"
                      v-if="materialDetailData.rarity">
                <v-badge dot inline :color="rarityColorConfig[materialDetailData.rarity]" class="mr-1"></v-badge>
                {{ t(`codex.raritys.${materialDetailData.rarity}`) }}
              </v-chip>
            </div>
          </v-col>
          <v-spacer></v-spacer>
          <v-col cols="auto">
            <div class="d-flex ga-2">
              <v-btn v-if="authStore.isLogin" border>
                <LikeWidget targetType="material"
                            :isShowCount="true"
                            :targetId="materialDetailData.id">
                  <template v-slot:activate>
                    <v-icon icon="mdi-thumb-up"></v-icon>
                  </template>
                  <template v-slot:unActivate>
                    <v-icon icon="mdi-thumb-up-outline"></v-icon>
                  </template>
                </LikeWidget>
              </v-btn>

              <v-btn border variant="flat" @click="onAddCalculator" :title="t('calculator.addTo')" v-tooltip:bottom="t('calculator.addTo')">
                <v-icon icon="mdi-chart-box-outline"></v-icon>
              </v-btn>

              <CollectionToggle target-type="material" :target-id="materialDetailData.id"></CollectionToggle>
              <ShareWidget type="material" :target-id="materialDetailData.id"/>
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
              <div>
                <ItemSlotBase size="130px" class="d-flex justify-center align-center">
                  <MaterialIconWidget
                      size="110"
                      :id="materialDetailData.id" :isOpenDetail="false" :isShowOpenDetail="false"></MaterialIconWidget>
                </ItemSlotBase>
              </div>
              <v-col>
                <MaterialDescription :id="materialDetailData.id"></MaterialDescription>
              </v-col>
            </v-row>
            <v-divider class="mt-10 mb-6"></v-divider>
            <v-row class="mb-5">
              <v-col cols="12" sm="12" lg="6" xl="6">
                <template v-if="appStore.isDebug">
                  {{ materialDetailData }}
                </template>
                <template v-if="materialDetailData.id">
                  <v-text-field :value="materialDetailData.id" readonly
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
                <WishlistMatchWidget :id="materialDetailData.id"></WishlistMatchWidget>
                <!-- 愿望清单栏目 E -->
              </v-col>
              <v-col cols="12">
                <ItemMaterials :data="materialDetailData">
                  <v-divider>{{ t('codex.item.materialsTitle') }}</v-divider>
                </ItemMaterials>
              </v-col>
            </v-row>

            <template v-if="materialDetailData.id">
              <div class="mt-10">
                <CommentWidget :id="materialDetailData.id" type="material" placeholder=""></CommentWidget>
              </div>
            </template>
          </v-col>
          <v-col cols="12" sm="12" md="4" lg="4" order="1" order-sm="2">
            <BySeasonWidget
                :data="materialDetailData.firstAppearingSeason"></BySeasonWidget>

            <AffixContainerView :offsetTop="80">
              <VerticalScrollList :force-draggable="false" :is-indicator="false" height="calc(100vh - 120px)">
                <!-- 愿望清单栏目 S -->
                <template v-if="wishlistMatch">
                  <p class="text-no-wrap font-weight-bold mb-2 mt-2 d-flex align-center ga-1 text-amber">
                    <v-icon icon="mdi-playlist-star" size="18"></v-icon>
                    <span>{{ t('setting.wishlist.title') }}</span>
                  </p>
                  <WishlistMatchWidget :id="materialDetailData.id"></WishlistMatchWidget>
                </template>
                <!-- 愿望清单栏目 E -->
                <template v-if="materialDetailData.blueprint">
                  <ByBluePrintWidget :data="materialDetailData"></ByBluePrintWidget>
                </template>
                <template v-if="materialDetailData.event">
                  <ByEventWidget :data="materialDetailData"></ByEventWidget>
                </template>
                <template v-if="materialDetailData.worldEvent">
                  <ByWorldEventWidget :data="materialDetailData"></ByWorldEventWidget>
                </template>
                <template v-if="materialDetailData.obtainable">
                  <ByObtainableWidget :data="materialDetailData" byType="item">
                    {{ t('codex.item.obtainable') }}
                  </ByObtainableWidget>
                </template>
                <template v-if="materialDetailData.faction">
                  <v-text-field
                      :value="t(`snb.factions.${materialDetailData.faction.id}.name`)"
                      readonly
                      hide-details
                      variant="underlined" density="compact">
                    <template v-slot:prepend-inner>
                      <ItemSlotBase size="25px" class="d-flex justify-center align-center mb-2" :padding="0">
                        <FactionIconWidget :name="materialDetailData.faction.id"
                                           size="25px"></FactionIconWidget>
                      </ItemSlotBase>
                    </template>
                    <template v-slot:append-inner>
                      <p class="text-no-wrap">{{ t('codex.item.faction') }}</p>
                    </template>
                  </v-text-field>
                </template>

                <template v-if="materialDetailData.rarity">
                  <v-text-field readonly
                                hide-details
                                variant="underlined" density="compact">
                    <template v-slot:prepend>
                      <v-badge dot inline :color="rarityColorConfig[materialDetailData.rarity]" class="ma-1 pt-0"></v-badge>
                    </template>
                    <template v-slot:prepend-inner>
                      <ItemNameRarity :id="materialDetailData.id">
                        <router-link :to="`/codex/materials?rarity=${materialDetailData.rarity}`" class="text-no-wrap">
                          {{ t(`codex.raritys.${materialDetailData.rarity}`) || 'none' }}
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
                              v-if="materialDetailData.dateAdded"
                              variant="underlined" density="compact">
                  <template v-slot:prepend-inner>
                    <TimeView :time="materialDetailData.dateAdded" class="singe-line">
                    </TimeView>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ship.dateAdded') }}</p>
                  </template>
                </v-text-field>
                <v-text-field readonly
                              hide-details
                              v-if="materialDetailData.lastUpdated"
                              variant="underlined" density="compact">
                  <template v-slot:prepend-inner>
                    <TimeView :time="materialDetailData.lastUpdated" class="singe-line">
                    </TimeView>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ship.lastUpdated') }}</p>
                  </template>
                </v-text-field>

                <CodexItemStatsCard v-if="id" target-type="material" :target-id="id" class="mt-4"></CodexItemStatsCard>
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

    .cosmetic-detail-header-img {
      position: absolute;
      right: 20px;
      bottom: -120px;
      width: 300px;
      min-height: 300px;
    }
  }

  .raw-list {
    list-style-type: none !important;
  }
}
</style>
