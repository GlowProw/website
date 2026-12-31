<script setup lang="ts">

import {useHead} from "@unhead/vue";
import {Modifications} from "glow-prow-data";
import {computed, onMounted, Ref, ref} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {useAppStore} from "~/stores/appStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import {useAuthStore} from "~/stores/userAccountStore";
import {useWishlistStore} from "~/stores/wishlistStore";

import {useCodexDetailHotkeys} from "@/assets/sripts/codex_detail_hotkeys";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {number, storage, getAppUrl} from "@/assets/sripts/index";

import AffixContainerView from "@/components/AffixContainerView.vue";
import Banner from "@/components/Banner.vue";
import BySeasonWidget from "@/components/BySeasonCardWidget.vue";
import CodexItemStatsCard from "@/components/CodexItemStatsCard.vue";
import CollectionToggle from "@/components/CollectionToggle.vue";
import CommentWidget from "@/components/CommentWidget.vue";
import HorizontalScrollList from "@/components/HorizontalScrollList.vue";
import LikeWidget from "@/components/LikeWidget.vue";
import ShareWidget from "@/components/ShareWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import ModDescription from "@/components/snbWidget/modDescription.vue";
import ModIconWidget from "@/components/snbWidget/modIconWidget.vue";
import ModName from "@/components/snbWidget/modName.vue";
import WeaponModificationWidget from "@/components/snbWidget/weaponModificationWidget.vue";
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
    wishlistStore = useWishlistStore(),
    mods = Modifications

const
    id = computed(() => (route.params.id as string) || ''),
    modDetailData = computed(() => (id.value ? mods[id.value] : {})),
    wishlistMatch = computed(() => {
      if (!modDetailData.value?.id) return null
      return wishlistStore.getMatchForMod(modDetailData.value.id) || wishlistStore.getMatchForItem(modDetailData.value.id)
    }),

    headTitle = computed(() => {
      if (!id.value || !mods[id.value]) return t(route.meta?.title as string || 'codex.modification.title');
      const headData = i18nReadName.modification(id.value);
      const headName = headData.name();
      return headName ? `${headName} - ${t(route.meta?.title as string || 'codex.modification.title')}` : t(route.meta?.title as string || 'codex.modification.title');
    }),

    headDescription = computed(() => {
      if (!id.value || !mods[id.value]) return '';
      const headData = i18nReadName.modification(id.value);
      return (headData.description() as string) || '';
    });

useCodexDetailHotkeys({
  targetType: 'mod',
  targetId: () => id.value,
  targetName: () => i18nReadName.modification(id.value).name(),
  list: () => Object.keys(mods).map(key => ({id: key})),
})

useHead({
  title: headTitle,
  titleTemplate: `%s | ${t('name')}`,
  meta: computed(() => {
    if (!id.value || !mods[id.value]) return [];
    const headData = i18nReadName.modification(id.value);
    const headName = headData.name();
    const desc = headData.description() || '';
    const imageUrl = cdnStore.currentService.image.url({
      id: id.value,
      category: 'modifications'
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
      category: 'modification',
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
      <v-breadcrumbs-item to="/codex/modifications">{{ t('codex.modifications.title') }}</v-breadcrumbs-item>
      <v-breadcrumbs-divider></v-breadcrumbs-divider>
      <v-breadcrumbs-item>{{ t('codex.modification.title') }}</v-breadcrumbs-item>
    </v-container>
  </v-breadcrumbs>
  <v-divider opacity=".01"></v-divider>
  <div class="cosmetic-detail">
    <Banner class="cosmetic-detail-header">
      <v-container class="position-relative">
        <v-row class="mt-5">
          <v-col cols="8">
            <h1 class="text-amber text-h2 singe-line">
              <ModName :id="modDetailData.id" :grade="modDetailData.grade"></ModName>
            </h1>
            <p class="mt-2 mb-3">
              <v-icon icon="mdi-identifier"/>
              {{ modDetailData.id || 'none' }}
            </p>

            <div class="mt-5 d-flex ga-2">
              <v-chip class="badge-flavor text-center tag-badge text-black" v-if="modDetailData.grade">
                {{ t(`assembly.tags.grade.${modDetailData.grade}`) }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black" v-if="modDetailData.effectType">
                {{ t(`codex.modification.effectType.${modDetailData.effectType}`) }}
              </v-chip>
              <v-chip class="badge-flavor text-center tag-badge text-black" v-if="modDetailData.damageType">
                {{ t(`assembly.tags.damageTypes.${modDetailData.damageType}`) }}
              </v-chip>
            </div>
          </v-col>
          <v-spacer></v-spacer>
          <v-col cols="auto">
            <div class="d-flex ga-2">
              <v-btn v-if="authStore.isLogin" border>
                <LikeWidget targetType="mod"
                            :isShowCount="true"
                            :targetId="modDetailData.id">
                  <template v-slot:activate>
                    <v-icon icon="mdi-thumb-up"></v-icon>
                  </template>
                  <template v-slot:unActivate>
                    <v-icon icon="mdi-thumb-up-outline"></v-icon>
                  </template>
                </LikeWidget>
              </v-btn>

              <CollectionToggle target-type="mod" :target-id="modDetailData.id"></CollectionToggle>
              <ShareWidget type="modification" :target-id="modDetailData.id" />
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
                  <ModIconWidget :id="modDetailData.id" :isOpenDetail="false" :isShowOpenDetail="false"></ModIconWidget>
                </ItemSlotBase>
                <WeaponModificationWidget :data="modDetailData"></WeaponModificationWidget>
              </v-col>
              <v-col>
                <v-row v-for="(i,index) in modDetailData.variants" :key="index">
                  <v-col cols="auto" class="text-amber">
                    <b>{{ number.intToRoman(index + 1) }}</b>
                  </v-col>
                  <v-col>
                    <div class="d-flex ga-2">
                      <v-chip class="badge-flavor text-center tag-badge text-black"
                              :to="`/codex/items?type=${tag}`"
                              target="_blank"
                              v-for="(tag, tagIndex) in i.itemType" :key="tagIndex">
                        {{ t(`codex.types.${tag}`) }}
                      </v-chip>
                    </div>
                    <div class="mt-3">
                      <ModDescription class="opacity-50" :id="modDetailData.id" :variants="[i]" :grade="modDetailData.grade" :type="i.itemType[0]"></ModDescription>
                    </div>
                  </v-col>
                </v-row>
              </v-col>
            </v-row>
            <v-divider class="mt-10 mb-6"></v-divider>

            <v-row class="mb-5">
              <v-col cols="12" sm="12" lg="6" xl="6">
                <template v-if="appStore.isDebug">
                  {{ modDetailData }}
                </template>
                <template v-if="modDetailData.id">
                  <v-text-field :value="modDetailData.id" readonly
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
                <WishlistMatchWidget :id="modDetailData.id"></WishlistMatchWidget>
                <!-- 愿望清单栏目 E -->
              </v-col>
            </v-row>

            <template v-if="modDetailData.id">
              <div class="mt-10">
                <CommentWidget :id="modDetailData.id" type="mod" placeholder=""></CommentWidget>
              </div>
            </template>
          </v-col>
          <v-col cols="12" sm="12" md="4" lg="4" order="1" order-sm="2">
            <BySeasonWidget :data="modDetailData"></BySeasonWidget>

            <AffixContainerView :offsetTop="80">
              <VerticalScrollList :force-draggable="false" :is-indicator="false" height="calc(100vh - 120px)">
                <!-- 愿望清单栏目 S -->
                <template v-if="wishlistMatch">
                  <p class="text-no-wrap font-weight-bold mb-2 mt-2 d-flex align-center ga-1 text-amber">
                    <v-icon icon="mdi-playlist-star" size="18"></v-icon>
                    <span>{{ t('setting.wishlist.title') }}</span>
                  </p>
                  <WishlistMatchWidget :id="modDetailData.id"></WishlistMatchWidget>
                </template>
                <!-- 愿望清单栏目 E -->

                <v-text-field readonly
                              hide-details
                              v-if="modDetailData.dateAdded"
                              variant="underlined" density="compact">
                  <template v-slot:prepend-inner>
                    <TimeView :time="modDetailData.dateAdded" class="singe-line">
                    </TimeView>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ship.dateAdded') }}</p>
                  </template>
                </v-text-field>
                <v-text-field readonly
                              hide-
                              v-if="modDetailData.lastUpdated"
                              variant="underlined" density="compact">
                  <template v-slot:prepend-inner>
                    <TimeView :time="modDetailData.lastUpdated" class="singe-line">
                    </TimeView>
                  </template>
                  <template v-slot:append-inner>
                    <p class="text-no-wrap">{{ t('codex.ship.lastUpdated') }}</p>
                  </template>
                </v-text-field>

                <CodexItemStatsCard v-if="id" target-type="mod" :target-id="id" class="mt-4"></CodexItemStatsCard>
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
