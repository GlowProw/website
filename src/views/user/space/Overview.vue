<template>
  <v-row class="space-overview-root">
    <!-- 左侧 col8：最新配装、物品天梯、组队搜寻 S -->
    <v-col cols="12" md="8">
      <!-- 最新配装 S -->
      <section class="mb-8">
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="d-flex align-center ga-2">
            <v-icon icon="mdi-palette-outline" color="amber"></v-icon>
            <h3 class="text-h6 font-weight-bold">{{ t('assembly.title') }}</h3>
          </div>
          <v-btn
              variant="text"
              size="small"
              color="amber"
              append-icon="mdi-chevron-right"
              :to="assemblysRoute">
            {{ t('space.overview.more') }}
          </v-btn>
        </div>

        <div v-if="loadingAssemblies" class="d-flex justify-center align-center py-8">
          <Loading size="40"></Loading>
        </div>
        <div v-else-if="latestAssemblies.length > 0" class="overview-cards-row">
          <div
              v-for="(item, index) in latestAssemblies"
              :key="item.uuid || index"
              class="overview-card-slot">
            <AssemblyTempCard :item="item" />
          </div>
        </div>
        <v-card v-else border variant="tonal" class="py-6 text-center text-medium-emphasis text-body-2">
          {{ t('space.overview.emptyAssemblies') }}
        </v-card>
      </section>
      <!-- 最新配装 E -->

      <!-- 物品天梯 S -->
      <section class="mb-8">
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="d-flex align-center ga-2">
            <v-icon icon="mdi-format-list-numbered" color="amber"></v-icon>
            <h3 class="text-h6 font-weight-bold">{{ t('rankingDesignedItems.title') }}</h3>
          </div>
          <v-btn
              variant="text"
              size="small"
              color="amber"
              append-icon="mdi-chevron-right"
              :to="rankingsRoute">
            {{ t('space.overview.more') }}
          </v-btn>
        </div>

        <div v-if="loadingRankings" class="d-flex justify-center align-center py-8">
          <Loading size="40"></Loading>
        </div>
        <div v-else-if="latestRankings.length > 0" class="overview-cards-row">
          <div
              v-for="(item, index) in latestRankings"
              :key="item.uuid || index"
              class="overview-card-slot">
            <RankingDesignedTempCard :item="item" />
          </div>
        </div>
        <v-card v-else border variant="tonal" class="py-6 text-center text-medium-emphasis text-body-2">
          {{ t('space.overview.emptyRankings') }}
        </v-card>
      </section>
      <!-- 物品天梯 E -->

      <!-- 组队搜寻 S -->
      <section class="mb-4">
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="d-flex align-center ga-2">
            <v-icon icon="mdi-bullhorn-outline" color="amber"></v-icon>
            <h3 class="text-h6 font-weight-bold">{{ t('teamUp.title') }}</h3>
          </div>
          <v-btn
              variant="text"
              size="small"
              color="amber"
              append-icon="mdi-chevron-right"
              :to="teamupsRoute">
            {{ t('space.overview.more') }}
          </v-btn>
        </div>

        <div v-if="loadingTeamups" class="d-flex justify-center align-center py-8">
          <Loading size="40"></Loading>
        </div>
        <div v-else-if="latestTeamups.length > 0" class="overview-cards-row">
          <div
              v-for="(item, index) in latestTeamups"
              :key="item.id || index"
              class="overview-card-slot overview-teamup-slot">
            <v-card border class="pa-4 d-flex flex-column justify-space-between h-100 card-enlargement-mask-flavor">
              <div>
                <div class="d-flex align-center ga-2 mb-3">
                  <v-avatar size="36" rounded="lg" color="surface-variant" class="flex-shrink-0">
                    <v-icon size="20" color="amber">mdi-account-group</v-icon>
                  </v-avatar>
                  <div class="min-w-0 flex-grow-1">
                    <div class="font-weight-bold text-subtitle-2 singe-line">
                      {{ item.player || userData.username || t('assembly.anonymous') }}
                    </div>
                    <div v-if="item.createdTime" class="text-caption opacity-60 d-flex align-center ga-1">
                      <v-icon size="12">mdi-clock-outline</v-icon>
                      <TimeView :time="item.createdTime"></TimeView>
                    </div>
                  </div>
                </div>

                <div class="text-body-2 mb-3 teamup-desc">
                  <Textarea
                      :value="item.description || item.title || 'Untitled Teamup'"
                      min-height="auto"
                      readonly></Textarea>
                </div>

                <div v-if="item.tags && item.tags.length" class="d-flex align-center flex-wrap ga-1 mb-3">
                  <v-chip
                      v-for="(tag, tagIndex) in item.tags"
                      :key="tagIndex"
                      size="x-small"
                      variant="tonal"
                      color="amber">
                    {{ tag }}
                  </v-chip>
                </div>
              </div>

              <div class="d-flex justify-end pt-2 border-t">
                <v-btn
                    size="x-small"
                    variant="tonal"
                    color="amber"
                    append-icon="mdi-arrow-right"
                    to="/team">
                  {{ t('team.title') }}
                </v-btn>
              </div>
            </v-card>
          </div>
        </div>
        <v-card v-else border variant="tonal" class="py-6 text-center text-medium-emphasis text-body-2">
          {{ t('space.overview.emptyTeamups') }}
        </v-card>
      </section>
      <!-- 组队搜寻 E -->
    </v-col>
    <!-- 左侧 col8 E -->

    <!-- 右侧 col4：账户信息 S -->
    <v-col cols="12" md="4">
      <AffixContainerView>
        <v-card border class="pa-5">
          <div class="d-flex align-center ga-2 mb-4">
            <v-icon icon="mdi-account-card-details-outline" color="amber"></v-icon>
            <h3 class="text-h6 font-weight-bold">{{ t('space.overview.accountInfo') }}</h3>
          </div>

          <div class="d-flex align-center ga-3 mb-4">
            <UserAvatar :size="56" :src="userData.userAvatar" class="rounded-circle flex-shrink-0"></UserAvatar>
            <div class="min-w-0 flex-grow-1">
              <div class="text-subtitle-1 font-weight-bold singe-line">
                {{ userData.username || 'Captain' }}
              </div>
              <RolesTagWidget
                  v-if="userRoles.length > 0"
                  :data="userRoles"
                  size="x-small"
                  class="mt-1"></RolesTagWidget>
            </div>
          </div>

          <!-- 个人描述 S -->
          <div class="mb-4">
            <div class="text-caption text-medium-emphasis mb-1">
              {{ t('space.overview.description') }}
            </div>
            <v-card variant="tonal" class="pa-3 text-body-2 text-break" style="white-space: pre-wrap;">
              <Textarea
                  v-if="userData.attr?.introduction"
                  readonly
                  min-height="auto"
                  :value="userData.attr.introduction"></Textarea>
              <span v-else class="opacity-60">{{ t('space.overview.noDescription') }}</span>
            </v-card>
          </div>
          <!-- 个人描述 E -->

          <v-divider class="my-4" opacity=".12"></v-divider>

          <!-- 账户基础信息列表 S -->
          <div class="d-flex flex-column ga-3 text-body-2">
            <div class="d-flex align-center justify-space-between ga-2">
              <span class="text-medium-emphasis d-flex align-center ga-1 flex-shrink-0">
                <v-icon size="16">mdi-calendar-account-outline</v-icon>
                {{ t('space.joinTime') }}
              </span>
              <span class="text-right">
                <Time v-if="userData.joinTime" :time="userData.joinTime" />
                <span v-else class="opacity-50">-</span>
              </span>
            </div>

            <div class="d-flex align-center justify-space-between ga-2">
              <span class="text-medium-emphasis d-flex align-center ga-1 flex-shrink-0">
                <v-icon size="16">mdi-clock-outline</v-icon>
                {{ t('space.lastOnlineTime') }}
              </span>
              <span class="text-right">
                <Time v-if="userData.lastOnlineTime" :time="userData.lastOnlineTime" />
                <span v-else class="opacity-50">-</span>
              </span>
            </div>

            <div class="d-flex align-start justify-space-between ga-2">
              <span class="text-medium-emphasis d-flex align-center ga-1 flex-shrink-0">
                <v-icon size="16">mdi-identifier</v-icon>
                {{ t('space.overview.userId') }}
              </span>
              <div class="d-flex align-center ga-1 min-w-0 justify-end">
                <span class="font-monospace text-caption text-truncate user-id-text" :title="displayUserId">
                  {{ displayUserId || '-' }}
                </span>
                <v-btn
                    v-if="displayUserId"
                    icon="mdi-content-copy"
                    size="x-small"
                    variant="text"
                    density="compact"
                    @click="copyUserId"></v-btn>
              </div>
            </div>
          </div>
          <!-- 账户基础信息列表 E -->

          <!-- 成就展示 S -->
          <template v-if="displayUserId && userData.attr?.showAchievements !== false">
            <v-divider class="my-4" opacity=".12"></v-divider>
            <AccountAchievementWidget :user-id="displayUserId" />
          </template>
          <!-- 成就展示 E -->
        </v-card>
      </AffixContainerView>
    </v-col>
    <!-- 右侧 col4 E -->
  </v-row>
</template>

<script setup lang="ts">
import {computed, inject, onMounted, ref, watch, Ref} from 'vue';
import {useI18n} from 'vue-i18n';
import {apis} from '@/assets/sripts';
import {useRankingDesignedApi} from '@/assets/sripts/api/ranking_designed_service';
import {useNoticeStore} from '~/stores/noticeStore';
import {handleApiError} from '@/assets/sripts/error_handler';
import {SpaceUserResult} from '@/assets/types/User';

import AssemblyTempCard from '@/components/AssemblyTempCard.vue';
import RankingDesignedTempCard from '@/components/RankingDesignedTempCard.vue';
import Loading from '@/components/Loading.vue';
import Time from '@/components/Time.vue';
import TimeView from '@/components/TimeView.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import RolesTagWidget from '@/components/RolesTagWidget.vue';
import AccountAchievementWidget from '@/components/AccountAchievementWidget.vue';
import AffixContainerView from '@/components/AffixContainerView.vue';
import Textarea from '@/components/textarea/index.vue';

const {t} = useI18n();
const notice = useNoticeStore();
const rankingApi = useRankingDesignedApi();

const spaceContext = inject<{
  targetUserId: Ref<string>;
  isSelf: Ref<boolean>;
  userData: Ref<Partial<SpaceUserResult>>;
  loadingUser: Ref<boolean>;
  spaceBlocked: Ref<boolean>;
  basePath: Ref<string>;
}>('spaceContext');

const userData = computed(() => spaceContext?.userData?.value || {});
const basePath = computed(() => spaceContext?.basePath?.value || '/space');
const assemblysRoute = computed(() => `${basePath.value}/assemblys`);
const rankingsRoute = computed(() => `${basePath.value}/rankings`);
const teamupsRoute = computed(() => `${basePath.value}/teamups`);

const displayUserId = computed(() => {
  return String(userData.value.id || userData.value.uuid || spaceContext?.targetUserId?.value || '');
});

const userRoles = computed(() => {
  const roles = userData.value.role || userData.value.privilege || [];
  return Array.isArray(roles) ? roles : [];
});

const loadingAssemblies = ref(false);
const loadingRankings = ref(false);
const loadingTeamups = ref(false);

const latestAssemblies = ref<any[]>([]);
const latestRankings = ref<any[]>([]);
const latestTeamups = ref<any[]>([]);

/**
 * 拉取用户最新 3 条配装
 */
const fetchLatestAssemblies = async (uid: string) => {
  try {
    loadingAssemblies.value = true;
    const result = await apis.userApi().getUserAssemblys(uid, {
      page: 1,
      pageSize: 3,
      sortField: 'createdTime',
      sortOrder: 'desc',
    });
    const list = result.data?.data?.data || result.data?.data || [];
    latestAssemblies.value = Array.isArray(list) ? list.slice(0, 3) : [];
  } catch (e) {
    handleApiError(e, notice, t, {component: 'UserSpaceOverview'});
  } finally {
    loadingAssemblies.value = false;
  }
};

/**
 * 拉取用户最新 3 条物品天梯
 */
const fetchLatestRankings = async (uid: string) => {
  try {
    loadingRankings.value = true;
    const result = await rankingApi.getRankingList({
      page: 1,
      pageSize: 3,
      userId: uid,
      sortField: 'createdTime',
      sortOrder: 'desc',
    });
    const payload = result.data?.data || result.data || {};
    const list = Array.isArray(payload.data) ? payload.data : (Array.isArray(payload) ? payload : []);
    latestRankings.value = list.slice(0, 3);
  } catch (e) {
    handleApiError(e, notice, t, {component: 'UserSpaceOverview'});
  } finally {
    loadingRankings.value = false;
  }
};

/**
 * 拉取用户最新 3 条组队搜寻
 */
const fetchLatestTeamups = async (uid: string) => {
  try {
    loadingTeamups.value = true;
    const result = await apis.userApi().getUserTeamups(uid, {
      page: 1,
      pageSize: 3,
      sortOrder: 'desc',
    });
    const list = result.data?.data?.data || result.data?.data || [];
    latestTeamups.value = Array.isArray(list) ? list.slice(0, 3) : [];
  } catch (e) {
    handleApiError(e, notice, t, {component: 'UserSpaceOverview'});
  } finally {
    loadingTeamups.value = false;
  }
};

const fetchOverviewData = () => {
  const uid = spaceContext?.targetUserId?.value;
  if (!uid || spaceContext?.spaceBlocked?.value) return;
  fetchLatestAssemblies(uid);
  fetchLatestRankings(uid);
  fetchLatestTeamups(uid);
};

const copyUserId = async () => {
  if (!displayUserId.value || typeof navigator === 'undefined' || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(displayUserId.value);
    notice.success(t('basic.tips.copySuccess'));
  } catch {
    // 忽略剪贴板权限错误
  }
};

watch(() => spaceContext?.targetUserId?.value, (newUid) => {
  if (newUid) {
    fetchOverviewData();
  }
});

watch(() => spaceContext?.spaceBlocked?.value, (blocked) => {
  if (!blocked) {
    fetchOverviewData();
  }
});

onMounted(() => {
  fetchOverviewData();
});

defineOptions({
  name: 'SpaceOverview',
});
</script>

<style scoped lang="less">
.overview-cards-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 16px;
  overflow-x: auto;
  padding-bottom: 8px;
  scrollbar-width: thin;
}

.overview-card-slot {
  flex: 0 0 320px;
  min-width: 320px;
  max-width: 340px;
}

.overview-teamup-slot {
  flex: 0 0 280px;
  min-width: 280px;
  max-width: 300px;
}

.teamup-desc {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.user-id-text {
  max-width: 170px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
</style>
