<script setup lang="ts">
import {useHead} from '@unhead/vue';
import {computed, onMounted, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';

import {apis} from '@/assets/sripts';
import type {DropCampaignData, StreamerChannel} from "@/assets/types";

import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";
import DropWidget from '@/components/DropWidget.vue';
import Footer from '@/components/Footer.vue';
import Header from '@/components/Header.vue';
import PaginationBar from "@/components/PaginationBar.vue";
import Silk from '@/components/Silk.vue';

const {t} = useI18n();
const dropApi = apis.dropApi();

// SEO 元数据配置
useHead({
  title: `${t('drop.title')} | ${t('name')}`,
  meta: [
    {
      name: 'description',
      content: t('drop.meta.description'),
    },
    {
      name: 'keywords',
      content: t('drop.meta.keywords'),
    },
  ],
});

// 数据状态
const currentLoading = ref(true);
const historyLoading = ref(true);
const refreshing = ref(false);

const activeCampaigns = ref<DropCampaignData[]>([]);
const activeStreams = ref<StreamerChannel[]>([]);
const historyList = ref<DropCampaignData[]>([]);

const historyTotal = ref(0);
const historyPage = ref(1);
const historyPageSize = ref(10);
const historyStatus = ref('all');
const historyKeyword = ref('');

// 统计数据
const totalCampaignsCount = computed(() => {
  return historyTotal.value || activeCampaigns.value.length;
});

const totalRewardsCount = computed(() => {
  return historyList.value.reduce((acc, cur) => acc + (cur.totalDrops || cur.drops?.length || 0), 0);
});

let searchDebounceTimer: any = null;

/**
 * 获取当前正在生效的掉宝
 * @param isRefresh
 */
const onFetchCurrentDrops = async (isRefresh = false) => {
  if (isRefresh) refreshing.value = true;
  else currentLoading.value = true;

  try {
    const res = await dropApi.getCurrent(isRefresh);
    const payload = res?.data?.data || res?.data || res;
    if (payload) {
      activeStreams.value = payload.activeStreams || [];
      const rawCampaigns = payload.campaigns || [];
      // 若战役内未关联主播，但当前有开播主播，则补充兜底关联主播
      activeCampaigns.value = rawCampaigns.map((c: any) => ({
        ...c,
        channels: (c.channels && c.channels.length > 0) ? c.channels : activeStreams.value,
      }));
    }
  } catch (err) {
    console.error('获取当前掉宝失败:', err);
  } finally {
    currentLoading.value = false;
    refreshing.value = false;
  }
};

/**
 * 获取掉宝历史记录
 */
const onFetchHistoryDrops = async () => {
  historyLoading.value = true;
  try {
    const res = await dropApi.getHistory({
      page: historyPage.value,
      pageSize: historyPageSize.value,
      status: historyStatus.value,
      keyword: historyKeyword.value.trim() || undefined,
    });

    const payload = res?.data?.data || res?.data || res;
    if (payload) {
      historyList.value = payload.list || [];
      historyTotal.value = payload.total || 0;
    }
  } catch (err) {
    console.error('获取掉宝历史失败:', err);
  } finally {
    historyLoading.value = false;
  }
};

/**
 * 处理刷新
 */
const onRefresh = async () => {
  await Promise.all([onFetchCurrentDrops(true), onFetchHistoryDrops()]);
};

/**
 * 监听分页与筛选变化，刷新历史掉宝列表
 */
watch([historyPage, historyStatus], () => {
  onFetchHistoryDrops();
});

/**
 * 监听搜索关键词变化，防抖后刷新历史列表
 */
watch(historyKeyword, () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    historyPage.value = 1;
    onFetchHistoryDrops();
  }, 400);
});

/**
 * 页面挂载时拉取当前掉宝和历史记录
 */
onMounted(() => {
  onFetchCurrentDrops();
  onFetchHistoryDrops();
});
</script>

<template>
  <v-app id="drop-page" class="drop-page-root">
    <Header></Header>

    <v-main class="pb-16">
      <v-card height="200px">
        <template v-slot:image>
          <Silk
              :speed="3"
              :scale=".7"
              :color="'#1c1c1c'"
              :noise-intensity="0.1"
              :rotation="-.6"
              class="bg-black">
          </Silk>
        </template>
        <template v-slot:default>
          <v-breadcrumbs density="compact" class="ma-0 pa-0">
            <v-container>
              <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
              <v-breadcrumbs-divider></v-breadcrumbs-divider>
              <v-breadcrumbs-item>
                <v-icon icon="mdi-twitch" color="#9146FF" size="18"></v-icon>
                {{ t('drop.heroTitle') }}
              </v-breadcrumbs-item>
            </v-container>
          </v-breadcrumbs>
          <v-divider opacity=".01"></v-divider>

          <v-container class="position-relative">
            <p class="mx-1 text-body-1 text-medium-emphasis w-50 mb-0">
              {{ t('drop.heroSubtitle') }}
            </p>

            <div class="position-absolute top-0 right-0 opacity-10 d-flex ga-2">
              <v-icon icon="mdi-twitch" size="120"></v-icon>
            </div>
          </v-container>
        </template>
      </v-card>
      <v-divider opacity=".06"></v-divider>

      <div class="bg-black">
        <v-container>
          <v-row class="text-center" align="center">
            <v-col>
              <!-- 概览指标卡片 -->
              <v-row density="compact" no-gutters>
                <v-col cols="12" sm="4">
                  <div class="rounded-xl d-flex align-center">
                    <div>
                      <div class="text-caption text-medium-emphasis">
                        {{ t('drop.statActive') }}
                      </div>
                      <div class="text-h5 font-weight-bold text-white">
                        {{ activeCampaigns.length }} {{ t('drop.unitCampaign') }}
                      </div>
                    </div>
                  </div>
                </v-col>
                <v-col cols="auto">
                  <v-divider vertical inset></v-divider>
                </v-col>
                <v-col cols="12" sm="4">
                  <div class="rounded-xl d-flex align-center">
                    <div>
                      <div class="text-caption text-medium-emphasis">
                        {{ t('drop.statHistory') }}
                      </div>
                      <div class="text-h5 font-weight-bold text-white">
                        {{ historyTotal }} {{ t('drop.unitCampaign') }}
                      </div>
                    </div>
                  </div>
                </v-col>
                <v-col cols="auto">
                  <v-divider vertical inset></v-divider>
                </v-col>
                <v-col cols="12" sm="4">
                  <div class="rounded-xl d-flex align-center">
                    <div>
                      <div class="text-caption text-medium-emphasis">
                        {{ t('drop.statRewards') }}
                      </div>
                      <div class="text-h5 font-weight-bold text-white">
                        {{ totalRewardsCount }} {{ t('drop.unitItems') }}
                      </div>
                    </div>
                  </div>
                </v-col>
              </v-row>
            </v-col>
            <v-spacer></v-spacer>
            <v-col cols="auto">
              <div class="d-flex flex-column flex-sm-row align-center justify-space-between ga-4">
                <div class="d-flex flex-wrap align-center ga-3 mt-4 mt-sm-0">
                  <v-btn
                      variant="flat"
                      prepend-icon="mdi-refresh"
                      :loading="refreshing"
                      @click="onRefresh"
                      class="font-weight-bold">
                    {{ t('drop.refresh') }}
                  </v-btn>
                </div>
              </div>
            </v-col>
          </v-row>
        </v-container>
      </div>

      <v-container class="position-relative z-index-1 max-w-1280 pt-6 pt-sm-10">
        <AffixBoxHasTitleView class="drop-section mb-12">
          <div>
            <!-- 加载中骨架屏 -->
            <div v-if="currentLoading" class="d-flex flex-column justify-center py-4 mb-2 ga-4">
              <Loading size="45"></Loading>
            </div>

            <!-- 当前有生效活动 -->
            <div v-else-if="activeCampaigns.length > 0" class="d-flex flex-column ga-6">
              <DropWidget
                  v-for="camp in activeCampaigns"
                  :key="camp.id"
                  :campaign="camp"
                  :is-active-card="true"
              />
            </div>

            <!-- 当前暂无活动空状态 S -->
            <v-card
                v-else
                variant="text"
                class="empty-card rounded-xl px-16 px-6 pa-sm-12 text-center">
              <div class="empty-icon-wrap mx-auto mb-4 rounded-circle d-flex align-center justify-center">
                <v-icon icon="mdi-broadcast-off" size="40" color="grey"></v-icon>
              </div>
              <h3 class="text-h6 font-weight-bold text-white mb-2">
                {{ t('drop.noActiveTitle') }}
              </h3>
              <p class="text-body-2 text-medium-emphasis max-w-560 mx-auto mb-6">
                {{ t('drop.noActiveSubtitle') }}
              </p>
              <div class="d-flex justify-center ga-3">
                <v-btn
                    href="https://www.twitch.tv/directory/category/skull-and-bones"
                    target="_blank"
                    variant="tonal"
                    color="#9146FF"
                    prepend-icon="mdi-twitch"
                    append-icon="mdi-open-in-new">
                  {{ t('drop.visitTwitchDirectory') }}
                </v-btn>
              </div>
            </v-card>
            <!-- 当前暂无活动空状态 E -->
          </div>
          <template v-slot:title>
            {{ t('drop.currentSectionTitle') }}
          </template>
        </AffixBoxHasTitleView>

        <AffixBoxHasTitleView class="drop-section">
          <!-- 操作头 S -->
          <AffixContainerView>
            <template #default="{ isAffix }">
              <v-card class="d-flex align-center justify-space-between flex-wrap ga-2 pa-2 section-title-wrap"
                      :class="{'img img-wrap': isAffix}"
                      :variant="isAffix ? 'flat' : 'text'">
                <div class="d-flex align-center flex-wrap ga-2">
                  <!-- 搜索 -->
                  <v-text-field
                      v-model="historyKeyword"
                      density="compact"
                      variant="outlined"
                      :placeholder="t('drop.searchPlaceholder')"
                      prepend-inner-icon="mdi-magnify"
                      hide-details
                      style="width: 220px;"
                      clearable
                      rounded="lg"
                      class="search-input flex-shrink-0">
                  </v-text-field>
                </div>

                <v-spacer></v-spacer>

                <!-- 右侧操作区：桌面端平铺 S -->
                <div class="d-none d-sm-flex align-center ga-2">
                  <v-btn-toggle
                      v-model="historyStatus"
                      mandatory
                      density="comfortable"
                      color="amber"
                      variant="outlined"
                      rounded="lg">
                    <v-btn value="all" size="small">{{ t('drop.filterAll') }}</v-btn>
                    <v-btn value="ended" size="small">{{ t('drop.filterEnded') }}</v-btn>
                    <v-btn value="active" size="small">{{ t('drop.filterActive') }}</v-btn>
                  </v-btn-toggle>

                  <v-btn
                      variant="flat"
                      @click="onRefresh"
                      :loading="historyLoading">
                    <v-icon>mdi-refresh</v-icon>
                  </v-btn>
                </div>
                <!-- 右侧操作区：桌面端平铺 E -->

                <!-- 右侧操作区：移动端三点菜单 S -->
                <div class="d-flex d-sm-none align-center ga-1">
                  <v-menu location="bottom end">
                    <template v-slot:activator="{ props: menuProps }">
                      <v-btn
                          v-bind="menuProps"
                          icon="mdi-dots-vertical"
                          size="small"
                          variant="text">
                      </v-btn>
                    </template>
                    <v-list min-width="160" class="pa-1" border rounded="lg">
                      <v-list-item
                          :active="historyStatus === 'all'"
                          @click="historyStatus = 'all'"
                          :title="t('drop.filterAll')">
                        <template v-slot:append v-if="historyStatus === 'all'">
                          <v-icon size="small" color="amber">mdi-check</v-icon>
                        </template>
                      </v-list-item>
                      <v-list-item
                          :active="historyStatus === 'ended'"
                          @click="historyStatus = 'ended'"
                          :title="t('drop.filterEnded')">
                        <template v-slot:append v-if="historyStatus === 'ended'">
                          <v-icon size="small" color="amber">mdi-check</v-icon>
                        </template>
                      </v-list-item>
                      <v-list-item
                          :active="historyStatus === 'active'"
                          @click="historyStatus = 'active'"
                          :title="t('drop.filterActive')">
                        <template v-slot:append v-if="historyStatus === 'active'">
                          <v-icon size="small" color="amber">mdi-check</v-icon>
                        </template>
                      </v-list-item>

                      <v-divider class="my-1"></v-divider>

                      <v-list-item
                          prepend-icon="mdi-refresh"
                          @click="onRefresh"
                          :title="t('basic.button.refresh')"
                          :disabled="historyLoading">
                      </v-list-item>
                    </v-list>
                  </v-menu>
                </div>
                <!-- 右侧操作区：移动端三点菜单 E -->
              </v-card>
            </template>
          </AffixContainerView>
          <!-- 操作头 E -->

          <!-- 加载中 S -->
          <div v-if="historyLoading" class="d-flex flex-column justify-center py-4 mb-2 ga-4">
              <Loading size="45"></Loading>
          </div>
          <!-- 加载中 E -->

          <!-- 历史列表 S -->
          <div v-else-if="historyList.length > 0" class="d-flex flex-column ga-6 mt-4">
            <DropWidget
                v-for="camp in historyList"
                :key="camp.id || camp.campaignId"
                :campaign="camp"
                :is-active-card="camp.status === 'active'"
            />

            <!-- 分页器 -->
            <PaginationBar v-model:page="historyPage"
                           :total="historyTotal"
                           :page-size="historyPageSize"
                           :total-visible="5"
                           density="default"
                           class="mt-8" />
          </div>
          <!-- 历史列表 E -->

          <!-- 历史列表空 S -->
          <v-card v-else class="empty-card py-16 text-center" variant="text">
            <v-icon icon="mdi-file-search-outline" size="48" color="grey" class="mb-3"></v-icon>
            <div class="text-h6 font-weight-bold text-white mb-1">
              {{ t('drop.noHistoryFound') }}
            </div>
            <div class="text-caption text-medium-emphasis">
              {{ t('drop.tryClearFilter') }}
            </div>
          </v-card>
          <!-- 历史列表空 E -->

          <template v-slot:title>
            {{ t('drop.historySectionTitle') }}
          </template>
        </AffixBoxHasTitleView>
      </v-container>
    </v-main>

    <Footer></Footer>
  </v-app>
</template>

<style scoped lang="less">
</style>
