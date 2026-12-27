<script setup lang="ts">
import {useI18n} from "vue-i18n";
import {computed, nextTick, onBeforeUnmount, onMounted, type Ref, ref, toRaw, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {v6 as uuidv6} from "uuid";

import {apis, confirmDialog, formatDateInUserTimezone, storageIntermediateTransfer} from "@/assets/sripts";
import {StorageIntermediateTransferSaveType} from "@/assets/sripts/storage_assembly";
import {
  deleteAssemblyDraft,
  draftMatchesContext,
  getAssemblyDraft,
  getQuickDraftId,
  isDraftContentEqual,
  listAssemblyDrafts,
  saveAssemblyDraft,
  unwrapDraftSection,
  type AssemblyDraftRecord,
  type AssemblyDraftType
} from "@/assets/sripts/assembly_draft";
import {useNoticeStore} from "~/stores/noticeStore";
import {useAppStore} from "~/stores/appStore";

import EmptyView from "@/components/EmptyView.vue";
import Silk from "@/components/Silk.vue";
import Loading from "@/components/Loading.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import AssemblyDataProcessing from "@/assets/sripts/assembly_data_processing";
import WheelDataProcessing from "@/assets/sripts/wheel_data_processing";
import WarehouseDataProcessing from "@/assets/sripts/warehouse_data_processing";
import MasteryDataProcessing from "@/assets/sripts/mastery_data_processing";
import AssemblyMainSubjectView from "@/components/AssemblyMainSubjectView.vue";
import Textarea from "@/components/textarea/index.vue";
import AssemblyTagsWidget from "@/components/AssemblyTagsWidget.vue";
import AssemblySettingWidget from "@/components/AssmblySettingWidget.vue";
import AssemblyTagChip from "@/components/AssemblyTagChip.vue";
import {handleApiError} from "@/assets/sripts/error_handler";
import {usePageHotkeys} from "@/assets/sripts/page_hotkeys";
import AffixContainerView from "@/components/AffixContainerView.vue";
import {cancelAndBack} from "@/assets/sripts/navigation";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const {t, locale} = useI18n(),
    {asString, sanitizeString} = useI18nUtils(),
    route = useRoute(),
    router = useRouter(),
    notice = useNoticeStore(),
    noticeStore = useNoticeStore(),
    appStore = useAppStore(),
    assemblyDataProcessing = new AssemblyDataProcessing();

let
    assemblyLoading = ref(false),
    submitLoading = ref(false),
    assemblyDetailData: Ref<any> = ref({}),
    assemblyMainSubjectView: Ref<any> = ref(null),

    draftModel = ref(false),
    draftNewSaveModel = ref(false),
    draftConflictModel = ref(false),
    pendingConflictDraft: Ref<AssemblyDraftRecord | null> = ref(null),
    newDraftName = ref(''),
    draftList: Ref<AssemblyDraftRecord[]> = ref([]),
    draftSaveQuickArchivingLoading = ref(false),
    draftSaveLoading = ref(false),
    shareData: Ref<any> = ref({
      assembly: {},
      warehouse: {},
      wheel: {},
      mastery: {}
    }),

    publishData = ref<any>({
      uuid: '',
      name: '',
      description: '',
      assembly: {
        visibility: 'publicly',
        tags: [],
        attr: {
          password: '',
          assemblyUseVersion: AssemblyDataProcessing.nowVersion,
          language: locale.value,
          isComment: true,
          isLike: true
        }
      },
      wheel: {
        visibility: 'publicly',
        attr: {
          wheelUseVersion: WheelDataProcessing.nowVersion,
          visibility: 'publicly',
          isShowTab: true
        }
      },
      warehouse: {
        visibility: 'publicly',
        attr: {
          warehouseUseVersion: WarehouseDataProcessing.nowVersion,
          visibility: 'publicly',
          isShowTab: true
        }
      },
      mastery: {
        visibility: 'publicly',
        attr: {
          masteryUseVersion: MasteryDataProcessing.nowVersion,
          visibility: 'publicly',
          isShowTab: true
        }
      }
    }),

    formRules = {
      name: [
        (v: any) => !!(v && v.trim()) || t('basic.assembly.publish.nameRequired'),
        (v: any) => (!v || (v.trim().length >= 2 && v.trim().length <= 100)) || t('basic.rules.assembly.nameLength')
      ],
      tags: [
        (v: any) => {
          if (!v || !Array.isArray(v)) return true;
          const cleanTags = v.map(extractTagString).filter(Boolean);
          return cleanTags.length <= 100 || t('basic.rules.assembly.tagsMaxCount');
        },
        (v: any) => {
          if (!v || !Array.isArray(v)) return true;
          const hasExceeded = v.some((t: any) => {
            const str = extractTagString(t);
            if (!str || isSystemTag(str)) return false;
            return str.length > 30;
          });
          return !hasExceeded || t('basic.rules.assembly.tagMaxLength');
        }
      ]
    },

    verificationWorkshop = ref<{ required: number; verify: Array<{ required: boolean; message: string; title?: string }> }>({
      required: 0,
      verify: []
    }),

    isEditModel = computed(() => {
      switch (route.name) {
        case 'AssemblyEdit':
        case 'EditAssembly':
          return true;
        default:
          return Boolean(route.params.uid);
      }
    }),
    isAssemblyByUser = computed(() => isEditModel.value ? (shareData.value.isOwner !== false || Boolean(shareData.value.isCollaborator) || Boolean(shareData.value.canEdit)) : true),
    draftType = computed<AssemblyDraftType>(() => isEditModel.value ? 'edit' : 'create'),
    draftTargetUuid = computed(() => isEditModel.value ? String(route.params.uid || '') : ''),
    draftContextLabel = computed(() => draftType.value === 'edit' ? t('assembly.workshop.draftTypeEdit') : t('assembly.workshop.draftTypeCreate'));

/**
 * 提取标签纯文本字符串
 */
const extractTagString = (tag: any): string => {
  if (typeof tag === 'string') return tag.trim();
  if (tag && typeof tag === 'object') {
    const val = tag.value ?? tag.raw ?? tag.label ?? tag.title ?? '';
    return typeof val === 'string' ? val.trim() : String(val).trim();
  }
  return '';
};

/**
 * 判断是否为系统预设标签（预设标签如 teamFormationMethod_singlePlayer 长度超过 30，属于预设 code，不纳入自定义标签长度限制）
 */
const isSystemTag = (tag: string): boolean => {
  if (!tag) return false;
  const knownPrefixes = [
    'teamFormationMethod_',
    'difficultyOfAcquisition_',
    'season_',
    'damageType_',
    'archetype_'
  ];
  return ['pvp', 'pve'].includes(tag) || knownPrefixes.some(p => tag.startsWith(p));
};

const getSubjectRefs = () => {
  const view = assemblyMainSubjectView.value;
  if (!view) return null;
  if (typeof view.getSubjectRefs === 'function') {
    return view.getSubjectRefs();
  }
  const raw = view.refs;
  if (!raw) return null;
  return raw.value || raw;
};

const currentWorkshopAssembly = computed(() => {
  const live = getSubjectRefs()?.assembly?.onExport?.();
  if (live) return live;
  return shareData.value?.assembly?.data || shareData.value?.assembly || null;
});

const requiredVerifyList = computed(() => verificationWorkshop.value.verify.filter((v: any) => v.required));
const optionalVerifyList = computed(() => verificationWorkshop.value.verify.filter((v: any) => !v.required));

/**
 * 校验工坊全部数据（包含名称与各子组件要求）
 */
const runWorkshopVerify = () => {
  const verification: { required: number; verify: Array<{ required: boolean; message: string; title?: string }> } = {
    required: 0,
    verify: []
  };

  // 验证配置名称（必选项，2 到 100 字符）
  const nameTrimmed = publishData.value?.name?.trim();
  if (!nameTrimmed) {
    verification.verify.push({
      required: true,
      message: 'nameRequired',
      title: t('basic.assembly.publish.name')
    });
    verification.required += 1;
  } else if (nameTrimmed.length < 2 || nameTrimmed.length > 100) {
    verification.verify.push({
      required: true,
      message: 'nameLengthInvalid',
      title: t('basic.assembly.publish.name')
    });
    verification.required += 1;
  }

  // 建议完善项：请添加描述内容，至少10字以上
  const descTrimmed = publishData.value?.description?.trim();
  if (!descTrimmed || descTrimmed.length < 10) {
    verification.verify.push({
      required: false,
      message: 'descriptionMinLength',
      title: t('basic.assembly.publish.description')
    });
  }

  // 建议完善项与标签限制：“标签”缺失，请添加预制标签或自定义标签
  const rawTags = publishData.value?.assembly?.tags;
  const cleanTags = Array.isArray(rawTags) ? rawTags.map(extractTagString).filter(Boolean) : [];

  if (cleanTags.length === 0) {
    verification.verify.push({
      required: false,
      message: 'tagsEmpty',
      title: t('basic.assembly.publish.tags')
    });
  } else {
    if (cleanTags.length > 100) {
      verification.verify.push({
        required: true,
        message: 'tagsMaxCount',
        title: t('basic.assembly.publish.tags')
      });
      verification.required += 1;
    }
    const hasInvalidTagLength = cleanTags.some((tagStr: string) => !isSystemTag(tagStr) && tagStr.length > 30);
    if (hasInvalidTagLength) {
      verification.verify.push({
        required: true,
        message: 'tagMaxLength',
        title: t('basic.assembly.publish.tags')
      });
      verification.required += 1;
    }
  }

  // 验证各个工坊组件 (assembly, wheel, warehouse, mastery)
  let subVerified = false;
  const view = assemblyMainSubjectView.value;
  if (view && typeof view.verify === 'function') {
    const sv = view.verify();
    if (sv && Array.isArray(sv.verify) && sv.verify.length > 0) {
      verification.verify.push(...sv.verify);
      verification.required += (sv.required || 0);
      subVerified = true;
    }
  }

  if (!subVerified) {
    const refs = getSubjectRefs();
    if (refs) {
      const checkComponents = ['assembly', 'wheel', 'warehouse', 'mastery'];
      for (const compName of checkComponents) {
        const comp = refs[compName];
        if (comp && typeof comp.verify === 'function') {
          const compVerify = comp.verify();
          if (compVerify && compVerify.verify && compVerify.verify.length > 0) {
            verification.verify.push(...compVerify.verify);
            verification.required += (compVerify.required || 0);
          }
        }
      }
    }
  }

  // 兜底保障：若未获取到 assembly 相关的校验项（例如初始化挂载瞬间），直接从当前配装数据运行校验，确保船只必选等规则绝不丢失
  const assemblyVerifyKeys = [
    'shipEmpty', 'weaponDirectionsEmpty', 'weaponDirectionMissingWeapon', 'weaponSlotMissingDirection',
    'shipUpgradeEmpty', 'ultimateEmpty', 'weaponModificationsEmpty', 'weaponModificationMissing',
    'secondaryWeaponModificationsEmpty', 'secondaryWeaponEmpty', 'weaponAllEmpty', 'armorEmpty', 'displayAllEmpty'
  ];
  const hasAssemblyVerify = verification.verify.some((v: any) => assemblyVerifyKeys.includes(v.message));
  if (!hasAssemblyVerify) {
    const assemblyData = currentWorkshopAssembly.value || publishData.value?.assembly?.data || shareData.value?.assembly?.data || shareData.value?.assembly || {};
    const assemblyVer = assemblyDataProcessing.verify(assemblyData, publishData.value?.assembly?.attr?.assemblyUseVersion);
    if (assemblyVer && assemblyVer.verify && assemblyVer.verify.length > 0) {
      verification.verify.push(...assemblyVer.verify);
      verification.required += (assemblyVer.required || 0);
    }
  }

  verificationWorkshop.value = verification;
  return verification;
};

const getVerifyMessage = (v: { required: boolean; message: string; title?: string; params?: any; targetId?: string }) => {
  if (v.message === 'nameRequired') {
    return t('basic.assembly.publish.nameRequired');
  }
  if (v.message === 'nameLengthInvalid') {
    return t('basic.rules.assembly.nameLength');
  }
  if (v.message === 'tagsMaxCount') {
    return t('basic.rules.assembly.tagsMaxCount');
  }
  if (v.message === 'tagMaxLength') {
    return t('basic.rules.assembly.tagMaxLength');
  }

  // 针对特定武器词条缺失，进行物品名称多语言解析
  if (v.message === 'weaponModificationMissing') {
    let weaponName = v.params?.name || '';
    if (v.targetId) {
      const cleanId = sanitizeString(v.targetId).cleaned;
      weaponName = asString([`snb.items.${v.targetId}.name`, `snb.items.${cleanId}.name`]) || weaponName;
    }
    const tipKey = 'assembly.workshop.verifyTips.weaponModificationMissing';
    const translated = t(tipKey, {name: weaponName || v.targetId});
    if (translated && translated !== tipKey) {
      return translated;
    }
    return `“${weaponName || v.targetId}”物品词条缺失`;
  }

  const tipKey = `assembly.workshop.verifyTips.${v.message}`;
  const translated = t(tipKey, v.params || {});
  if (translated && translated !== tipKey) {
    return translated;
  }
  return v.message;
};

/**
 * 取消并安全回退
 */
const onCancel = () => {
  cancelAndBack(router, route);
};

/**
 * 工作台更新事件
 */
const onWorkshopUpdateEvent = () => {
  runWorkshopVerify();
  pushUndoSnapshot();
  triggerAutoSave();
};

/**
 * 监听发布信息变化，触发草稿自动保存
 */
watch(() => publishData.value, () => {
  triggerAutoSave();
}, {deep: true});

/**
 * 监听配装属性变化，同步更新配装视图
 */
watch(() => publishData.value.assembly?.attr, () => {
  const comp = getSubjectRefs()?.assembly;
  if (comp && typeof comp.setSetting === 'function') {
    comp.setSetting({
      assemblyUseVersion: publishData.value.assembly.attr?.assemblyUseVersion || AssemblyDataProcessing.nowVersion,
      isShowItemName: publishData.value.assembly.attr?.isShowItemName ?? true,
      isShowWeaponIconArray: publishData.value.assembly.attr?.isShowWeaponIconArray ?? false
    });
  }
}, {deep: true});

/**
 * 监听名称、描述与标签变化，实时更新验证器
 */
watch(() => publishData.value.name, () => {
  runWorkshopVerify();
});

watch(() => publishData.value.description, () => {
  runWorkshopVerify();
});

watch(() => publishData.value.assembly?.tags, () => {
  runWorkshopVerify();
}, {deep: true});

/**
 * 监听共享数据变化，重新装载工坊视图
 */
watch(() => shareData.value, async () => {
  loadAssemblyData();
});

/**
 * 编辑模式下挂载时拉取配装详情
 */
onMounted(async () => {
  if (isEditModel.value) {
    await getAssemblyDetail();
    await initPendingDraft();
  }
  nextTick(() => {
    runWorkshopVerify();
  });
});

/**
 * 获取配装详情
 */
const getAssemblyDetail = async () => {
  const {uid} = route.params;
  if (!uid) return;

  try {
    assemblyLoading.value = true;
    const {password} = route.query;
    const result = await apis.assemblyApi().getAssemblyItem(<string>uid, {
      password: <string>password
    });
    const d = result.data;
    if (d && d.data) {
      assemblyDetailData.value = d.data;
      shareData.value = d.data;

      // 填充发布信息
      publishData.value.uuid = d.data.uuid;
      publishData.value.name = d.data.name || '';
      publishData.value.description = d.data.description || '';
      publishData.value.assembly.tags = d.data.tags || d.data.assembly?.tags || [];
      if (d.data.assembly?.visibility) {
        publishData.value.assembly.visibility = d.data.assembly.visibility;
      }
      if (d.data.assembly?.attr) {
        publishData.value.assembly.attr = {
          ...publishData.value.assembly.attr,
          ...d.data.assembly.attr
        };
      }
      if (d.data.wheel?.visibility) {
        publishData.value.wheel.visibility = d.data.wheel.visibility;
      }
      if (d.data.wheel?.attr) {
        publishData.value.wheel.attr = {
          ...publishData.value.wheel.attr,
          ...d.data.wheel.attr
        };
      }
      if (d.data.warehouse?.visibility) {
        publishData.value.warehouse.visibility = d.data.warehouse.visibility;
      }
      if (d.data.warehouse?.attr) {
        publishData.value.warehouse.attr = {
          ...publishData.value.warehouse.attr,
          ...d.data.warehouse.attr
        };
      }
      if (d.data.mastery?.visibility) {
        publishData.value.mastery.visibility = d.data.mastery.visibility;
      }
      if (d.data.mastery?.attr) {
        publishData.value.mastery.attr = {
          ...publishData.value.mastery.attr,
          ...d.data.mastery.attr
        };
      }

      loadAssemblyData();
      syncDraftBaseline();
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: 'AssemblyWorkshop'});
  } finally {
    assemblyLoading.value = false;
  }
};

/**
 * 装载配装、轮盘、船仓、精通数据到工坊各子视图
 */
const loadAssemblyData = () => {
  const d = shareData.value;
  const refs = getSubjectRefs();
  if (!refs) return;

  if (refs.assembly && d.assembly) {
    refs.assembly
        .setSetting({
          isShowItemName: d.assembly?.attr?.isShowItemName ?? true,
          assemblyUseVersion: d.assembly?.attr?.assemblyUseVersion,
          isFullName: d.assembly?.attr?.isFullName,
          isShowWeaponIconArray: d.assembly?.attr?.isShowWeaponIconArray ?? false
        })
        .onLoad(d.assembly.data || d.assembly);
  }

  if (refs.wheel && d.wheel) {
    refs.wheel
        .setSetting({
          isShowItemName: d.wheel?.attr?.isShowItemName,
          assemblyUseVersion: d.wheel?.attr?.assemblyUseVersion
        })
        .onLoad(d.wheel.data || d.wheel);
  }

  if (refs.warehouse && d.warehouse) {
    refs.warehouse
        .setSetting({
          isShowItemName: d.warehouse?.attr?.isShowItemName,
          assemblyUseVersion: d.warehouse?.attr?.assemblyUseVersion
        })
        .onLoad(d.warehouse.data || d.warehouse);
  }

  if (refs.mastery && d.mastery) {
    refs.mastery
        ?.setSetting?.({
      masteryUseVersion: d.mastery?.attr?.masteryUseVersion
    })
        ?.onLoad?.(d.mastery.data || d.mastery);
  }

  runWorkshopVerify();
  resetUndoHistory();
  syncDraftBaseline();
};

const onSubjectViewReady = async () => {
  loadAssemblyData();
  if (!isEditModel.value) {
    void initPendingDraft();
  }
  setTimeout(() => {
    lastAutoSavedSnapshot = JSON.stringify(getWorkshopDraftPayload());
    isInitialLoaded.value = true;
  }, 500);
};

onBeforeUnmount(() => {
  if (pendingAutoSaveTimer) {
    clearTimeout(pendingAutoSaveTimer);
    pendingAutoSaveTimer = null;
  }
  if (undoBurstTimer) {
    clearTimeout(undoBurstTimer);
    undoBurstTimer = null;
  }
});

/**
 * 提交发布或编辑保存
 */
const onSubmit = async () => {
  const verifyResult = runWorkshopVerify();
  if (verifyResult.required > 0) {
    noticeStore.warning(t('assembly.workshop.missingRequiredFields'));
    return;
  }
  if (!isAssemblyByUser.value) {
    noticeStore.error(t('assembly.workshop.noPermissionEdit'));
    return;
  }

  try {
    submitLoading.value = true;
    const normalizeArrayData = (val: any) => {
      if (Array.isArray(val)) return val;
      if (Array.isArray(val?.data)) return val.data;
      return null;
    };

    const normalizeObjectData = (val: any) => {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        if (val.data && typeof val.data === 'object' && !Array.isArray(val.data)) {
          return Object.keys(val.data).length > 0 ? val.data : null;
        }
        return Object.keys(val).length > 0 ? val : null;
      }
      return null;
    };

    const refs = getSubjectRefs();
    const rawAssembly = refs?.assembly?.onExport?.() || shareData.value?.assembly?.data || shareData.value?.assembly;
    const rawWheel = refs?.wheel?.onExport?.() || shareData.value?.wheel?.data || shareData.value?.wheel;
    const rawWarehouse = refs?.warehouse?.onExport?.() || shareData.value?.warehouse?.data || shareData.value?.warehouse;
    const rawMastery = refs?.mastery?.onExport?.() || shareData.value?.mastery?.data || shareData.value?.mastery;

    const exportAssembly = rawAssembly && typeof rawAssembly === 'object' ? rawAssembly : {};
    const exportWheel = normalizeArrayData(rawWheel);
    const exportWarehouse = normalizeArrayData(rawWarehouse);
    const exportMastery = normalizeObjectData(rawMastery);

    const payload: any = {
      ...publishData.value,
      name: publishData.value.name?.trim(),
      description: publishData.value.description,
      assembly: {
        ...publishData.value.assembly,
        tags: Array.isArray(publishData.value.assembly?.tags)
            ? publishData.value.assembly.tags.map(extractTagString).filter(Boolean)
            : [],
        data: exportAssembly
      },
      wheel: {
        ...publishData.value.wheel,
        data: exportWheel
      },
      warehouse: {
        ...publishData.value.warehouse,
        data: exportWarehouse
      },
      mastery: {
        ...publishData.value.mastery,
        data: exportMastery
      }
    };

    if (isEditModel.value) {
      payload.uuid = publishData.value.uuid || route.params.uid || assemblyDetailData.value?.uuid;
      const result = await apis.assemblyApi().editAssembly(payload);
      const d = result.data;
      if (payload.uuid) {
        storageIntermediateTransfer.delete(payload.uuid, {
          saveType: StorageIntermediateTransferSaveType.Data,
          category: 'assembly'
        });
      }
      notice.success(t(`basic.tips.${d.code}`));
      await router.push(`/assembly/browse/${payload.uuid}/detail`);
    } else {
      const result = await apis.assemblyApi().publishAssembly(payload);
      const d = result.data;
      const newUuid = d.data?.['assembly.uuid'] || d.data?.uuid;
      notice.success(t(`basic.tips.${d.code}`));
      if (newUuid) {
        await router.push(`/assembly/browse/${newUuid}/detail`);
      } else {
        await router.push(`/assembly/browse`);
      }
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: 'AssemblyWorkshop'});
  } finally {
    submitLoading.value = false;
  }
};

// 上次自动保存的时间戳
let lastAutoSavedTimestamp = 0;
// 上次自动保存的快照内容串
let lastAutoSavedSnapshot = '';
// 自动保存延迟执行定时器
let pendingAutoSaveTimer: any = null;
// 正在应用草稿标识，应用期间跳过自动保存
let isApplyingDraft = false;
// 路由携带的草稿是否已处理
let pendingDraftHandled = false;
// 页面工坊初次加载完毕标识
const isInitialLoaded = ref(false);

/**
 * 提取当前工坊配装与发布信息的完整草稿载荷
 */
const getWorkshopDraftPayload = () => {
  const refs = getSubjectRefs();
  const currentAssembly = refs?.assembly?.onExport?.() || shareData.value?.assembly?.data || shareData.value?.assembly;
  const currentWheel = refs?.wheel?.onExport?.() || shareData.value?.wheel?.data || shareData.value?.wheel;
  const currentWarehouse = refs?.warehouse?.onExport?.() || shareData.value?.warehouse?.data || shareData.value?.warehouse;
  const currentMastery = refs?.mastery?.onExport?.() || shareData.value?.mastery?.data || shareData.value?.mastery;

  return {
    ...shareData.value,
    draftVersion: 2,
    draftType: draftType.value,
    targetUuid: draftTargetUuid.value,
    targetName: draftType.value === 'edit' ? (publishData.value.name || shareData.value?.name || '') : '',
    name: publishData.value.name || t('assembly.workshop.quickArchiving'),
    description: publishData.value.description || '',
    tags: publishData.value.assembly?.tags || [],
    visibility: publishData.value.assembly?.visibility || 'publicly',
    attr: publishData.value.assembly?.attr || {},
    publishData: JSON.parse(JSON.stringify(publishData.value)),
    assembly: currentAssembly,
    wheel: currentWheel,
    warehouse: currentWarehouse,
    mastery: currentMastery
  };
};

/**
 * 同步草稿自动保存基线，避免装载数据或应用草稿后被误判为内容变更
 */
const syncDraftBaseline = () => {
  lastAutoSavedSnapshot = JSON.stringify(getWorkshopDraftPayload());
  if (pendingAutoSaveTimer) {
    clearTimeout(pendingAutoSaveTimer);
    pendingAutoSaveTimer = null;
  }
};

/**
 * 执行草稿写入保存
 *
 * @param snapshot 待保存的快照字符串
 * @param payload 待保存的草稿载荷对象
 */
const executeAutoSave = (snapshot: string, payload: any) => {
  saveAssemblyDraft(getQuickDraftId(draftType.value, draftTargetUuid.value), payload, {
    draftType: draftType.value,
    targetUuid: draftTargetUuid.value,
    targetName: payload.targetName
  });
  lastAutoSavedTimestamp = Date.now();
  lastAutoSavedSnapshot = snapshot;
  if (pendingAutoSaveTimer) {
    clearTimeout(pendingAutoSaveTimer);
    pendingAutoSaveTimer = null;
  }
};

/**
 * 触发草稿自动保存
 * 满足要求：
 * 1. 内容与上一次保存一样则跳过
 * 2. 内容变动且距离上次自动保存超20秒立即保存
 * 3. 20秒内变动过则跳过当前立即保存，推迟至超出时间后自动保存最新内容
 */
const triggerAutoSave = () => {
  if (!isInitialLoaded.value || isApplyingDraft) return;

  const payload = getWorkshopDraftPayload();
  const snapshot = JSON.stringify(payload);

  if (snapshot === lastAutoSavedSnapshot) {
    return;
  }

  const now = Date.now();
  const elapsed = now - lastAutoSavedTimestamp;

  if (elapsed >= 20000) {
    executeAutoSave(snapshot, payload);
  } else {
    if (!pendingAutoSaveTimer) {
      const remaining = 20000 - elapsed;
      pendingAutoSaveTimer = setTimeout(() => {
        pendingAutoSaveTimer = null;
        const latestPayload = getWorkshopDraftPayload();
        const latestSnapshot = JSON.stringify(latestPayload);
        if (latestSnapshot !== lastAutoSavedSnapshot) {
          executeAutoSave(latestSnapshot, latestPayload);
        }
      }, remaining);
    }
  }
};

/**
 * 快速存档（将配装和发布信息一并存入当前上下文的快速草稿）
 */
const onQuickArchiving = () => {
  draftSaveQuickArchivingLoading.value = true;
  const draftPayload = getWorkshopDraftPayload();
  const snapshot = JSON.stringify(draftPayload);

  executeAutoSave(snapshot, draftPayload);

  setTimeout(() => {
    draftSaveQuickArchivingLoading.value = false;
    noticeStore.success(t('assembly.workshop.quickDraftSaved'));
  }, 400);
};

/**
 * 打开草稿面板
 */
const onPenDraftPanel = () => {
  draftModel.value = true;
  getDraftListData();
};

/**
 * 读取当前上下文（新建发布 / 当前配装编辑）的草稿数据
 */
const getDraftListData = () => {
  draftList.value = listAssemblyDrafts().filter(item =>
      draftMatchesContext(item, {draftType: draftType.value, targetUuid: draftTargetUuid.value})
  );
};

/**
 * 获取草稿在面板中的展示标题
 *
 * @param item 草稿记录
 */
const getDraftPanelTitle = (item: AssemblyDraftRecord) => {
  if (item.isQuick) return t('assembly.workshop.quickArchiving');
  const publishName = item.publishData?.name?.trim?.();
  if (publishName) return publishName;
  if (item.name?.trim?.()) return item.name.trim();
  return t('assembly.workshop.untitledDraft');
};

/**
 * 格式化草稿时间戳
 *
 * @param time 毫秒时间戳
 */
const formatDraftTime = (time?: number) => {
  if (!time) return '—';
  return formatDateInUserTimezone(time) || '—';
};

/**
 * 保存新命名草稿（将配装和发布信息一并存入草稿）
 */
const onSaveDraft = () => {
  const draftName = newDraftName.value.trim();
  if (!draftName) {
    noticeStore.warning(t('assembly.workshop.inputDraftName'));
    return;
  }

  draftSaveLoading.value = true;
  try {
    const uid: string = uuidv6();
    const draftPayload = getWorkshopDraftPayload();
    draftPayload.name = draftName;
    if (draftPayload.publishData) {
      draftPayload.publishData.name = draftName;
    }

    saveAssemblyDraft(uid, draftPayload, {
      draftType: draftType.value,
      targetUuid: draftTargetUuid.value,
      targetName: draftType.value === 'edit' ? (publishData.value.name || shareData.value?.name || '') : ''
    });

    draftNewSaveModel.value = false;
    newDraftName.value = '';
    noticeStore.success(t('assembly.workshop.draftSaved'));
  } finally {
    draftSaveLoading.value = false;
  }
};

/**
 * 将草稿内容应用到工坊（恢复发布信息与各子视图数据）
 *
 * @param item 草稿记录
 */
const applyDraftToWorkshop = (item: any): boolean => {
  const assemblyData = unwrapDraftSection(item?.assembly);
  if (!assemblyData || (typeof assemblyData === 'object' && Object.keys(assemblyData).length === 0)) {
    noticeStore.error(t('assembly.workshop.draftEmpty'));
    return false;
  }

  isApplyingDraft = true;
  try {
    const snapshotPublish = item.publishData && typeof item.publishData === 'object' ? item.publishData : null;
    const basePublish = JSON.parse(JSON.stringify(publishData.value));
    const mergedPublish: any = {
      ...basePublish,
      ...(snapshotPublish || {}),
      name: snapshotPublish ? (snapshotPublish.name ?? '') : (item.name || ''),
      description: snapshotPublish?.description ?? item.description ?? '',
      assembly: {
        ...basePublish.assembly,
        ...(snapshotPublish?.assembly || {}),
        tags: snapshotPublish?.assembly?.tags ?? item.tags ?? [],
        visibility: snapshotPublish?.assembly?.visibility ?? item.visibility ?? basePublish.assembly?.visibility ?? 'publicly',
        attr: {
          ...basePublish.assembly?.attr,
          ...(snapshotPublish?.assembly?.attr || item.attr || {})
        }
      },
      wheel: {
        ...basePublish.wheel,
        ...(snapshotPublish?.wheel || {}),
        attr: {
          ...basePublish.wheel?.attr,
          ...(snapshotPublish?.wheel?.attr || {})
        }
      },
      warehouse: {
        ...basePublish.warehouse,
        ...(snapshotPublish?.warehouse || {}),
        attr: {
          ...basePublish.warehouse?.attr,
          ...(snapshotPublish?.warehouse?.attr || {})
        }
      },
      mastery: {
        ...basePublish.mastery,
        ...(snapshotPublish?.mastery || {}),
        attr: {
          ...basePublish.mastery?.attr,
          ...(snapshotPublish?.mastery?.attr || {})
        }
      }
    };

    if (isEditModel.value) {
      mergedPublish.uuid = String(route.params.uid || '') || mergedPublish.uuid || '';
    } else {
      mergedPublish.uuid = snapshotPublish?.uuid || '';
    }

    publishData.value = mergedPublish;

    const refs = getSubjectRefs();
    if (refs?.assembly) {
      refs.assembly
          .setSetting({
            assemblyUseVersion: mergedPublish.assembly.attr?.assemblyUseVersion || AssemblyDataProcessing.nowVersion,
            isShowItemName: mergedPublish.assembly.attr?.isShowItemName ?? true,
            isFullName: mergedPublish.assembly.attr?.isFullName,
            isShowWeaponIconArray: mergedPublish.assembly.attr?.isShowWeaponIconArray ?? false
          })
          .onLoad(toRaw(assemblyData));
    }

    const wheelData = unwrapDraftSection(item.wheel);
    if (refs?.wheel && wheelData && Object.keys(wheelData).length > 0) {
      refs.wheel.onLoad(toRaw(wheelData));
    }
    const warehouseData = unwrapDraftSection(item.warehouse);
    if (refs?.warehouse && warehouseData && Object.keys(warehouseData).length > 0) {
      refs.warehouse.onLoad(toRaw(warehouseData));
    }
    const masteryData = unwrapDraftSection(item.mastery);
    if (refs?.mastery && masteryData && Object.keys(masteryData).length > 0) {
      refs.mastery?.onLoad?.(toRaw(masteryData));
    }

    nextTick(() => {
      isApplyingDraft = false;
      syncDraftBaseline();
    });
  } catch (e) {
    isApplyingDraft = false;
    throw e;
  }

  runWorkshopVerify();
  resetUndoHistory();
  return true;
};

/**
 * 使用草稿（恢复配装与发布信息）
 */
const onUseDraft = (item: AssemblyDraftRecord) => {
  if (!applyDraftToWorkshop(item)) return;
  draftModel.value = false;
  noticeStore.success(t('assembly.workshop.draftLoadSuccess'));
};

/**
 * 删除草稿
 */
const onDeleteDraft = async (id: string) => {
  const target = draftList.value.find(item => item.id === id);
  const draftName = target ? getDraftPanelTitle(target) : t('assembly.workshop.untitledDraft');
  const confirmed = await confirmDialog({
    title: t('account.drafts.deleteConfirmTitle'),
    message: t('account.drafts.deleteConfirm', {name: draftName}),
    confirmText: t('basic.button.delete'),
    cancelText: t('basic.button.cancel'),
    destructive: true,
  });
  if (!confirmed) return;

  deleteAssemblyDraft(id);
  getDraftListData();
  noticeStore.success(t('account.drafts.deleteSuccess'));
};

/**
 * 读取路由中携带的待加载草稿标识
 */
const getPendingDraftId = (): string => {
  const raw = route.query.draft;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value.trim() : '';
};

/**
 * 清理路由上的草稿查询参数，避免刷新后重复触发加载流程
 */
const clearDraftQuery = () => {
  if (!route.query.draft) return;
  const query = {...route.query};
  delete query.draft;
  router.replace({
    name: route.name as string,
    params: route.params,
    query
  }).catch(() => {
  });
};

/**
 * 处理进入工坊时携带的草稿：新建草稿直接应用，编辑草稿需先与线上数据比对
 */
const initPendingDraft = async () => {
  if (pendingDraftHandled) return;
  const draftId = getPendingDraftId();
  if (!draftId) return;
  pendingDraftHandled = true;

  const record = getAssemblyDraft(draftId);
  if (!record) {
    noticeStore.error(t('assembly.workshop.draftNotFound'));
    clearDraftQuery();
    return;
  }

  if (draftType.value === 'edit') {
    if (record.draftType !== 'edit' || record.targetUuid !== draftTargetUuid.value) {
      noticeStore.warning(t('assembly.workshop.draftMismatch'));
      clearDraftQuery();
      return;
    }

    const liveSnapshot = getWorkshopDraftPayload();
    if (isDraftContentEqual(record, liveSnapshot)) {
      clearDraftQuery();
      return;
    }

    pendingConflictDraft.value = record;
    draftConflictModel.value = true;
    return;
  }

  if (record.draftType !== 'create') {
    noticeStore.warning(t('assembly.workshop.draftMismatch'));
    clearDraftQuery();
    return;
  }

  if (applyDraftToWorkshop(record)) {
    noticeStore.success(t('assembly.workshop.draftLoadSuccess'));
  }
  clearDraftQuery();
};

/**
 * 冲突弹窗关闭处理：未明确选择直接关闭时视为保留线上数据
 */
const onConflictDialogToggle = (val: boolean) => {
  draftConflictModel.value = val;
  if (!val && pendingConflictDraft.value) {
    pendingConflictDraft.value = null;
    clearDraftQuery();
  }
};

/**
 * 使用本地草稿覆盖当前编辑内容
 */
const onConflictUseLocal = () => {
  const record = pendingConflictDraft.value;
  pendingConflictDraft.value = null;
  draftConflictModel.value = false;
  if (record && applyDraftToWorkshop(record)) {
    noticeStore.success(t('assembly.workshop.draftCompareApplied'));
  }
  clearDraftQuery();
};

/**
 * 保留线上数据，不应用本地草稿
 */
const onConflictUseOnline = () => {
  pendingConflictDraft.value = null;
  draftConflictModel.value = false;
  clearDraftQuery();
  noticeStore.info(t('assembly.workshop.draftCompareKeptOnline'));
};

/**
 * 快捷键保存配装，复用发布或编辑时的提交逻辑
 */
const onHotkeySave = () => {
  if (submitLoading.value) return;
  void onSubmit();
};

/**
 * 撤销历史栈容量
 */
const UNDO_STACK_LIMIT = 50;

/**
 * 撤销快照栈，元素为「某标签页变更前」的数据快照
 */
let undoStack: Array<{ tab: string; data: any }> = [];

/**
 * 各标签页最近一次的基线快照，用于比对是否产生实际变更
 */
let undoBaseline: Record<string, any> = {};

/**
 * 同一次操作的连续变更合并窗口（毫秒）
 */
const UNDO_BURST_DELAY = 500;

/**
 * 合并窗口内待提交的历史点
 */
let undoBurst: { tab: string; data: any } | null = null;

/**
 * 合并窗口定时器
 */
let undoBurstTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 撤销回填期间置位，避免 onLoad 触发的变更事件再次入栈
 */
let isUndoRestoring = false;

/**
 * 深拷贝快照数据，避免后续响应式变更污染历史
 * @param data 待拷贝的导出数据
 */
const cloneUndoData = (data: any) => {
  try {
    return JSON.parse(JSON.stringify(data));
  } catch (e) {
    return data;
  }
};

/**
 * 抓取指定标签页的数据快照
 * @param tab 标签页名称，缺省取当前激活标签页
 */
const captureUndoSnapshot = (tab?: string): { tab: string; data: any } | null => {
  const view = assemblyMainSubjectView.value;
  if (!view) return null;

  const name = tab || view.tab || 'assembly';
  const refs = getSubjectRefs();
  const data = refs?.[name]?.onExport?.();
  if (!data) return null;

  return {tab: name, data: cloneUndoData(data)};
};

/**
 * 提交合并窗口内积累的历史点
 */
const commitUndoBurst = () => {
  if (!undoBurst) return;

  undoStack.push(undoBurst);
  if (undoStack.length > UNDO_STACK_LIMIT) undoStack.shift();
  undoBurst = null;
};

/**
 * 记录一次可撤销变更：把变更前的基线压入栈，再更新基线
 * 同一次操作可能连续触发多次变更，用合并窗口归并为一个撤销点
 */
const pushUndoSnapshot = () => {
  if (isUndoRestoring) return;

  const current = captureUndoSnapshot();
  if (!current) return;

  const previous = undoBaseline[current.tab];
  if (previous === undefined) {
    undoBaseline[current.tab] = current.data;
    return;
  }

  // 数据未发生变化时不产生历史，避免无意义的空回退
  if (JSON.stringify(current.data) === JSON.stringify(previous)) return;

  if (!undoBurst) undoBurst = {tab: current.tab, data: previous};
  undoBaseline[current.tab] = current.data;

  if (undoBurstTimer) clearTimeout(undoBurstTimer);
  undoBurstTimer = setTimeout(() => {
    undoBurstTimer = null;
    commitUndoBurst();
  }, UNDO_BURST_DELAY);
};

/**
 * 重新装载数据后清空撤销历史，避免回退到装载前的空状态
 */
const resetUndoHistory = () => {
  if (undoBurstTimer) {
    clearTimeout(undoBurstTimer);
    undoBurstTimer = null;
  }

  undoStack = [];
  undoBurst = null;
  undoBaseline = {};

  for (const name of ['assembly', 'wheel', 'warehouse', 'mastery']) {
    const snapshot = captureUndoSnapshot(name);
    if (snapshot) undoBaseline[name] = snapshot.data;
  }
};

/**
 * 快捷键撤销：回退到上一个快照
 */
const onHotkeyUndo = () => {
  if (isUndoRestoring) return;

  // 刚发生的变更仍在合并窗口内时，先提交再回退
  if (undoBurst) {
    if (undoBurstTimer) {
      clearTimeout(undoBurstTimer);
      undoBurstTimer = null;
    }
    commitUndoBurst();
  }

  const snapshot = undoStack[undoStack.length - 1];
  if (!snapshot) return;

  const view = assemblyMainSubjectView.value;
  const widget = getSubjectRefs()?.[snapshot.tab] || view?.refs?.[snapshot.tab];
  if (!widget?.onLoad) return;

  undoStack.pop();

  isUndoRestoring = true;
  try {
    widget.onLoad(cloneUndoData(snapshot.data));

    // 变更发生在其他标签页时，同步切回对应标签页
    if (view && snapshot.tab && view.tab !== snapshot.tab) {
      view.tab = snapshot.tab;
    }

    undoBaseline[snapshot.tab] = cloneUndoData(snapshot.data);
  } finally {
    nextTick(() => {
      isUndoRestoring = false;
    });
  }
};

/**
 * 绑定工坊页面快捷键
 */
usePageHotkeys({
  workshopSave: onHotkeySave,
  workshopUndo: onHotkeyUndo,
});
</script>

<template>
  <v-overlay
      :model-value="assemblyLoading"
      transition
      scrim
      :z-index="2000"
      class="align-center justify-center background-flavor">
    <Loading size="120"></Loading>
  </v-overlay>

  <v-card height="250px">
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
          <v-breadcrumbs-item>{{ t('assembly.workshop.title') }}</v-breadcrumbs-item>
        </v-container>
      </v-breadcrumbs>

      <v-container class="pa-5">
        <v-row no-gutters align="start">
          <v-col>
            <h1 class="text-amber">{{ !isEditModel ? t('basic.button.create') : t('basic.button.edit') }}</h1>
            <p class="opacity-60 mt-2">
              <template v-if="!isEditModel">{{ t('assembly.workshop.createTitle') }}</template>
              <template v-else>{{ t('assembly.workshop.editTitle') }} <u><b>{{ publishData.name || assemblyDetailData.name || 'none' }}</b></u></template>
            </p>
          </v-col>
          <v-col cols="auto">
            <div class="d-flex align-start ga-2">
              <v-btn-group class="mr-2">
                <v-btn @click="onQuickArchiving" :loading="draftSaveQuickArchivingLoading" size="large">
                  <BtnWidget class="pl-2" :size="25" hotkey-action="quickArchive" keyboard-shortcut="s" @action-complete="onQuickArchiving">
                    {{ t('assembly.workshop.quickSaveDraft') }}
                  </BtnWidget>
                </v-btn>
                <v-menu location="bottom right">
                  <template v-slot:activator="{ props }">
                    <v-btn v-bind="props">
                      <v-icon icon="mdi-dots-vertical"/>
                    </v-btn>
                  </template>
                  <v-list min-width="300">
                    <v-list-item>
                      <v-list-item-title @click="draftNewSaveModel = true">
                        {{ t('assembly.workshop.saveAsDraft') }}
                      </v-list-item-title>
                    </v-list-item>
                    <v-list-item>
                      <v-list-item-title @click="onPenDraftPanel">
                        {{ t('assembly.workshop.loadDraft') }}
                      </v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-menu>
              </v-btn-group>

              <v-tooltip location="left top"
                         content-class="pa-0"
                         :offset="[20, 0]"
                         :disabled="verificationWorkshop.verify.length <= 0">
                <template v-slot:activator="{props}">
                  <div v-bind="props" class="d-inline-flex ga-2 align-center">
                    <v-btn
                        :color="`var(--main-color)`"
                        :disabled="!isAssemblyByUser || verificationWorkshop.required > 0"
                        :loading="submitLoading"
                        @click="onSubmit"
                        size="large"
                        class="bg-amber text-black d-flex align-center"
                        variant="tonal">

                      <v-icon
                          v-if="verificationWorkshop.verify.length <= 0 && verificationWorkshop.required <= 0"
                          class="text-blue mr-1"
                          icon="mdi-check-circle"
                          size="22">
                      </v-icon>

                      {{ isEditModel ? t('basic.button.save') : t('basic.button.commit') }}

                      <p class="ml-2 text-red" v-if="verificationWorkshop.required > 0">
                        <v-icon icon="mdi-alert-circle" size="22"></v-icon>
                        {{ t('assembly.workshop.requiredIncomplete', {count: verificationWorkshop.required}) }}
                      </p>
                    </v-btn>
                  </div>
                </template>

                <v-card border min-width="300" class="overflow-hidden elevation-24">
                  <v-card-text v-if="requiredVerifyList.length > 0" class="bg-red-darken-4 text-white pa-3">
                    <div class="d-flex align-center mb-2 font-weight-bold">
                      <v-icon icon="mdi-alert-circle" size="18" class="mr-1"></v-icon>
                      <span>{{ t('assembly.workshop.missingRequiredFields') }} ({{ requiredVerifyList.length }})</span>
                    </div>
                    <ul class="pl-4 mb-0" style="font-size: 13px; line-height: 1.6;">
                      <li v-for="(v, vIndex) in requiredVerifyList" :key="'req-' + vIndex">
                        <span class="text-white font-weight-bold" v-html="getVerifyMessage(v)"></span>
                      </li>
                    </ul>
                  </v-card-text>

                  <v-card-text v-if="optionalVerifyList.length > 0" class="pa-3 bg-grey-darken-4 text-white">
                    <div class="d-flex align-center mb-2 text-amber font-weight-bold">
                      <v-icon icon="mdi-information-outline" size="16" class="mr-1"></v-icon>
                      <span>{{ t('assembly.workshop.suggestedItems') }} ({{ optionalVerifyList.length }})</span>
                    </div>
                    <ul class="pl-4 mb-0 opacity-80">
                      <li v-for="(v, vIndex) in optionalVerifyList" :key="'opt-' + vIndex">
                        <span v-html="getVerifyMessage(v)"></span>
                      </li>
                    </ul>
                  </v-card-text>
                </v-card>
              </v-tooltip>

              <v-btn size="large" @click="onCancel" v-if="isEditModel">
                {{ t('basic.button.cancel') }}
              </v-btn>
            </div>
          </v-col>
        </v-row>
      </v-container>
    </template>
  </v-card>
  <v-divider opacity=".06"></v-divider>

  <!-- 工坊 S -->
  <AssemblyMainSubjectView
      ref="assemblyMainSubjectView"
      class="mt-n2 ml-n5 mr-n5"
      @ready="onSubjectViewReady"
      @update:item-change="onWorkshopUpdateEvent"
      :readonly="false"
  ></AssemblyMainSubjectView>
  <!-- 工坊 E -->

  <!-- 配装发布与设置 S -->
  <v-container class="mt-4 mb-10" id="info">
    <v-form>
      <v-row>
        <v-col cols="12" lg="8" sm="12">
          <v-row>
            <v-col cols="12">
              <v-text-field
                  v-model="publishData.name"
                  :rules="formRules.name"
                  :label="t('basic.assembly.publish.name')"
                  size="l-large"
                  hide-details="auto"
                  minlength="2"
                  maxlength="100"
                  :counter="100"
                  :placeholder="t('basic.assembly.publish.namePlaceholder')"
                  variant="underlined">
              </v-text-field>
            </v-col>
            <v-col cols="12">
              <Textarea v-model="publishData.description"
                        :toolbarAffix="true"
                        :maxlength="10000"
                        :toolbar="['bold', 'underline', 'link', 'img', 'video', 'emote', 'item', 'ship', 'mod', 'ultimate', 'mastery', 'mapLocation', 'npc', 'enemy', 'quest', 'lang']"
                        class="mt-3 mb-2"
                        :placeholder="t('basic.assembly.publish.descriptionPlaceholder')"></Textarea>
              <template v-if="appStore.isDebug">
                {{ publishData.description }}
              </template>
            </v-col>
            <v-col cols="12">
              <v-divider class="my-4">{{ t('basic.assembly.publish.extra') }}</v-divider>
              <AssemblySettingWidget v-model="publishData" :is-show-delete="false"></AssemblySettingWidget>
            </v-col>
          </v-row>
        </v-col>

        <v-col cols="12" lg="4" sm="12">
          <AffixContainerView>
            <div class="mb-5">
              <v-combobox
                  v-model="publishData.assembly.tags"
                  :counter="100"
                  :rules="formRules.tags"
                  :hide-no-data="true"
                  hide-details="auto"
                  hide-selected
                  chips
                  clearable
                  item-title="label"
                  item-value="value"
                  :label="t('basic.assembly.publish.tags')"
                  multiple
                  :placeholder="t('basic.assembly.publish.tagsPlaceholder')"
                  variant="underlined">
                <template v-slot:prepend v-if="!publishData.assembly?.tags || publishData.assembly.tags.length <= 0">
                  <v-icon>mdi-tag-multiple</v-icon>
                </template>
                <template v-slot:chip="{item}">
                  <AssemblyTagChip color="var(--main-color)" :tag="item.raw ?? item" size="x-large"/>
                </template>
              </v-combobox>
            </div>

            <VerticalScrollList>
              <AssemblyTagsWidget
                  v-model="publishData.assembly.tags"></AssemblyTagsWidget>
            </VerticalScrollList>
          </AffixContainerView>
        </v-col>
      </v-row>
    </v-form>
  </v-container>
  <!-- 配装发布与设置 E -->

  <v-container class="pa-0">
    <!-- 另存为草稿弹窗 S -->
    <v-dialog v-model="draftNewSaveModel" max-width="520">
      <v-card border class="bg-grey-darken-4 pa-2">
        <v-card-title class="py-8 border rounded-lg text-center bg-black mb-4">
          <v-icon size="64" class="mb-2 text-amber">mdi-content-save-plus-outline</v-icon>
          <p class="text-h6 font-weight-bold">{{ t('assembly.workshop.saveAsDraft') }}</p>
        </v-card-title>
        <v-card-text>
          <div class="d-flex align-center justify-center flex-wrap ga-2 mb-4">
            <v-chip
                size="small"
                variant="tonal"
                :color="isEditModel ? 'info' : 'amber'"
                :prepend-icon="isEditModel ? 'mdi-pencil-box-outline' : 'mdi-package-variant-closed'">
              {{ draftContextLabel }}
            </v-chip>
            <span v-if="isEditModel" class="text-caption opacity-60 text-truncate">
              {{ publishData.name || assemblyDetailData.name || t('assembly.unnamed') }}
            </span>
          </div>
          <v-text-field
              v-model="newDraftName"
              :label="t('assembly.workshop.inputDraftName')"
              variant="outlined"
              density="comfortable"
              maxlength="140"
              autofocus
              hide-details="auto"
              @keyup.enter="onSaveDraft"></v-text-field>
        </v-card-text>
        <v-card-actions class="px-4 pb-4">
          <v-spacer></v-spacer>
          <v-btn variant="tonal" @click="draftNewSaveModel = false">
            {{ t('basic.button.cancel') }}
          </v-btn>
          <v-btn
              color="amber"
              variant="flat"
              class="text-black font-weight-bold px-6"
              :loading="draftSaveLoading"
              @click="onSaveDraft">
            {{ t('basic.button.submit') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <!-- 另存为草稿弹窗 E -->

    <!-- 草稿箱列表弹窗 S -->
    <v-dialog v-model="draftModel" max-width="640">
      <v-card border class="bg-grey-darken-4 pa-2">
        <v-card-title class="py-8 border rounded-lg text-center bg-black mb-4">
          <v-icon size="64" class="mb-2 text-amber">mdi-folder-open-outline</v-icon>
          <p class="text-h6 font-weight-bold">{{ t('assembly.workshop.draft') }}</p>
          <p class="text-caption opacity-60 mt-1">
            {{ isEditModel ? t('assembly.workshop.draftPanelEditHint') : t('assembly.workshop.draftPanelCreateHint') }}
          </p>
        </v-card-title>
        <v-card-text>
          <v-list v-if="draftList.length > 0" bg-color="transparent" class="px-0">
            <v-list-item
                v-for="item in draftList"
                :key="item.id"
                border
                rounded="lg"
                class="mb-2 px-3 py-2 bg-grey-darken-4">
              <template v-slot:prepend>
                <v-avatar color="amber" variant="tonal" size="36" rounded="lg">
                  <v-icon :icon="item.isQuick ? 'mdi-clock-fast' : 'mdi-file-document-outline'" size="18"></v-icon>
                </v-avatar>
              </template>
              <v-list-item-title class="font-weight-bold">
                {{ getDraftPanelTitle(item) }}
              </v-list-item-title>
              <v-list-item-subtitle class="opacity-60 text-caption mt-1">
                <span>{{ t('account.drafts.updatedAt') }}: {{ formatDraftTime(item.updatedAt) }}</span>
                <span class="mx-1">·</span>
                <span>{{ item.draftType === 'edit' ? t('assembly.workshop.draftTypeEdit') : t('assembly.workshop.draftTypeCreate') }}</span>
              </v-list-item-subtitle>
              <template v-slot:append>
                <div class="d-flex ga-2">
                  <v-btn
                      variant="flat"
                      color="amber"
                      size="small"
                      class="text-black font-weight-bold"
                      @click="onUseDraft(item)">
                    {{ t('basic.button.use') }}
                  </v-btn>
                  <v-btn
                      variant="tonal"
                      color="error"
                      size="small"
                      icon="mdi-delete"
                      @click="onDeleteDraft(item.id)"></v-btn>
                </div>
              </template>
            </v-list-item>
          </v-list>
          <EmptyView v-else></EmptyView>
        </v-card-text>
        <v-card-actions class="px-4 pb-4">
          <v-spacer></v-spacer>
          <v-btn variant="tonal" color="amber" @click="draftModel = false">
            {{ t('basic.button.close') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <!-- 草稿箱列表弹窗 E -->

    <!-- 草稿与线上数据不一致弹窗 S -->
    <v-dialog
        :model-value="draftConflictModel"
        max-width="560"
        @update:model-value="onConflictDialogToggle">
      <v-card border class="bg-grey-darken-4 pa-2">
        <v-card-title class="py-8 border rounded-lg text-center bg-black mb-4">
          <v-icon size="64" class="mb-2 text-amber">mdi-compare</v-icon>
          <p class="text-h6 font-weight-bold">{{ t('assembly.workshop.draftCompareTitle') }}</p>
        </v-card-title>
        <v-card-text class="text-center">
          <p class="text-body-2 mb-3">{{ t('assembly.workshop.draftCompareDesc') }}</p>
          <div v-if="pendingConflictDraft" class="d-flex align-center justify-center flex-wrap ga-2 text-caption opacity-70">
            <v-chip size="small" variant="tonal" color="info">{{ t('assembly.workshop.draftTypeEdit') }}</v-chip>
            <span class="text-truncate" style="max-width: 280px;">
              {{ pendingConflictDraft.targetName || pendingConflictDraft.targetUuid }}
            </span>
            <span>·</span>
            <span>{{ t('account.drafts.updatedAt') }}: {{ formatDraftTime(pendingConflictDraft.updatedAt) }}</span>
          </div>
        </v-card-text>
        <v-card-actions class="px-4 pb-4 flex-wrap ga-2">
          <v-spacer></v-spacer>
          <v-btn variant="tonal" @click="onConflictUseOnline">
            {{ t('assembly.workshop.draftCompareUseOnline') }}
          </v-btn>
          <v-btn
              variant="flat"
              color="amber"
              class="text-black font-weight-bold px-6"
              @click="onConflictUseLocal">
            {{ t('assembly.workshop.draftCompareUseLocal') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <!-- 草稿与线上数据不一致弹窗 E -->
  </v-container>
</template>

<style scoped lang="less">
</style>
