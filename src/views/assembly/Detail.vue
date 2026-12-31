<script setup lang="ts">
import {useHead} from "@unhead/vue";
import {onMounted, Ref, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import {useLikeStore} from "~/stores/likeStore";
import {useNoticeStore} from "~/stores/noticeStore";
import {useAuthStore} from "~/stores/userAccountStore";

import {useBrowseApi} from "@/assets/sripts/api/browse_service";
import {handleApiError} from "@/assets/sripts/error_handler";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {apis, getAppUrl} from "@/assets/sripts/index";

import AccountCardWidget from "@/components/AccountCardWidget.vue";
import AdsWidget from "@/components/ads/google/index.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";
import AssemblyMainSubjectView from "@/components/AssemblyMainSubjectView.vue";
import AssemblySettingPanel from "@/components/AssemblySettingPanel.vue";
import AssemblyTagChip from "@/components/AssemblyTagChip.vue";
import AssemblyTagsWidget from "@/components/AssemblyTagsWidget.vue";
import CommentWidget from "@/components/CommentWidget.vue";
import LikeWidget from "@/components/LikeWidget.vue";
import Loading from "@/components/Loading.vue";
import Silk from "@/components/Silk.vue";
import Textarea from "@/components/textarea/index.vue";
import TimeView from "@/components/TimeView.vue";
import UserAvatar from "@/components/UserAvatar.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue"

const route = useRoute(),
    router = useRouter(),
    authStore = useAuthStore(),
    likeStore = useLikeStore(),
    notice = useNoticeStore(),
    {t} = useI18n(),
    {asString} = useI18nUtils()

const browseApi = useBrowseApi()

// 浏览相关状态
const browseCount = ref<{ total: number; today: number }>({total: 0, today: 0})
// 点赞数量状态
const likeCount = ref(0)

let detailData: Ref<any> = ref({
      cloningUuid: '',
      cloningName: '',
      uuid: '',
      userId: null,
      name: '',
      tags: [],
      description: '',
      username: '',
      assembly: {},
      wheel: {},
      warehouse: {},
      mastery: {},
      createdTime: Date.now(),
      updatedTime: Date.now(),
      userAvatar: null,
      isVisibility: false,
      isPassword: false,
      isOwner: false,
    }),
    assemblyMainSubjectView: Ref<any> = ref(null),
    assemblyLoading = ref(false),
    cloneLoading = ref(false),
    password = ref(''),

    // 页面元信息 (meta)
    head: Ref<any> = ref({
      title: t(route.meta.title as string),
      titleTemplate: `%s | ${t('name')}`,
      meta: [
        {name: 'keywords', content: t(route.meta.keywords as string)},
        {property: 'og:type', content: 'website'},
        {property: 'og:title', content: `%s | ${t('name')}`},
        {property: 'og:description', content: ''},
        {property: 'og:site_name', content: t('name')},
        {property: 'og:url', content: typeof window !== 'undefined' ? window.location.href : getAppUrl(route.fullPath || route.path)},
        {name: 'twitter:card', content: 'summary'},
        {name: 'twitter:title', content: `%s | ${t('name')}`},
        {name: 'twitter:description', content: ''},
      ]
    })

useHead(head)

/**
 * 监听路由变化，重新获取配装详情
 **/
watch(() => route, () => {
  getAssemblyDetail()
})

/**
 * 页面挂载：拉取配装详情并设置 SEO 页面元信息
 **/
onMounted(async () => {
  await getAssemblyDetail()

  // 设置新页面标题
  const pageTitle = detailData.value.name ? `${detailData.value.name} - ${t(route.meta.title as string)}` : t(route.meta.title as string);
  head.value.title = pageTitle;
  head.value.titleTemplate = `%s | ${t('name')}`;
  head.value.meta = [
    {name: 'description', content: detailData.value.description || t('apps.meta.description')},
    {name: 'keywords', content: t(route.meta.keywords as string || 'assembly.meta.keywords')},
    {property: 'og:type', content: 'article'},
    {property: 'og:title', content: `${pageTitle} | ${t('name')}`},
    {property: 'og:description', content: detailData.value.description || t('apps.meta.description')},
    {property: 'og:site_name', content: t('name')},
    {property: 'og:url', content: typeof window !== 'undefined' ? window.location.href : getAppUrl(route.fullPath || route.path)},
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: `${pageTitle} | ${t('name')}`},
    {name: 'twitter:description', content: detailData.value.description || t('apps.meta.description')}
  ]
})

/**
 * 安全解码 URI 字符串
 */
const safeDecodeURI = (str: string): string => {
  if (!str) return '';
  try {
    return decodeURIComponent(str);
  } catch {
    try {
      return decodeURI(str);
    } catch {
      return str;
    }
  }
};

/**
 * 获取配装详情
 */
const getAssemblyDetail = async (force: boolean = false) => {
  try {
    const {uuid} = route.params;
    const {password} = route.query;

    assemblyLoading.value = true;

    const result = await apis.assemblyApi().getAssemblyItem(<string>uuid, {
          password: <string>password,
          force
        }),
        d = result.data;

    detailData.value = d.data;
    detailData.value.description = safeDecodeURI(detailData.value?.description || '这个人很懒什么,对此配装什么都没说')

    // 拉取浏览统计（后端已在 /item 路由自动记录浏览，前端异步拉取数量展示）
    try {
      browseCount.value = await browseApi.getBrowseCount('assembly', <string>uuid);
    } catch { /* 静默 */
    }

    // 拉取点赞统计
    try {
      likeCount.value = await likeStore.getLikeCount('assembly', <string>uuid);
    } catch { /* 静默 */
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: 'AssemblyDetail'})
  } finally {
    assemblyLoading.value = false
  }
}

/**
 * 当配装视图准备时装载数据
 */
const onAssemblyMainViewReady = () => {
  const d = detailData.value

  // 载入配装
  assemblyMainSubjectView.value.refs.assembly
      .setSetting({
        assemblyUseVersion: d.assembly.attr.assemblyUseVersion,
        isShowItemName: d.assembly.attr.isShowItemName,
        isFullName: d.assembly.attr.isFullName,
        isShowWeaponIconArray: d.assembly.attr?.isShowWeaponIconArray ?? false
      })
      .onLoad(d.assembly.data)
  // 载入轮盘
  if (d.wheel && d.wheel.data) {
    assemblyMainSubjectView.value.refs.wheel
        ?.setSetting({
          wheelUseVersion: d.wheel.attr?.wheelUseVersion,
        })
        ?.onLoad(d.wheel.data)
  }
  // 载入船仓
  if (d.warehouse && d.warehouse.data) {
    assemblyMainSubjectView.value.refs.warehouse
        ?.setSetting({
          warehouseUseVersion: d.warehouse.attr?.warehouseUseVersion,
        })
        ?.onLoad(d.warehouse.data)
  }
  // 载入精通
  if (d.mastery && d.mastery.data) {
    assemblyMainSubjectView.value.refs.mastery
        ?.setSetting({
          masteryUseVersion: d.mastery?.attr?.masteryUseVersion,
        })
        ?.onLoad(d.mastery?.data)
  }
}

/**
 * 响应设置面板中的前端数据导入
 * 仅前端内存变更，即时重新载入到主体视图各附件中展示
 * @param evt 导入事件参数
 */
const onImportFrontendData = ({ type, data }: { type: string; data: any }) => {
  if (!assemblyMainSubjectView.value?.refs?.[type]) return;
  assemblyMainSubjectView.value.refs[type].onLoad(data);
}

// 克隆二次确认弹窗可见性
const cloneConfirmDialog = ref(false);

/**
 * 打开克隆配装确认弹窗
 */
const onOpenCloneConfirm = () => {
  cloneConfirmDialog.value = true;
};

/**
 * 确认执行克隆操作
 */
const onConfirmClone = async () => {
  cloneConfirmDialog.value = false;
  await onCloneAssembly();
};

/**
 * 克隆当前配装并打开副本的编辑页
 */
const onCloneAssembly = async () => {
  try {
    cloneLoading.value = true;

    const result = await apis.assemblyApi().cloneAssembly(detailData.value.uuid);
    const d = result.data;
    const cloneUuid = d?.data?.uuid || d?.uuid;

    notice.success(t(`basic.tips.${d?.code || 'assembly.clone.ok'}`));
    if (cloneUuid) {
      await router.push(`/assembly/workshop/${cloneUuid}/edit`);
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: 'AssemblyDetail'});
  } finally {
    cloneLoading.value = false;
  }
};

/**
 * 直访，无密码重输
 */
const onPenPassword = () => {
  router.push({name: route.name, query: {...route.query, 'password': password.value}})

  getAssemblyDetail()
}
</script>

<template>
  <v-card min-height="250px">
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
          <v-breadcrumbs-item to="/assembly">{{ t('assembly.title') }}</v-breadcrumbs-item>
          <v-breadcrumbs-divider></v-breadcrumbs-divider>
          <v-breadcrumbs-item>{{ t('assembly.detail.title') }}</v-breadcrumbs-item>
        </v-container>
      </v-breadcrumbs>

      <v-container class="pt-5 position-relative">
        <div v-if="assemblyLoading" class="d-flex align-center justify-center py-16">
          <Loading size="120"></Loading>
        </div>

        <div v-show="!assemblyLoading">
          <div class="pl-2">
            <v-row no-gutters>
              <v-col>
                <h1 :title="detailData.name || ''" class="text-amber text-h4 singe-line">{{ detailData.name || '' }}</h1>
              </v-col>

              <v-spacer></v-spacer>

              <div class="ga-2 d-flex mr-1">
                <div v-if="authStore.isLogin && detailData.isVisibility && detailData.assembly?.attr?.isLike">
                  <LikeWidget targetType="assembly"
                              :targetId="detailData.uuid"
                              :userId="authStore.user.userId"
                              @change="(res: any) => { likeCount = res.likeCount; }">
                    <template v-slot:activate>
                      <v-btn variant="text" icon="mdi-thumb-up"></v-btn>
                    </template>
                    <template v-slot:unActivate>
                      <v-btn variant="text" icon="mdi-thumb-up-outline"></v-btn>
                    </template>
                  </LikeWidget>
                </div>

                <v-btn variant="text"
                       v-if="authStore.isLogin && detailData.isVisibility && detailData.assembly?.attr?.isAllowClone !== false"
                       :loading="cloneLoading"
                       :title="t('assembly.clone')"
                       @click="onOpenCloneConfirm"
                       icon="mdi-content-copy"></v-btn>

                <v-btn variant="text" v-if="detailData.uuid" :to="`/assembly/browse/${detailData.uuid}/share`" icon="mdi-share-variant-outline"></v-btn>

                <v-btn variant="text"
                       v-if="detailData.uuid"
                       :to="`/assembly/browse/${detailData.uuid}/compare`"
                       icon="mdi-scale-balance"
                       :title="t('assembly.compare.title')"></v-btn>

                <v-divider vertical inset></v-divider>

                <v-btn variant="text" v-if="detailData.uuid" @click="getAssemblyDetail(true)" icon="mdi-refresh"></v-btn>
              </div>

              <template v-if="detailData.isVisibility && authStore.isLogin && (detailData.isOwner || detailData.isCollaborator || detailData.canEdit)">
                <v-btn-group class="ml-2">
                  <v-btn variant="flat" :to="`/assembly/workshop/${detailData.uuid}/edit`">
                    <v-icon icon="mdi-pencil" class="mr-2"></v-icon>
                    {{ t('assembly.editAssemblyBtn') }}
                  </v-btn>
                  <v-divider vertical></v-divider>
                  <AssemblySettingPanel :id="detailData.uuid"
                                        :data="detailData || {}"
                                        @import-data="onImportFrontendData"
                                        @change="getAssemblyDetail">
                    <v-btn variant="flat" class="h-100">
                      <v-icon icon="mdi-cog"></v-icon>
                    </v-btn>
                  </AssemblySettingPanel>
                </v-btn-group>
              </template>
            </v-row>

            <div class="d-flex ga-2">
              <v-chip-group column>
                <v-chip v-if="detailData.isOwner">
                  {{ t('assembly.owner') }}
                </v-chip>
                <v-chip v-else-if="detailData.isCollaborator" color="amber" variant="tonal">
                  {{ t('assembly.collaborator') }}
                </v-chip>
                <v-chip v-if="detailData.isPassword">
                  {{ t('assembly.hasPassword') }}
                </v-chip>
                <v-chip>
                  <v-icon start icon="mdi-eye-outline"></v-icon>
                  {{ browseCount.total || 0 }}
                  <span v-if="browseCount.today" class="opacity-60 ml-1">+{{ browseCount.today }}</span>
                </v-chip>
                <v-chip>
                  <v-icon start icon="mdi-thumb-up-outline"></v-icon>
                  {{ likeCount || 0 }}
                </v-chip>
                <v-chip
                    :to="`/assembly/browse/${detailData.cloningUuid}/detail`"
                    target="_blank"
                    v-if="detailData.cloningUuid">
                  <v-icon start icon="mdi-source-fork"></v-icon>
                  {{ t('assembly.byCloningUuid') }}<template v-if="detailData.cloningName">: {{ detailData.cloningName }}</template>
                </v-chip>

                <AssemblyTagChip
                    class="mr-2 mb-2 pt-1 pb-1 pl-5 pr-5"
                    v-for="(i, index) in detailData.tags"
                    :key="index"
                    :tag="i"/>
              </v-chip-group>
            </div>
          </div>
        </div>
      </v-container>
    </template>
  </v-card>
  <v-divider opacity=".06"></v-divider>

  <!-- 装配预览 S -->
  <AssemblyMainSubjectView
      ref="assemblyMainSubjectView"
      v-if="detailData.isVisibility"
      v-model="detailData"
      @ready="onAssemblyMainViewReady"
      :perfect-display="true"
      :assembly-background="detailData.assembly.attr && detailData.assembly.attr.backgroundPresentation"></AssemblyMainSubjectView>
  <!-- 装配预览 E -->

  <v-container v-if="detailData.isVisibility">
    <AdsWidget id="assembly-detail-up"></AdsWidget>

    <div class="mt-2">
      <v-row>
        <v-col cols="12" sm="12" lg="8" xl="8">
          <div class="ga-2 mb-6" v-if="detailData.tags">
            <AssemblyTagChip
                class="mr-2 mb-2 pt-1 pb-1 pl-5 pr-5"
                v-for="(i, index) in detailData.tags"
                :key="index"
                :tag="i"/>
          </div>

          <Textarea class="mt-5 mb-2"
                    :toolbarAffix="true"
                    :readonly="true"
                    :toolbar="['emote', 'item', 'ship', 'mod', 'ultimate', 'mastery', 'mapLocation', 'npc', 'enemy', 'quest']"
                    v-model="detailData.description"
                    :placeholder="t('assembly.publish.descriptionPlaceholder')"></Textarea>

          <AdsWidget class="my-5" id="assembly-detail-content"></AdsWidget>

          <template v-if="detailData.assembly.attr.isComment">
            <CommentWidget :id="detailData.uuid" :placeholder="t('assembly.commentPlaceholder')"
                           type="assembly"></CommentWidget>
          </template>
        </v-col>
        <v-col cols="12" sm="12" lg="4" xl="4">
          <v-row align="center">
            <v-col>
              <v-icon icon="mdi-account"></v-icon>
              {{ t('assembly.browse.createdUser') }}
            </v-col>
            <v-col cols="auto">
              <router-link :to="{ name: 'AccountSpace', params: { id: detailData.userId } }" v-if="detailData.userId">
                <AccountCardWidget :id="detailData.userId">
                  <v-card v-if="detailData.userAvatar" class="mr-1">
                    <UserAvatar size="25" :src="detailData.userAvatar"></UserAvatar>
                  </v-card>
                  <p class="u text-amber">{{ detailData.alternativeName || detailData.username || t('assembly.anonymous') }}</p>
                </AccountCardWidget>
              </router-link>
            </v-col>
          </v-row>

          <v-row align="center" v-if="detailData.collaboratorsDetail && detailData.collaboratorsDetail.length > 0">
            <v-col>
              <v-icon icon="mdi-account-multiple-outline"></v-icon>
              {{ t('assembly.collaborator') }}
            </v-col>
            <v-col cols="auto">
              <div class="d-flex align-center flex-wrap ga-1">
                <router-link
                    v-for="collab in detailData.collaboratorsDetail"
                    :key="collab.uuid"
                    :to="{ name: 'AccountSpace', params: { id: collab.uuid } }"
                    :title="collab.alternativeName || collab.username">
                  <AccountCardWidget :id="collab.uuid">
                    <v-card>
                      <UserAvatar size="25" :src="collab.userAvatar"></UserAvatar>
                    </v-card>
                  </AccountCardWidget>
                </router-link>
              </div>
            </v-col>
          </v-row>

          <v-row align="center">
            <v-col>
              <v-icon icon="mdi-calendar-range"></v-icon>
              {{ t('assembly.browse.filter.createdTime') }}
            </v-col>
            <v-col cols="auto">
              <TimeView :time="detailData.createdTime" v-if="detailData.createdTime">
              </TimeView>
            </v-col>
          </v-row>

          <v-row align="center" class="mb-4">
            <v-col>
              <v-icon icon="mdi-calendar-range"></v-icon>
              {{ t('assembly.browse.filter.updatedTime') }}
            </v-col>
            <v-col cols="auto">
              <TimeView :time="detailData.updatedTime" v-if="detailData.updatedTime">
              </TimeView>
            </v-col>
          </v-row>

          <AffixContainerView>
            <VerticalScrollList>
              <AssemblyTagsWidget
                v-model="detailData.tags"
                :readonly="true"></AssemblyTagsWidget>
            </VerticalScrollList>
          </AffixContainerView>
        </v-col>
      </v-row>
    </div>
  </v-container>

  <v-container v-if="!detailData.isPassword && !detailData.isVisibility && !detailData.assembly">
    <AdsWidget class="my-5" id="none"></AdsWidget>

    <v-card variant="text" class="pa-10 text-center">
      <v-icon icon="mdi-alert-circle-outline" class="text-amber" size="120"></v-icon>
      <h1 class="mt-10">{{ t('assembly.detail.notFoundTitle') }}</h1>
      <p>{{ t('assembly.detail.notFoundDescPrefix') }}
        <v-chip density="compact">{{ route.params.uuid }}</v-chip>
        {{ t('assembly.detail.notFoundDescSuffix') }}
      </p>
    </v-card>
  </v-container>
  <v-container v-else-if="detailData.isPassword">
    <v-card variant="text" class="pa-10 text-center">
      <v-icon icon="mdi-alert-circle-outline" class="text-amber" size="120"></v-icon>
      <h1 class="mt-10">{{ t('assembly.detail.passwordRequiredTitle') }}</h1>
      <p>{{ t('assembly.detail.passwordRequiredDesc') }}</p>

      <div class="mt-8">
        <v-text-field placeholder="******" class="ma-auto" v-model="password" maxlength="32" max-width="400">
          <template v-slot:append-inner>
            <v-btn @click="onPenPassword">{{ t('basic.button.submit') }}</v-btn>
          </template>
        </v-text-field>
      </div>
    </v-card>
  </v-container>

  <!-- 克隆配装确认弹窗 S -->
  <v-dialog v-model="cloneConfirmDialog" max-width="440">
    <v-card border rounded="lg">
      <v-card-title class="d-flex align-center ga-2 pt-4 px-4 pb-2">
        <v-icon color="amber" icon="mdi-content-copy"></v-icon>
        <span class="text-subtitle-1 font-weight-bold">{{ t('assembly.cloneConfirmTitle', '克隆配装确认') }}</span>
      </v-card-title>
      <v-card-text class="text-body-2 pt-2 px-4 pb-4 text-medium-emphasis">
        {{ t('assembly.cloneConfirmContent', '确定要将此配装克隆到您的账户吗？克隆后将为您创建一个可独立编辑的配装副本。') }}
      </v-card-text>
      <v-divider></v-divider>
      <v-card-actions class="px-4 py-3">
        <v-spacer></v-spacer>
        <v-btn variant="text" @click="cloneConfirmDialog = false">
          {{ t('basic.button.cancel') }}
        </v-btn>
        <v-btn color="amber" variant="tonal" :loading="cloneLoading" @click="onConfirmClone">
          {{ t('basic.button.submit') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <!-- 克隆配装确认弹窗 E -->
</template>

<style scoped lang="less">

</style>
