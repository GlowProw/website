<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import languagesConfig from "@/config/languages";
import {useNoticeStore} from "~/stores/noticeStore";
import {useAuthStore} from "~/stores/userAccountStore";

import AssemblyDataProcessing from "@/assets/sripts/assembly_data_processing";
import {handleApiError} from "@/assets/sripts/error_handler";
import {apis, assemblyViewConfig} from "@/assets/sripts/index";
import MasteryDataProcessing from "@/assets/sripts/mastery_data_processing";
import WarehouseDataProcessing from "@/assets/sripts/warehouse_data_processing";
import WheelDataProcessing from "@/assets/sripts/wheel_data_processing";
import type {SimpleUserItem} from "@/assets/types/Assembly";

import VerticalScrollList from "./VerticalScrollList.vue";
import ImgView from "@/components/ImgView.vue";
import UserAvatar from "@/components/UserAvatar.vue";

const {t, messages} = useI18n(),
    route = useRoute(),
    router = useRouter(),
    notice = useNoticeStore(),
    authStore = useAuthStore(),
    props = withDefaults(defineProps<{ modelValue: any, isShowDelete?: boolean }>(), {
      isShowDelete: true
    })

const MAX_COLLABORATORS = 25;
const isOwnerUser = computed(() => props.modelValue?.isOwner !== false);
const currentAssemblyUuid = computed(() => String(props.modelValue?.uuid || route.params?.uuid || route.params?.uid || ''));

// 合作创作者相关状态
const collaboratorSearch = ref('');
const collaboratorSearchLoading = ref(false);
const collaboratorSearchResults = ref<SimpleUserItem[]>([]);
const collaboratorProfiles = ref<Record<string, SimpleUserItem>>({});
let collaboratorSearchTimer: any = null;

// 转移所有权相关状态
const transferDialog = ref(false);
const transferSearch = ref('');
const transferSearchLoading = ref(false);
const transferSearchResults = ref<SimpleUserItem[]>([]);
const transferTargetUser = ref<SimpleUserItem | null>(null);
const transferConfirmed = ref(false);
const transferLoading = ref(false);
let transferSearchTimer: any = null;

const collaboratorIds = computed<string[]>({
  get() {
    const list = props.modelValue?.assembly?.attr?.collaborators;
    return Array.isArray(list) ? list : [];
  },
  set(val: string[]) {
    if (!props.modelValue?.assembly) return;
    if (!props.modelValue.assembly.attr) props.modelValue.assembly.attr = {};
    props.modelValue.assembly.attr.collaborators = val.slice(0, MAX_COLLABORATORS);
  }
});

// 同步后端返回的 collaboratorsDetail 到本地展示缓存
watch(() => props.modelValue?.collaboratorsDetail, (list) => {
  if (!Array.isArray(list)) return;
  const next = { ...collaboratorProfiles.value };
  for (const u of list) {
    if (u?.uuid) {
      next[String(u.uuid)] = {
        uuid: String(u.uuid),
        username: u.username || String(u.uuid),
        userAvatar: u.userAvatar || null,
      };
    }
  }
  collaboratorProfiles.value = next;
}, { immediate: true, deep: true });

/**
 * 兼容自动补全列表项与原始用户对象两种数据形态
 * @param item 列表项或原始用户
 */
const unwrapUserItem = (item: any): SimpleUserItem => {
  return (item?.raw ?? item ?? {}) as SimpleUserItem;
};

/**
 * 按关键词检索用户并写入指定结果容器，过滤掉当前登录用户
 * @param keyword 搜索关键词
 * @param loadingRef 加载状态引用
 * @param resultsRef 结果容器引用
 */
const runUserSearch = async (
  keyword: string,
  loadingRef: typeof collaboratorSearchLoading,
  resultsRef: typeof collaboratorSearchResults
) => {
  const kw = String(keyword || '').trim();
  if (!kw) {
    resultsRef.value = [];
    return;
  }
  try {
    loadingRef.value = true;
    const res = await apis.userApi().searchUsers(kw, 10);
    const list = res?.data?.data || res?.data || [];
    const selfId = String((authStore.user as any)?.userId || (authStore.user as any)?.uuid || '');
    resultsRef.value = Array.isArray(list)
      ? list.filter((u: any) => u?.uuid && String(u.uuid) !== selfId)
      : [];
  } catch {
    resultsRef.value = [];
  } finally {
    loadingRef.value = false;
  }
};

/**
 * 记录搜索关键词并做防抖后的用户检索
 * @param val 输入框中的关键词
 */
const onCollaboratorSearchChange = (val: string) => {
  collaboratorSearch.value = val;
  clearTimeout(collaboratorSearchTimer);
  collaboratorSearchTimer = setTimeout(() => {
    runUserSearch(val, collaboratorSearchLoading, collaboratorSearchResults);
  }, 300);
};

/**
 * 同步选中的合作创作者，缓存资料用于输入框内展示，并限制最多可选人数
 * @param val 当前选中的用户标识列表
 */
const onCollaboratorsChange = (val: string[] | null) => {
  let list = Array.isArray(val) ? val.map((uid) => String(uid)) : [];
  if (list.length > MAX_COLLABORATORS) {
    notice.warning(t('assembly.setting.collaboratorLimitReached', { max: MAX_COLLABORATORS }));
    list = list.slice(0, MAX_COLLABORATORS);
  }

  const next = { ...collaboratorProfiles.value };
  for (const uid of list) {
    if (next[uid]) continue;
    const found = collaboratorSearchResults.value.find((item) => String(item.uuid) === uid);
    if (found) next[uid] = found;
  }

  collaboratorProfiles.value = next;
  collaboratorIds.value = list;
};

const openTransferDialog = () => {
  transferTargetUser.value = null;
  transferSearch.value = '';
  transferSearchResults.value = [];
  transferConfirmed.value = false;
  transferDialog.value = true;
};

const onTransferSearchChange = (val: string) => {
  transferSearch.value = val;
  clearTimeout(transferSearchTimer);
  transferSearchTimer = setTimeout(() => {
    runUserSearch(val, transferSearchLoading, transferSearchResults);
  }, 300);
};

const submitTransferOwnership = async () => {
  const uuid = currentAssemblyUuid.value;
  const target = transferTargetUser.value;
  if (!uuid || !target?.uuid || !transferConfirmed.value) return;

  try {
    transferLoading.value = true;
    const res = await apis.assemblyApi().transferAssemblyOwnership(uuid, target.uuid);
    const d = res?.data;
    notice.success(t(`basic.tips.${d?.code || 'assembly.transfer.ok'}`));
    transferDialog.value = false;
    await router.push('/assembly');
  } catch (e) {
    handleApiError(e, notice, t, { component: 'AssmblySettingWidget' });
  } finally {
    transferLoading.value = false;
  }
};

let emit = defineEmits(['update:modelValue']),
    settingConfig = ref({
      visibilitys: [
        {
          label: t('assembly.setting.publicly'),
          value: 'publicly'
        },
        {
          label: t('assembly.setting.private'),
          value: 'private'
        }
      ]
    }),
    delAssemblyLoading = ref(false),
    deleteDialog = ref(false),
    tabValue = ref('common')

let languages = computed(() => {
      return languagesConfig.child.map(item => ({
        label: item.label,
        value: item.value
      }));
    }),
    /**
     * 语言友好标签解析（兼容下划线和连字符格式）
     */
    getLanguageLabel = (val: any) => {
      if (!val) return "";
      const raw = typeof val === 'object' ? (val.value || val.title || '') : String(val);
      const normalized = raw.replace("_", "-").toLowerCase();
      const found = languagesConfig.child.find((item) => item.value.toLowerCase() === normalized);
      return found ? found.label : raw;
    },
    // 密码是否已设置：保存后立即切换按钮状态，无需等待重新拉取
    passwordOperated = ref<'none' | 'set' | null>(null),
    passwordDialog = ref(false),
    passwordMode = ref<'set' | 'change'>('set'),
    passwordValue = ref(''),
    // 属性背景图选择器
    imagePicker = ref()

const hasPassword = computed(() => {
  if (passwordOperated.value === 'none') return false
  if (passwordOperated.value === 'set') return true

  return !!(props.modelValue.password || props.modelValue.assembly.attr.password)
})

const passwordInvalid = computed(() => {
  const value = passwordValue.value
  if (!value) return false

  return value.length < 6 || value.length > 32 || !/^[a-zA-Z0-9_]+$/.test(value)
})

/**
 * 打开密码设置/更改弹窗
 * @param mode 设置新密码或更改已有密码
 */
const openPasswordDialog = (mode: 'set' | 'change') => {
  passwordMode.value = mode
  passwordValue.value = ''
  passwordDialog.value = true
}

/**
 * 提交密码设置或更改
 */
const submitPassword = () => {
  if (!passwordValue.value || passwordInvalid.value) return

  props.modelValue.assembly.attr.password = passwordValue.value
  passwordOperated.value = 'set'
  passwordDialog.value = false
}

/**
 * 删除配装密码
 */
const deletePassword = () => {
  // 传 null 交由保存流程转换为清空密码
  props.modelValue.assembly.attr.password = null
  passwordOperated.value = 'none'
}

/**
 * 复制带密码的配装访问链接
 */
const copyPasswordLink = async () => {
  const pwd = props.modelValue?.assembly?.attr?.password || props.modelValue?.password || ''
  if (!pwd) {
    notice.warning(t('assembly.setting.noPasswordWarning'))
    return
  }
  const uuid = props.modelValue?.uuid || route.params?.uuid || route.params?.uid
  if (!uuid) {
    notice.error(t('assembly.setting.notFoundAssemblyId'))
    return
  }
  const lang = (route.params?.lang as string) || 'zh-CN'
  const resolved = router.resolve({
    name: 'AssemblyDetail',
    params: { lang, uuid: String(uuid) },
    query: { password: pwd }
  })
  const url = `${window.location.origin}${resolved.href}`
  try {
    await navigator.clipboard.writeText(url)
    notice.success(t('assembly.setting.copyPasswordLinkSuccess'))
  } catch (err) {
    handleApiError(err, notice, t, { component: 'AssmblySettingWidget' })
  }
}

// 确保子模块的默认属性与可见性字段初始化并保持同步
watch(() => props.modelValue, (val) => {
  if (!val) return
  for (const key of ['wheel', 'warehouse', 'mastery'] as const) {
    if (val[key]) {
      if (!val[key].attr) val[key].attr = {}
      if (val[key].attr.isShowTab === undefined) {
        val[key].attr.isShowTab = true
      }
      if (!val[key].visibility) {
        val[key].visibility = val[key].attr.visibility || 'publicly'
      } else if (val[key].attr.visibility !== val[key].visibility) {
        val[key].attr.visibility = val[key].visibility
      }
    }
  }
}, { immediate: true, deep: true })

/**
 * 选择属性背景图
 */
const onBackgroundChange = () => {
  imagePicker.value?.openPanel(props.modelValue.assembly.attr.backgroundPresentation || '')
}

/**
 * 接收图片选择结果
 * @param src 图片地址
 */
const onBackgroundPicked = (src: string) => {
  props.modelValue.assembly.attr.backgroundPresentation = src
}


watch(() => props.modelValue.value, (value, oldValue) => {
  const changes = {}
  for (const key in value) {
    if (!isEqual(value[key], oldValue[key])) {
      changes[key] = value[key]
    }
  }

  if (Object.keys(changes).length > 0) {
    emit('update:modelValue', {...props.modelValue, ...changes})
  }
}, {flush: 'sync'})

const isEqual = (a, b) => {
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * 删除配装
 */
const delAssembly = async () => {
  try {
    const uuid = props.modelValue.uuid;
    delAssemblyLoading.value = true

    const result = await apis.assemblyApi().deleteAssembly(<string>uuid),
        d = result.data;

    await router.push("/assembly")

    notice.success(t(`basic.tips.${d.code}`))
  } catch (e) {
    handleApiError(e, notice, t, {component: 'AssmblySettingWidget'})
  } finally {
    delAssemblyLoading.value = false
    deleteDialog.value = false
  }
}

const isDebug = computed(() => (route as any)?.query?.debug)

defineOptions({
  name: 'AssmblySettingWidget'
})
</script>

<template>
  <v-row no-gutters>
    <v-col cols="2">
      <v-tabs
          class="pa-0 w-100"
          v-model="tabValue"
          direction="vertical">
        <v-tab :text="t('assembly.setting.general')"
               value="common">
        </v-tab>
        <v-tab :text="t(`assembly.additions.${i}`)"
               :value="i"
               :disabled="!modelValue[i]"
               v-for="(i,index) in assemblyViewConfig.onlyRead"
               :key="index">
        </v-tab>
      </v-tabs>
    </v-col>
    <v-divider vertical opacity=".06"></v-divider>
    <v-col>
      <v-card elevation="0" class="pa-5" variant="text">
        <VerticalScrollList :is-mask="true">
          <v-tabs-window v-model="tabValue">
            <v-tabs-window-item value="common">
              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.usePassword') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.passwordDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <template v-if="isDebug">
                    {{ modelValue.assembly.attr.password }}
                  </template>

                  <v-btn v-if="!hasPassword"
                         variant="flat"
                         class="bg-amber text-black"
                         @click="openPasswordDialog('set')">
                    {{ t('basic.button.setting') }}
                  </v-btn>

                  <template v-else>
                    <v-btn variant="flat" class="bg-amber text-black" @click="openPasswordDialog('change')">
                      {{ t('basic.button.change') }}
                    </v-btn>
                    <v-btn variant="flat" class="bg-red" @click="deletePassword">
                      {{ t('basic.button.delete') }}
                    </v-btn>
                  </template>

                  <v-btn
                      variant="tonal"
                      class="text-amber"
                      :disabled="!hasPassword"
                      @click="copyPasswordLink">
                    {{ t('assembly.setting.copyPasswordLink') }}
                  </v-btn>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.anonymous') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.anonymousDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isAnonymous"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.comments') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.commentsDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isComment"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.likes') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.likesDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isLike"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.allowClone') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.allowCloneDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isAllowClone"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.allowSearch') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.allowSearchDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isAllowSearch"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-divider class="my-6"></v-divider>

              <!-- 合作创作 -->
              <v-row align="center">
                <v-col cols="12" lg="6">
                  <div class="d-flex align-center ga-2">
                    <b>{{ t('assembly.setting.collaborators') }}</b>
                    <v-chip size="x-small" color="amber" variant="tonal">
                      {{ collaboratorIds.length }} / {{ MAX_COLLABORATORS }}
                    </v-chip>
                  </div>
                  <p class="text-caption">{{ t('assembly.setting.collaboratorsDescription', { max: MAX_COLLABORATORS }) }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="12" lg="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 300px">
                  <v-autocomplete
                      :model-value="collaboratorIds"
                      :search="collaboratorSearch"
                      :items="collaboratorSearchResults"
                      :loading="collaboratorSearchLoading"
                      :readonly="!isOwnerUser"
                      item-title="username"
                      item-value="uuid"
                      multiple
                      chips
                      closable-chips
                      hide-selected
                      no-filter
                      density="compact"
                      variant="outlined"
                      hide-details
                      :placeholder="isOwnerUser ? t('assembly.setting.collaboratorsSearchPlaceholder') : t('assembly.setting.collaboratorsEmpty')"
                      @update:search="onCollaboratorSearchChange"
                      @update:model-value="onCollaboratorsChange">
                    <template v-slot:chip="{ props: chipProps, internalItem }">
                      <v-chip v-bind="chipProps" size="small">
                        <template v-slot:prepend>
                          <UserAvatar :src="collaboratorProfiles[String(internalItem.value)]?.userAvatar" :size="18" class="mr-1"></UserAvatar>
                        </template>
                        {{ collaboratorProfiles[String(internalItem.value)]?.username || internalItem.value }}
                      </v-chip>
                    </template>
                    <template v-slot:item="{ props: itemProps, item }">
                      <v-list-item v-bind="itemProps" :title="unwrapUserItem(item).username" :subtitle="unwrapUserItem(item).uuid">
                        <template v-slot:prepend>
                          <UserAvatar :src="unwrapUserItem(item).userAvatar" :size="24" class="mr-2"></UserAvatar>
                        </template>
                      </v-list-item>
                    </template>
                  </v-autocomplete>
                </v-col>
              </v-row>

              <!-- 转移配装所有权（仅当前所有者在编辑已有配装时可见） -->
              <v-row align="center" v-if="isOwnerUser && currentAssemblyUuid" class="mt-4">
                <v-col cols="12" lg="6">
                  <b class="text-error">{{ t('assembly.setting.transferOwnership') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.transferOwnershipDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="12" lg="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-btn
                      class="bg-red"
                      prepend-icon="mdi-account-switch-outline"
                      @click="openTransferDialog">
                    {{ t('assembly.setting.transferOwnershipBtn') }}
                  </v-btn>
                </v-col>
              </v-row>

              <!-- 删除配装（仅当前所有者可见） -->
              <v-row align="center" v-if="isShowDelete && isOwnerUser" class="mt-4">
                <v-col cols="auto">
                  <b class="text-error">{{ t('basic.button.delete') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.deleteDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-btn
                      class="bg-red"
                      @click="deleteDialog = true"
                      :loading="delAssemblyLoading">
                    {{ t('basic.button.delete') }}
                  </v-btn>
                </v-col>
              </v-row>
            </v-tabs-window-item>

            <v-tabs-window-item value="assembly">
              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.visibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.visibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      item-title="label"
                      v-model="modelValue.assembly.visibility"
                      :items="settingConfig.visibilitys"
                      :label="t('assembly.setting.selectVisibility')"
                  ></v-select>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.language') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.languageDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      item-title="label"
                      item-value="value"
                      v-model="modelValue.assembly.attr.language"
                      multiple
                      :items="languages"
                      :label="t('assembly.setting.selectLanguage')">
                    <template v-slot:selection="{ item }">
                      <v-chip size="small" class="mr-1">
                        {{ getLanguageLabel(item.value || item) }}
                      </v-chip>
                    </template>
                  </v-select>
                </v-col>
              </v-row>

              <v-row align="start">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.backgroundImage') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.backgroundImageDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 240px">
                  <v-card border class="pa-2 w-100" min-width="280px">
                    <div class="background-preview mb-2">
                      <v-img
                          v-if="modelValue.assembly.attr.backgroundPresentation"
                          :src="modelValue.assembly.attr.backgroundPresentation"
                          :alt="t('assembly.setting.backgroundImageAlt')"
                          height="120"
                          cover
                          class="rounded"
                      ></v-img>
                      <div v-else class="d-flex align-center justify-center fill-height text-medium-emphasis">
                        <v-icon icon="mdi-image-outline" size="40"></v-icon>
                      </div>
                    </div>

                    <v-btn variant="flat" class="bg-amber text-black" @click="onBackgroundChange">
                      {{ t('basic.button.change') }}
                    </v-btn>
                  </v-card>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.showItemName') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.showItemNameDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isShowItemName"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center" v-show="modelValue.assembly.attr.isShowItemName">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.showFullName') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.showFullNameDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isFullName"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.showWeaponIconArray') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.showWeaponIconArrayDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.assembly.attr.isShowWeaponIconArray"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"
                  ></v-checkbox>
                </v-col>
              </v-row>

              <v-divider class="mt-10 mb-10">{{ t('assembly.setting.other') }}</v-divider>

              <v-row align="center">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.rendererVersion') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.rendererVersionDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      :placeholder="t('assembly.setting.selectVersion')"
                      :items="AssemblyDataProcessing.versions"
                      v-model="modelValue.assembly.attr.assemblyUseVersion"
                      :label="t('assembly.setting.version')"
                  ></v-select>
                </v-col>
              </v-row>
            </v-tabs-window-item>

            <v-tabs-window-item value="wheel">
              <v-row align="center" v-if="modelValue.wheel">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.visibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.visibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      item-title="label"
                      v-model="modelValue.wheel.visibility"
                      :items="settingConfig.visibilitys"
                      :label="t('assembly.setting.selectVisibility')"></v-select>
                </v-col>
              </v-row>

              <v-row align="center" v-if="modelValue.wheel?.attr">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.tabVisibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.tabVisibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.wheel.attr.isShowTab"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center" v-if="modelValue.wheel?.attr">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.wheelRendererVersion') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.wheelRendererVersionDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      :placeholder="t('assembly.setting.selectVersion')"
                      :items="WheelDataProcessing.versions"
                      v-model="modelValue.wheel.attr.wheelUseVersion"
                      :label="t('assembly.setting.version')"></v-select>
                </v-col>
              </v-row>
            </v-tabs-window-item>

            <v-tabs-window-item value="warehouse">
              <v-row align="center" v-if="modelValue.warehouse">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.visibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.visibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      item-title="label"
                      v-model="modelValue.warehouse.visibility"
                      :items="settingConfig.visibilitys"
                      :label="t('assembly.setting.selectVisibility')"></v-select>
                </v-col>
              </v-row>

              <v-row align="center" v-if="modelValue.warehouse?.attr">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.tabVisibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.tabVisibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.warehouse.attr.isShowTab"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center" v-if="modelValue.warehouse?.attr">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.warehouseRendererVersion') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.warehouseRendererVersionDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      :placeholder="t('assembly.setting.selectVersion')"
                      :items="WarehouseDataProcessing.versions"
                      v-model="modelValue.warehouse.attr.warehouseUseVersion"
                      :label="t('assembly.setting.version')"></v-select>
                </v-col>
              </v-row>
            </v-tabs-window-item>

            <v-tabs-window-item value="mastery">
              <v-row align="center" v-if="modelValue.mastery">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.visibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.visibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      item-title="label"
                      v-model="modelValue.mastery.visibility"
                      :items="settingConfig.visibilitys"
                      :label="t('assembly.setting.selectVisibility')"></v-select>
                </v-col>
              </v-row>

              <v-row align="center" v-if="modelValue.mastery?.attr">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.tabVisibility') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.tabVisibilityDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2">
                  <v-checkbox
                      v-model="modelValue.mastery.attr.isShowTab"
                      density="compact"
                      class="my-0"
                      hide-details
                      :label="t('assembly.setting.enable')"></v-checkbox>
                </v-col>
              </v-row>

              <v-row align="center" v-if="modelValue.mastery?.attr">
                <v-col cols="auto">
                  <b>{{ t('assembly.setting.masteryRendererVersion') }}</b>
                  <p class="text-caption">{{ t('assembly.setting.masteryRendererVersionDescription') }}</p>
                </v-col>
                <v-col></v-col>
                <v-col cols="auto" class="d-flex align-center flex-wrap ga-2" style="min-width: 200px">
                  <v-select
                      :placeholder="t('assembly.setting.selectVersion')"
                      :items="MasteryDataProcessing.versions"
                      v-model="modelValue.mastery.attr.masteryUseVersion"
                      :label="t('assembly.setting.version')"></v-select>
                </v-col>
              </v-row>
            </v-tabs-window-item>
          </v-tabs-window>
        </VerticalScrollList>
      </v-card>
    </v-col>
  </v-row>

  <!-- 删除确认对话框 -->
  <v-dialog v-model="deleteDialog" max-width="500">
    <v-card>
      <v-card-title class="text-h5">{{ t('assembly.setting.deleteConfirmation') }}</v-card-title>
      <v-card-text>{{ t('assembly.setting.deleteWarning') }}</v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="deleteDialog = false">{{ t('basic.button.cancel') }}</v-btn>
        <v-btn color="red" @click="delAssembly" :loading="delAssemblyLoading">{{ t('basic.button.submit') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- 密码设置/更改对话框 -->
  <v-dialog v-model="passwordDialog" max-width="500">
    <v-card>
      <v-card-title class="text-h5">
        {{ passwordMode === 'set' ? t('assembly.setting.usePassword') : t('basic.button.change') }}
      </v-card-title>
      <v-card-text>
        <v-text-field
            v-model="passwordValue"
            :label="t('assembly.setting.passwordInput')"
            :placeholder="passwordMode === 'change' ? '******' : ''"
            :error="passwordInvalid"
            :error-messages="passwordInvalid ? [t('assembly.setting.passwordHint')] : []"
            autocomplete="new-password"
            persistent-hint
            :hint="t('assembly.setting.passwordHint')"
            density="comfortable"
            maxlength="32"
        ></v-text-field>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="passwordDialog = false">{{ t('basic.button.cancel') }}</v-btn>
        <v-btn color="amber" class="text-black"
               :disabled="!passwordValue || passwordInvalid"
               @click="submitPassword">
          {{ t('basic.button.submit') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- 转移配装所有权确认对话框 -->
  <v-dialog v-model="transferDialog" max-width="520">
    <v-card>
      <v-card-title class="text-h6 d-flex align-center ga-2">
        <v-icon icon="mdi-account-switch-outline" color="warning"></v-icon>
        {{ t('assembly.setting.transferOwnershipConfirmTitle') }}
      </v-card-title>
      <v-card-text>
        <v-alert type="warning" variant="tonal" density="compact" class="mb-4 text-caption">
          {{ t('assembly.setting.transferOwnershipWarning') }}
        </v-alert>

        <v-autocomplete
            v-model="transferTargetUser"
            :search="transferSearch"
            :items="transferSearchResults"
            :loading="transferSearchLoading"
            item-title="username"
            item-value="uuid"
            return-object
            clearable
            no-filter
            density="comfortable"
            variant="outlined"
            :label="t('assembly.setting.transferOwnershipTargetLabel')"
            :placeholder="t('assembly.setting.transferOwnershipSearchPlaceholder')"
            @update:search="onTransferSearchChange">
          <template v-slot:item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps" :title="unwrapUserItem(item).username" :subtitle="unwrapUserItem(item).uuid">
              <template v-slot:prepend>
                <UserAvatar :src="unwrapUserItem(item).userAvatar" :size="24" class="mr-2" />
              </template>
            </v-list-item>
          </template>
        </v-autocomplete>

        <v-checkbox
            v-model="transferConfirmed"
            color="warning"
            density="compact"
            hide-details
            class="mt-2"
            :disabled="!transferTargetUser"
            :label="t('assembly.setting.transferOwnershipConfirmCheck', { user: transferTargetUser?.username || '-' })">
        </v-checkbox>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="transferDialog = false">{{ t('basic.button.cancel') }}</v-btn>
        <v-btn
            color="warning"
            variant="flat"
            :disabled="!transferTargetUser || !transferConfirmed"
            :loading="transferLoading"
            @click="submitTransferOwnership">
          {{ t('assembly.setting.transferOwnershipConfirmBtn') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- 属性背景图选择：复用媒体库/链接/上传三合一选择器 -->
  <ImgView ref="imagePicker" @finish="onBackgroundPicked"></ImgView>
</template>

<style scoped lang="less">
.background-preview {
  height: 120px;
  overflow: hidden;
  border-radius: 4px;
  background: rgb(255 255 255 / 4%);
}
</style>
