<script setup lang="ts">

import {useHead} from "@unhead/vue";
import {Ultimates} from "glow-prow-data";
import {computed, onMounted, type Ref, ref} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useAuthStore} from "~/stores/userAccountStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {storage, getAppUrl} from "@/assets/sripts";
import {useCodexDetailHotkeys} from "@/assets/sripts/codex_detail_hotkeys";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";

import AffixContainerView from "@/components/AffixContainerView.vue";
import Banner from "@/components/Banner.vue";
import BySeasonWidget from "@/components/BySeasonCardWidget.vue";
import CodexItemStatsCard from "@/components/CodexItemStatsCard.vue";
import CollectionToggle from "@/components/CollectionToggle.vue";
import CommentWidget from "@/components/CommentWidget.vue";
import LikeWidget from "@/components/LikeWidget.vue";
import ShareWidget from "@/components/ShareWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import UltimateDescription from "@/components/snbWidget/ultimateDescription.vue";
import UltimateIconWidget from "@/components/snbWidget/ultimateIconWidget.vue";
import UltimateName from "@/components/snbWidget/ultimateName.vue";
import WishlistMatchWidget from "@/components/snbWidget/wishlistMatchWidget.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const
    {t, messages} = useI18n(),
    i18nReadName = useI18nReadName(),
    router = useRouter(),
    route = useRoute(),
    authStore = useAuthStore(),
    cdnStore = useCDNAssetsServiceStore(),
    wishlistStore = useWishlistStore();

const
    id = computed(() => (Array.isArray(route.params.id) ? route.params.id[0] : route.params.id) || 'hunter'),
    ultimateDetailData = computed(() => Ultimates[id.value] || Ultimates['hunter']),
    wishlistMatch = computed(() => {
      if (!ultimateDetailData.value?.id) return null
      return wishlistStore.getMatchForItem(ultimateDetailData.value.id) || wishlistStore.getMatchForMod(ultimateDetailData.value.id)
    }),
    ultimateDetailPageData = computed(() => ({
      img: '',
      loading: false
    })),

    headTitle = computed(() => {
      if (!id.value || !Ultimates[id.value]) return t(route.meta?.title as string || 'codex.ultimate.title');
      const headData = i18nReadName.ultimate(id.value);
      const headName = headData.name();
      return headName ? `${headName} - ${t(route.meta?.title as string || 'codex.ultimate.title')}` : t(route.meta?.title as string || 'codex.ultimate.title');
    }),

    headDescription = computed(() => {
      if (!id.value || !Ultimates[id.value]) return '';
      const headData = i18nReadName.ultimate(id.value);
      return (headData.description() as string) || '';
    });

useCodexDetailHotkeys({
  targetType: 'ultimate',
  targetId: () => id.value,
  targetName: () => i18nReadName.ultimate(id.value).name(),
  list: () => Object.keys(Ultimates).map(key => ({id: key})),
})

useHead({
  title: headTitle,
  titleTemplate: `%s | ${t('name')}`,
  meta: computed(() => {
    if (!id.value || !Ultimates[id.value]) return [];
    const headData = i18nReadName.ultimate(id.value);
    const headName = headData.name();
    const desc = headData.description() || '';
    const imageUrl = cdnStore.currentService.image.url({
      id: id.value,
      category: 'ultimates'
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
    onUltimateHistory(id.value)
    onCodexHistory(id.value)
  }
})

const onCodexHistory = (id: string) => {
  let name = 'codex.history'

  const d = storage.session.get(name)

  storage.session.set(name, {
    ...d?.data?.value || {},
    [id]: {
      id,
      category: 'ultimate',
      time: new Date().getTime()
    }
  })
}

const onUltimateHistory = (id: string) => {
  let name = 'codex.history'

  const d = storage.session.get(name)

  storage.session.set(name, {
    ...d?.data?.value || {},
    [id]: {
      id,
      type: 'ultimate',
      time: new Date().getTime()
    }
  })
}
</script>

<template>
  <v-breadcrumbs density="compact" class="ma-0 pa-0 bg-black">
    <v-container>
      <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item to="/codex">{{ t('codex.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item to="/codex/ultimates">{{ t('codex.ultimates.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item>{{ t('codex.ultimate.title') }}</v-breadcrumbs-item>
    </v-container>
  </v-breadcrumbs>
  <v-divider opacity=".01"></v-divider>

  <div class="ultimates-detail" v-if="ultimateDetailData.id && !ultimateDetailPageData.loading">
    <Banner class="ultimates-detail-header">
      <v-container class="position-relative">
        <v-row class="mt-5">
          <v-col>
            <h1 class="text-amber text-h2">
              <UltimateName :id="ultimateDetailData.id"></UltimateName>
            </h1>
            <p class="mt-2 mb-3">
              <v-icon icon="mdi-identifier"/>
              {{ ultimateDetailData.id || 'none' }}
            </p>

            <v-chip class="badge-flavor text-center tag-badge text-black" v-if="ultimateDetailData.rarity">{{ t(`codex.raritys.${ultimateDetailData.rarity}`) }}</v-chip>
          </v-col>
          <v-spacer></v-spacer>
          <v-col cols="auto">
            <v-btn>
              <LikeWidget v-if="authStore.isLogin"
                          targetType="ultimate"
                          :isShowCount="true"
                          :targetId="ultimateDetailData.id">
                <template v-slot:activate>
                  <v-icon icon="mdi-thumb-up"></v-icon>
                </template>
                <template v-slot:unActivate>
                  <v-icon icon="mdi-thumb-up-outline"></v-icon>
                </template>
              </LikeWidget>
            </v-btn>
            <CollectionToggle target-type="ultimate" :target-id="ultimateDetailData.id"></CollectionToggle>
            <ShareWidget type="ultimate" :target-id="ultimateDetailData.id" />
          </v-col>
        </v-row>
      </v-container>
    </Banner>
    <div class="background-flavor">
      <v-container>
        <v-row>
          <v-col cols="12" sm="12" md="8" lg="8" order="2" order-sm="1">

            <v-row>
              <ItemSlotBase size="150px" class="mr-3">
                <UltimateIconWidget :id="ultimateDetailData.id" class="pa-2"
                                    :is-click-open-detail="false"
                                    :isShowOpenDetail="false"
                                    :isShowDescription="false"></UltimateIconWidget>
              </ItemSlotBase>
              <v-col>
                <p class="text-pre-wrap mb-4">
                  <UltimateDescription :id="ultimateDetailData.id"></UltimateDescription>
                </p>
              </v-col>
            </v-row>
            <v-divider class="mt-10 mb-6"></v-divider>

            <v-row>
              <v-col cols="12" sm="12" lg="6" xl="6">
                <template v-if="ultimateDetailData.id">
                  <v-text-field :value="ultimateDetailData.id" readonly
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
                <WishlistMatchWidget :id="ultimateDetailData.id"></WishlistMatchWidget>
                <!-- 愿望清单栏目 E -->
              </v-col>
            </v-row>

            <template v-if="ultimateDetailData.id">
              <div class="mt-10">
                <CommentWidget :id="ultimateDetailData.id" type="ultimate" placeholder=""></CommentWidget>
              </div>
            </template>
          </v-col>
          <v-col cols="12" sm="12" md="4" lg="4" order="1" order-sm="2">
            <BySeasonWidget
                :data="ultimateDetailData"></BySeasonWidget>

            <AffixContainerView :offsetTop="80">
              <VerticalScrollList :force-draggable="false" :is-indicator="false" height="calc(100vh - 120px)">
                <!-- 愿望清单栏目 S -->
                <template v-if="wishlistMatch">
                  <p class="text-no-wrap font-weight-bold mb-2 mt-2 d-flex align-center ga-1 text-amber">
                    <v-icon icon="mdi-playlist-star" size="18"></v-icon>
                    <span>{{ t('setting.wishlist.title') }}</span>
                  </p>
                  <WishlistMatchWidget :id="ultimateDetailData.id"></WishlistMatchWidget>
                </template>
                <!-- 愿望清单栏目 E -->

                <v-text-field :value="ultimateDetailData.chargeRequired" readonly
                              hide-details
                              variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ultimates.chargeRequired') }}</p>
                  </template>
                </v-text-field>

                <v-text-field :value="ultimateDetailData.dateAdded" readonly
                              hide-details
                              variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ultimates.dateAdded') }}</p>
                  </template>
                </v-text-field>
                <v-text-field :value="ultimateDetailData.lastUpdated" readonly
                              hide-details
                              variant="underlined" density="compact">
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ultimates.lastUpdated') }}</p>
                  </template>
                </v-text-field>

                <CodexItemStatsCard v-if="id" target-type="ultimate" :target-id="id" class="mt-4"></CodexItemStatsCard>
              </VerticalScrollList>
            </AffixContainerView>
          </v-col>
        </v-row>
      </v-container>
    </div>
  </div>

</template>

<style scoped lang="less">
.ultimates-detail {
  .ultimates-detail-header {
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
