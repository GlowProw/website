<script setup lang="ts">
import {computed, nextTick, provide, reactive, Ref, ref, toRaw, useAttrs, useSlots, watch} from "vue";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {useRoute} from "vue-router";
import {AssemblyAttr, AssemblyWidgetProps, AssemblyWorkshopData} from "@/assets/types";
import {number} from "@/assets/sripts/index"
import {Ships, Ultimates} from "glow-prow-data";
import {Item, Items} from "glow-prow-data/src/entity/Items";
import {Ship} from "glow-prow-data/src/entity/Ships";

import shipSlotMapping from "@/config/shipsConfig.json";

import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import EmptyView from "./EmptyView.vue";
import ShipIconWidget from "./snbWidget/shipIconWidget.vue";
import ShipTopDownPerspectiveWidget from "./snbWidget/shipTopDownPerspectiveWidget.vue";
import UltimateIconWidget from "@/components/snbWidget/ultimateIconWidget.vue";
import WeaponModificationWidget from "@/components/snbWidget/weaponModificationWidget.vue";
import AssemblyClassificationShowList from "@/components/AssemblyClassificationShowList.vue";
import AssemblyDataProcessing from "@/assets/sripts/assembly_data_processing";
import ShipName from "@/components/snbWidget/shipName.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import UltimateName from "@/components/snbWidget/ultimateName.vue";
import WeaponModificationOnlyShowWidget from "@/components/snbWidget/weaponModificationOnlyShowWidget.vue";
import AssemblySvgIcon from "@/components/AssemblySvgIcon.vue";
import ItemView from "@/components/ItemView.vue";
import {useDisplay} from "vuetify/framework";
import {useAppStore} from "~/stores/appStore";
import {useNoticeStore} from "~/stores/noticeStore";

const poops = withDefaults(defineProps<AssemblyWidgetProps>(), {
      readonly: false,
      isShowEmpty: true,
      perfectDisplay: false,
      class: ''
    }),
    appStore = useAppStore(),
    slots = useSlots(),
    attrs = useAttrs(),
    route = useRoute(),
    ships = Ships,
    items = Items,
    ultimates = Ultimates,
    assemblyDataProcessing = new AssemblyDataProcessing(),
    emit = defineEmits(['update:model-value', 'update:item-change', 'update:ship-change']),
    {t} = useI18nUtils(computed(() => poops.locale)),
    {mobile} = useDisplay()

provide('context-locale', computed(() => poops.locale));

watch(() => poops.locale, (newLoc) => {
  console.log('[AssemblyWidget Debug] Prop Locale changed ->', newLoc);
}, {immediate: true});

const castToAny = (v: any) => v;

let workshopData = ref<AssemblyWorkshopData>({
      shipModel: false,
      frigateUpgradeModel: false,
      displayModel: false,
      weaponModel: false,
      secondaryWeaponModel: false,
      ultimateModel: false,
      armorModel: false,
      weaponSearchValue: '',
      frigateUpgradeInsertIndex: 0,
      weaponInsertIndex: 0,
      secondaryWeaponInsertIndex: 0,
      secondaryWeaponSelect: 0,
      armorSelect: 0,
      ultimateSelect: 0,
      displayInsertIndex: 0,
      shipWorkshopSelect: null,
      shipSelect: null,
      shipDisplaySelect: null,
      shipFrigateUpgradeList: [],

      data: {
        shipSlot: null,                   // 船
        ultimateSlot: null,               // 技能
        shipUpgradeSlot: null,            // 船 升级配方
        weaponDirections: [],             // 武器朝向 信息
        weaponModifications: [],          // 武器   安装模组
        weaponSlots: [],                  // 武器
        armorSlot: null,                  // 船甲
        armorModification: [],            // 船甲模组
        secondaryWeaponSlots: [],         // 副武器
        secondaryWeaponModifications: [], // 副武器 安装模组
        displaySlots: [],                 // 家具陈设

        // 平台版本
        // ** 它可能不存在，如果有则依靠此__version识别，没有则主要使用attr.assemblyUseVersion, 否则降级 **
        __version: AssemblyDataProcessing.nowVersion,
      },
    }),
    // 最大主陈设
    maxMajorDisplayCount = 1,
    hasImageSlot = computed(() => !!slots.image),
    hasItemChangeEvent = computed(() => !!attrs.onUpdateItemChange),
    hasModelValueEvent = computed(() => !!attrs.onUpdateModelValue),
    frigateUpgradeRef = ref(null),

    // 临时缓存
    cache = ref({
      weaponDirections: {},
      shipDisplayList: [],
      shipArmorList: [],
      shipSecondaryWeaponList: [],
      shipWeaponList: [],
      shipWeaponDirectionList: []
    }),

    // 配装属性
    attr: Ref<AssemblyAttr> = ref({
      isShowItemName: true,
      isFullName: false,
      isShowWeaponIconArray: false,
      assemblyUseVersion: AssemblyDataProcessing.nowVersion
    })

watch(() => workshopData.value?.data, (value) => {
  emit('update:model-value', onExport())
  emit('update:item-change', 'assembly')
  emit('update:ship-change', workshopData.value?.data?.shipSlot)
}, {
  deep: true
})

const updateShipFrigateUpgradeList = (shipId?: string) => {
  const targetShipId = shipId || workshopData.value?.data?.shipSlot?.id;
  if (!targetShipId) {
    workshopData.value.shipFrigateUpgradeList = [];
    return;
  }
  const itemsData = Object.values(items);
  workshopData.value.shipFrigateUpgradeList = itemsData.filter((i: any) => i.type === 'shipUpgrade' && i.id.indexOf(targetShipId) >= 0);
};

const currentShipFrigateUpgradeList = computed(() => {
  const ship = workshopData.value?.data?.shipSlot;
  if (!ship || !ship.id) return [];
  const itemsData = Object.values(items);
  return itemsData.filter((i: any) => i.type === 'shipUpgrade' && i.id.indexOf(ship.id) >= 0);
});

const itemSelectorRef = ref<InstanceType<typeof ItemView> | null>(null);

interface AssemblySelectorTarget {
  type: 'ship' | 'shipUpgrade' | 'weapon' | 'secondaryWeapon' | 'display' | 'armor' | 'ultimate';
  index?: number;
}

const selectorTarget = ref<AssemblySelectorTarget | null>(null);

/**
 * 打开统一物品选择器（使用与 ranking-designed-items 统一的封装与样式交互）
 * @param type 选择目标类型
 * @param index 针对带下标的槽位（武器、副武器、陈设）
 */
const openAssemblySelector = (
  type: 'ship' | 'shipUpgrade' | 'weapon' | 'secondaryWeapon' | 'display' | 'armor' | 'ultimate',
  index = 0
) => {
  if (poops.readonly || !itemSelectorRef.value) return;

  selectorTarget.value = { type, index };

  switch (type) {
    case 'ship':
      itemSelectorRef.value.openPanel(
        getShipList.value,
        'ship',
        {
          value: workshopData.value.data.shipSlot,
        }
      );
      break;

    case 'shipUpgrade':
      updateShipFrigateUpgradeList();
      itemSelectorRef.value.openPanel(
        getShipUpgradeList.value,
        'item',
        {
          filterFun: getShipUpgradeFilterList,
          value: workshopData.value.data.shipUpgradeSlot,
        }
      );
      break;

    case 'weapon':
      workshopData.value.weaponInsertIndex = index;
      itemSelectorRef.value.openPanel(
        getShipWeaponList.value,
        'item',
        {
          value: workshopData.value.data.weaponSlots[index],
        }
      );
      break;

    case 'secondaryWeapon':
      workshopData.value.secondaryWeaponInsertIndex = index;
      itemSelectorRef.value.openPanel(
        getSecondaryWeapon.value,
        'item',
        {
          value: workshopData.value.data.secondaryWeaponSlots[index],
        }
      );
      break;

    case 'display':
      workshopData.value.displayInsertIndex = index;
      itemSelectorRef.value.openPanel(
        getShipDisplayList.value,
        'item',
        {
          value: workshopData.value.data.displaySlots[index],
        }
      );
      break;

    case 'armor':
      itemSelectorRef.value.openPanel(
        getShipArmorList.value,
        'item',
        {
          value: workshopData.value.data.armorSlot,
        }
      );
      break;

    case 'ultimate':
      itemSelectorRef.value.openPanel(
        getUltimateList.value,
        'ultimate',
        {
          value: workshopData.value.data.ultimateSlot,
        }
      );
      break;
  }
};

/**
 * 统一物品选择器提交回调
 * @param id 选中的物品/实体 ID
 * @param data 选中的完整物品/实体数据
 */
const onAssemblySelectorFinish = (id: string, data: any) => {
  if (!selectorTarget.value) return;

  const target = selectorTarget.value;
  switch (target.type) {
    case 'ship':
      if (id || data?.id) {
        const actualShipId = typeof id === 'string' ? id : (data?.id || String(id));
        onSelectShip(actualShipId);
      }
      break;

    case 'shipUpgrade':
      workshopData.value.data.shipUpgradeSlot = data || (items as any)[id] || null;
      break;

    case 'weapon':
      if (target.index !== undefined) {
        workshopData.value.data.weaponSlots.splice(
          target.index,
          1,
          data || (items as any)[id] || null
        );
      }
      break;

    case 'secondaryWeapon':
      if (target.index !== undefined) {
        workshopData.value.data.secondaryWeaponSlots.splice(
          target.index,
          1,
          data || (items as any)[id] || null
        );
      }
      break;

    case 'display':
      if (target.index !== undefined) {
        workshopData.value.data.displaySlots.splice(
          target.index,
          1,
          data || (items as any)[id] || null
        );
      }
      break;

    case 'armor':
      workshopData.value.data.armorSlot = data || (items as any)[id] || null;
      break;

    case 'ultimate':
      workshopData.value.data.ultimateSlot = data || (ultimates as any)[id] || null;
      break;
  }

  selectorTarget.value = null;
};

// 保持对直接修改 workshopData.xxxModel 状态的兼容监听
watch(() => workshopData.value?.shipModel, (val) => {
  if (val) {
    workshopData.value.shipModel = false;
    openAssemblySelector('ship');
  }
});

watch(() => workshopData.value?.frigateUpgradeModel, (val) => {
  if (val) {
    workshopData.value.frigateUpgradeModel = false;
    openAssemblySelector('shipUpgrade');
  }
});

watch(() => workshopData.value?.weaponModel, (val) => {
  if (val) {
    workshopData.value.weaponModel = false;
    openAssemblySelector('weapon', workshopData.value.weaponInsertIndex);
  }
});

watch(() => workshopData.value?.secondaryWeaponModel, (val) => {
  if (val) {
    workshopData.value.secondaryWeaponModel = false;
    openAssemblySelector('secondaryWeapon', workshopData.value.secondaryWeaponInsertIndex);
  }
});

watch(() => workshopData.value?.displayModel, (val) => {
  if (val) {
    workshopData.value.displayModel = false;
    openAssemblySelector('display', workshopData.value.displayInsertIndex);
  }
});

watch(() => workshopData.value?.armorModel, (val) => {
  if (val) {
    workshopData.value.armorModel = false;
    openAssemblySelector('armor');
  }
});

watch(() => workshopData.value?.ultimateModel, (val) => {
  if (val) {
    workshopData.value.ultimateModel = false;
    openAssemblySelector('ultimate');
  }
});

watch(() => workshopData.value?.data?.shipUpgradeSlot, () => {
  updateDisplaySlotsCount()
})

watch(() => workshopData.value?.data?.shipSlot, (value) => {
  updateShipFrigateUpgradeList(value?.id);

  let result: Record<string, any> = {},
      workshop_data = workshopData.value.data

  // 选择船只，如果它已经有数据则不处理
  if (value && workshop_data.shipSlot?.id != null && workshop_data.displaySlots.length <= 0) {
    onSelectShip(workshopData.value.data.shipSlot!.id)
  }

  if (value && value.slots)
    Object.entries(value.slots).forEach((i: any) => {
      try {
        if (i && i[1] != undefined && i[1][1])
          return result[i[0]] = i[1][1];
        return result[i[0]] = {}
      } catch (e) {
        return {}
      }
    })

  cache.value.weaponDirections = result;
})

let // 获取陈设
    getShipDisplayList = computed(() => {
      let tags = ['offensiveFurniture', 'utilityFurniture']
      if (!hasMajorDisplayUpperLimit.value)
        tags.push('majorFurniture')
      return tags;
    }),
    // 获取船只列表
    getShipUpgradeList = computed(() => {
      return ['shipUpgrade']; // get All
    }),
    // 获取船只列表
    getShipList = computed(() => {
      return []; // get All
    }),
    // 获取武器列表
    getShipWeaponList = computed(() => {
      let tag = ['culverin', 'demicannon', 'bombard', 'longGun', 'torpedo'],
          conditionsTag: Record<string, string[]> = {
            'frontWeapon': ['ballista', 'seaFire'],
            'leftSideWeapon': [],
            'rightSideWeapon': [],
            'aftWeapon': []
          },
          queryTags: string[] = []

      const direction = workshopData.value.data.weaponDirections[workshopData.value.weaponInsertIndex];
      if (direction) {
        queryTags = queryTags.concat(
            tag,
            conditionsTag[direction] || []
        )
      } else {
        queryTags = queryTags.concat(tag)
      }
      return queryTags;
    }),
    // 获取副武器
    getSecondaryWeapon = computed(() => {
      return ['springloader', 'mortar', 'rocket'];
    }),
    // 获取船甲列表
    getShipArmorList = computed(() => {
      return ['armor'];
    }),
    // 获取终极技能列表
    getUltimateList = computed(() => {
      return ['powerWeapon', 'combatSkill', 'legendaryEntity'];
    }),
    // 主陈设上限
    hasMajorDisplayUpperLimit = computed(() => {
      return (workshopData.value?.data?.displaySlots || []).filter(i => i && i.type === 'majorFurniture').length >= maxMajorDisplayCount
    }),
    // 获取船只武器方向
    getShipWeaponDirection = computed(() => {
      const tag = ["frontWeapon", "leftSideWeapon", "rightSideWeapon", "aftWeapon"]

      if (cache.value.shipWeaponDirectionList.length > 0)
        return cache.value.shipWeaponDirectionList

      const shipSlot = workshopData.value?.data?.shipSlot;
      const shipDef = shipSlot?.id ? (ships as any)?.[shipSlot.id] : null;
      const slots = shipSlot?.slots || shipDef?.slots;
      if (!slots) return [];

      const d = Object.entries(slots).filter((i) => {
        return tag.indexOf(i[0]) >= 0;
      })
      cache.value.shipWeaponDirectionList = d;
      return d
    })

/**
 * 可选的武器方向
 */
const getOptionalShipWeaponDirection = () => {
  let selectedDirections = []
  workshopData.value.data.weaponDirections.forEach(i => {
    if (!i)
      return
    selectedDirections.push(i)
  })
  return getShipWeaponDirection.value.filter(i => selectedDirections.indexOf(i[0]) < 0) || []
}

/**
 * 移除插槽
 * @param type
 * @param index
 */
const noticeStore = useNoticeStore();

// 主武器插槽剪贴板（用于克隆武器、克隆词条、克隆武器和词条与粘贴）
interface WeaponSlotClipboard {
  mode: 'weapon' | 'modifications' | 'both';
  weaponId: string;
  weaponData?: any;
  modifications?: any;
}
const weaponClipboard = ref<WeaponSlotClipboard | null>(null);

const deepCloneSafe = <T,>(val: T): T => {
  if (val === null || val === undefined) return val;
  return JSON.parse(JSON.stringify(toRaw(val)));
};

const hasWeaponAt = (index: number): boolean => {
  const slot = workshopData.value.data.weaponSlots?.[index];
  return Boolean(slot && slot.id);
};

const hasWeaponModificationsAt = (index: number): boolean => {
  if (!hasWeaponAt(index)) return false;
  const mods = workshopData.value.data.weaponModifications?.[index];
  if (!mods) return false;
  if (Array.isArray(mods)) return mods.some((m: any) => Boolean(m && (m.id || Object.keys(m).length > 0)));
  if (typeof mods === 'object') return Object.values(mods).some((v: any) => Boolean(v));
  return false;
};

/**
 * 上移 / 下移主武器插槽（同步交换方向、武器与词条）
 */
const moveWeaponSlot = (index: number, delta: -1 | 1) => {
  const slots = workshopData.value.data.weaponSlots;
  const directions = workshopData.value.data.weaponDirections;
  const mods = workshopData.value.data.weaponModifications;
  const target = index + delta;
  if (!Array.isArray(slots) || target < 0 || target >= slots.length) return;

  const tmpSlot = slots[index];
  slots[index] = slots[target];
  slots[target] = tmpSlot;

  if (Array.isArray(directions)) {
    const tmpDir = directions[index];
    directions[index] = directions[target];
    directions[target] = tmpDir;
  }

  if (Array.isArray(mods)) {
    const tmpMod = mods[index];
    mods[index] = mods[target];
    mods[target] = tmpMod;
  }
};

/**
 * 克隆主武器插槽内容到剪贴板
 */
const cloneWeaponSlot = (index: number, mode: 'weapon' | 'modifications' | 'both') => {
  const slot = workshopData.value.data.weaponSlots?.[index];
  if (!slot || !slot.id) return;
  const mods = workshopData.value.data.weaponModifications?.[index] ?? null;

  if (mode === 'modifications' && !hasWeaponModificationsAt(index)) return;

  weaponClipboard.value = {
    mode,
    weaponId: String(slot.id),
    weaponData: mode !== 'modifications' ? deepCloneSafe(slot) : undefined,
    modifications: mode !== 'weapon' ? deepCloneSafe(mods) : undefined,
  };

  const tipKey = mode === 'weapon'
      ? 'assembly.workshop.weaponMenu.clonedWeapon'
      : mode === 'modifications'
          ? 'assembly.workshop.weaponMenu.clonedModifications'
          : 'assembly.workshop.weaponMenu.clonedBoth';
  noticeStore.success(t(tipKey));
};

/**
 * 粘贴剪贴板中的武器或词条（粘贴词条仅允许相同武器）
 */
const pasteWeaponSlot = (index: number) => {
  const clip = weaponClipboard.value;
  if (!clip) return;

  const slots = workshopData.value.data.weaponSlots;
  const mods = workshopData.value.data.weaponModifications;
  if (!Array.isArray(slots) || index < 0 || index >= slots.length) return;

  const targetSlot = slots[index];
  const targetWeaponId = targetSlot?.id ? String(targetSlot.id) : '';

  if (clip.mode === 'modifications') {
    if (!targetWeaponId || targetWeaponId !== clip.weaponId) {
      noticeStore.warning(t('assembly.workshop.weaponMenu.pasteModSameWeaponOnly'));
      return;
    }
    if (Array.isArray(mods)) {
      mods[index] = deepCloneSafe(clip.modifications);
    }
    noticeStore.success(t('assembly.workshop.weaponMenu.pasted'));
    return;
  }

  if (clip.mode === 'weapon') {
    slots[index] = Item.fromRawData(deepCloneSafe(clip.weaponData || {}));
    // 替换为不同武器时清空旧词条，避免词条与武器不匹配
    if (Array.isArray(mods) && targetWeaponId !== clip.weaponId) {
      mods[index] = null;
    }
    noticeStore.success(t('assembly.workshop.weaponMenu.pasted'));
    return;
  }

  // mode === 'both'
  slots[index] = Item.fromRawData(deepCloneSafe(clip.weaponData || {}));
  if (Array.isArray(mods)) {
    mods[index] = deepCloneSafe(clip.modifications ?? null);
  }
  noticeStore.success(t('assembly.workshop.weaponMenu.pasted'));
};

const onSlotRemove = (type: string, index?: number) => {
  switch (type) {
    case 'ship':
      // 删除船只时保留已配置的陈设、武器、词条与船甲，方便重选船只时自动继承
      workshopData.value.data.shipSlot = null
      return;
    case 'weapon':
      if (typeof index === 'number') {
        workshopData.value.data.weaponSlots[index] = Item.fromRawData({})
        if (workshopData.value.data.weaponModifications) {
          workshopData.value.data.weaponModifications[index] = null
        }
      }
      break;
    case 'secondaryWeapon':
      if (typeof index === 'number') {
        workshopData.value.data.secondaryWeaponSlots[index] = Item.fromRawData({})
        if (workshopData.value.data.secondaryWeaponModifications) {
          workshopData.value.data.secondaryWeaponModifications[index] = null
        }
      }
      break;
    case 'upgrade':
      workshopData.value.data.shipUpgradeSlot = null
      updateShipFrigateUpgradeList()
      updateDisplaySlotsCount()
      emit('update:model-value', onExport())
      emit('update:item-change', 'assembly')
      break;
    case 'armor':
      workshopData.value.data.armorSlot = null
      break;
    case 'ultimate':
      workshopData.value.data.ultimateSlot = null
      break;
    case 'display':
      workshopData.value.data.displaySlots[index] = Item.fromRawData({})
      break;
  }
}

/**
 * 可选船只升级
 * 自定义选择器，获取符合的船只的升级部件
 */
const getShipUpgradeFilterList = (i: any): boolean => {
  const shipId = workshopData.value?.data?.shipSlot?.id;
  if (!shipId) return false;
  const prefix = `${shipId}Upgrade`;
  if (i.id.startsWith(prefix) && /^\d+$/.test(i.id.slice(prefix.length))) {
    return true;
  }
  return false;
}

/**
 * 获取当前选中的船只升级部件的前置升级部件列表 (1 ~ N-1)
 */
const previousFrigateUpgrades = computed(() => {
  const currentSlot = workshopData.value?.data?.shipUpgradeSlot
  const shipSlot = workshopData.value?.data?.shipSlot
  if (!currentSlot || !currentSlot.id || !shipSlot || !shipSlot.id) {
    return []
  }

  const prefix = `${shipSlot.id}Upgrade`
  if (!currentSlot.id.startsWith(prefix)) {
    return []
  }

  const numStr = currentSlot.id.slice(prefix.length)
  if (!/^\d+$/.test(numStr)) {
    return []
  }

  const currentNum = parseInt(numStr, 10)
  if (currentNum <= 1) {
    return []
  }

  const list: any[] = []
  for (let i = 1; i < currentNum; i++) {
    const targetId = `${prefix}${i}`
    const itemObj = (items as any)[targetId] || workshopData.value.shipFrigateUpgradeList?.find((it: any) => it.id === targetId)
    if (itemObj) {
      list.push(itemObj)
    }
  }
  return list.reverse()
})

/**
 * 获取升级部件等级 (1 ~ 7)
 */
const getShipUpgradeTier = (upgradeItem: any, shipId?: string): number | null => {
  if (!upgradeItem) return null;
  if (typeof upgradeItem.tier === 'number' && !isNaN(upgradeItem.tier) && upgradeItem.tier > 0) {
    return upgradeItem.tier;
  }
  if (typeof upgradeItem.id === 'string') {
    if (shipId) {
      const prefix = `${shipId}Upgrade`;
      if (upgradeItem.id.startsWith(prefix)) {
        const num = parseInt(upgradeItem.id.slice(prefix.length), 10);
        if (!isNaN(num) && num > 0) return num;
      }
    }
    const match = upgradeItem.id.match(/Upgrade(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > 0) return num;
    }
  }
  return null;
}

/**
 * 根据船只和升级部件获取对应的陈设插槽数量
 */
const getExpectedFurnitureSlotCount = (): number => {
  const shipSlot = workshopData.value?.data?.shipSlot;
  if (!shipSlot || !shipSlot.id) {
    return 0;
  }

  const shipDef = (ships as any)?.[shipSlot.id] || shipSlot;
  const baseCount = shipSlot.slots?.furniture?.[0] ?? shipDef?.slots?.furniture?.[0] ?? 0;
  const upgradeSlot = workshopData.value?.data?.shipUpgradeSlot;

  if (!upgradeSlot) {
    return baseCount;
  }

  const tier = getShipUpgradeTier(upgradeSlot, shipSlot.id);
  if (!tier || tier < 1) {
    return baseCount;
  }

  const shipConfig = (shipSlotMapping as any)?.f?.[shipSlot.id];
  const furnitureSlotCount = shipConfig?.furnitureSlotCount;

  if (!furnitureSlotCount) {
    return baseCount;
  }

  let targetCount: number | undefined;
  if (Array.isArray(furnitureSlotCount)) {
    // furnitureSlotCount[0] 代表装升级部件 等级1，依此类推
    targetCount = furnitureSlotCount[tier - 1];
  } else if (typeof furnitureSlotCount === 'object') {
    targetCount = furnitureSlotCount[tier] ?? furnitureSlotCount[String(tier)] ?? furnitureSlotCount[tier - 1] ?? furnitureSlotCount[String(tier - 1)];
  }

  return typeof targetCount === 'number' ? targetCount : baseCount;
}

/**
 * 同步陈设插槽数量
 */
const updateDisplaySlotsCount = () => {
  const targetCount = getExpectedFurnitureSlotCount();
  const currentSlots = workshopData.value?.data?.displaySlots || [];

  if (currentSlots.length === targetCount) {
    return;
  }

  if (currentSlots.length < targetCount) {
    const diff = targetCount - currentSlots.length;
    const added = Array.from({length: diff}, () => Item.fromRawData({}));
    workshopData.value.data.displaySlots = [...currentSlots, ...added];
  } else {
    workshopData.value.data.displaySlots = currentSlots.slice(0, targetCount);
  }

  if (workshopData.value.displayInsertIndex >= targetCount) {
    workshopData.value.displayInsertIndex = -1;
    workshopData.value.displayModel = false;
  }
}

/**
 * 选择船
 * 更换船只时尽可能保留之前已编辑好的船甲、船甲词条、陈设、主/副武器、武器方向及武器词条，
 * 仅按新船的插槽数量与可用方向做兼容裁剪或补齐。
 * @param shipId
 */
const onSelectShip = (shipId: string) => {
  if (poops.readonly)
    return;

  const itemsData = Object.values(items),
      shipData = ships[shipId],
      shipUpItem = itemsData.filter((i: any) => i.type == 'shipUpgrade' && i.id.indexOf(shipData.id) >= 0)

  const prevUpgradeSlot = workshopData.value.data.shipUpgradeSlot;
  const prevUpgradeTier = prevUpgradeSlot && workshopData.value.data.shipSlot?.id
      ? getShipUpgradeTier(prevUpgradeSlot, workshopData.value.data.shipSlot.id)
      : 0;
  const prevDisplaySlots = Array.isArray(workshopData.value.data.displaySlots)
      ? [...workshopData.value.data.displaySlots]
      : [];
  const prevWeaponSlots = Array.isArray(workshopData.value.data.weaponSlots)
      ? [...workshopData.value.data.weaponSlots]
      : [];
  const prevWeaponDirections = Array.isArray(workshopData.value.data.weaponDirections)
      ? [...workshopData.value.data.weaponDirections]
      : [];
  const prevWeaponModifications = Array.isArray(workshopData.value.data.weaponModifications)
      ? [...workshopData.value.data.weaponModifications]
      : [];
  const prevSecondaryWeaponSlots = Array.isArray(workshopData.value.data.secondaryWeaponSlots)
      ? [...workshopData.value.data.secondaryWeaponSlots]
      : [];
  const prevSecondaryWeaponModifications = Array.isArray(workshopData.value.data.secondaryWeaponModifications)
      ? [...workshopData.value.data.secondaryWeaponModifications]
      : [];

  workshopData.value.shipModel = false;
  workshopData.value.data.shipSlot = ships[shipId] as Ship;
  workshopData.value.shipFrigateUpgradeList = shipUpItem;
  // 重置武器方向缓存，确保新船只的可用方向重新计算
  cache.value.shipWeaponDirectionList = [];

  // 升级部件：若新船存在同等级升级则自动迁移，否则置空
  if (prevUpgradeSlot) {
    if (prevUpgradeSlot.id?.startsWith(`${shipData.id}Upgrade`)) {
      workshopData.value.data.shipUpgradeSlot = prevUpgradeSlot;
    } else if (prevUpgradeTier > 0) {
      const matchedUpgrade = shipUpItem.find((u: any) => u.id === `${shipData.id}Upgrade${prevUpgradeTier}`);
      workshopData.value.data.shipUpgradeSlot = matchedUpgrade ? (matchedUpgrade as any) : null;
    } else {
      workshopData.value.data.shipUpgradeSlot = null;
    }
  }

  // 陈设插槽：优先保留已配置的非空陈设，再按新船槽位数补齐或截断
  const furnitureCount = getExpectedFurnitureSlotCount();
  const nextDisplaySlots: any[] = [];
  if (prevDisplaySlots.length <= furnitureCount) {
    nextDisplaySlots.push(...prevDisplaySlots);
    while (nextDisplaySlots.length < furnitureCount) {
      nextDisplaySlots.push(Item.fromRawData({}));
    }
  } else {
    const filled = prevDisplaySlots.filter((s: any) => s && s.id);
    const empty = prevDisplaySlots.filter((s: any) => !s || !s.id);
    nextDisplaySlots.push(...filled.slice(0, furnitureCount));
    let emptyIdx = 0;
    while (nextDisplaySlots.length < furnitureCount) {
      nextDisplaySlots.push(empty[emptyIdx++] || Item.fromRawData({}));
    }
  }
  workshopData.value.data.displaySlots = nextDisplaySlots;

  // 船甲与船甲词条：保留已编辑的船甲与词条（仅当新船无船甲槽位时清空）
  const hasArmorSlot = (shipData as any)?.slots?.armor !== 0;
  if (!hasArmorSlot) {
    workshopData.value.data.armorSlot = null;
    workshopData.value.data.armorModification = [];
  }

  // 主武器、武器方向与武器词条：按新船槽位数保留，并校验方向在新船上是否可用
  const shipConfig = shipSlotMapping.f[workshopData.value.data.shipSlot.id];
  const weaponSlotCount = shipConfig?.weaponsSlotCount?.[0]?.gunSlotCount || 0;
  const directionTagSet = new Set(['frontWeapon', 'leftSideWeapon', 'rightSideWeapon', 'aftWeapon']);
  const validDirections = new Set(
      Object.keys((shipData as any)?.slots || {}).filter(k => directionTagSet.has(k))
  );

  // 将原有主武器三元组打包，若新船槽位更少则优先保留已配置武器或方向的槽位
  const prevWeaponTuples = Array.from(
      {length: Math.max(prevWeaponSlots.length, prevWeaponDirections.length, prevWeaponModifications.length)},
      (_, idx) => ({
        slot: prevWeaponSlots[idx] || Item.fromRawData({}),
        direction: prevWeaponDirections[idx] ?? null,
        mod: prevWeaponModifications[idx] ?? null,
      })
  );
  let retainedWeaponTuples = prevWeaponTuples;
  if (prevWeaponTuples.length > weaponSlotCount) {
    const filledTuples = prevWeaponTuples.filter(t => (t.slot && t.slot.id) || t.direction);
    const emptyTuples = prevWeaponTuples.filter(t => !(t.slot && t.slot.id) && !t.direction);
    retainedWeaponTuples = [...filledTuples, ...emptyTuples].slice(0, weaponSlotCount);
  }

  const usedDirections = new Set<string>();
  const nextWeaponSlots: any[] = [];
  const nextWeaponDirections: any[] = [];
  const nextWeaponModifications: any[] = [];

  for (let idx = 0; idx < weaponSlotCount; idx++) {
    const tuple = retainedWeaponTuples[idx];
    if (tuple) {
      const dir = tuple.direction && validDirections.has(tuple.direction) && !usedDirections.has(tuple.direction)
          ? tuple.direction
          : null;
      if (dir) usedDirections.add(dir);
      nextWeaponSlots.push(tuple.slot || Item.fromRawData({}));
      nextWeaponDirections.push(dir);
      nextWeaponModifications.push(tuple.mod ?? null);
    } else {
      nextWeaponSlots.push(Item.fromRawData({}));
      nextWeaponDirections.push(null);
      nextWeaponModifications.push(null);
    }
  }

  workshopData.value.data.weaponSlots = nextWeaponSlots;
  workshopData.value.data.weaponDirections = nextWeaponDirections;
  workshopData.value.data.weaponModifications = nextWeaponModifications;

  // 副武器与副武器词条：按新船副武器槽位数保留，优先保留已配置项
  const secondaryWeaponCount = shipConfig?.weaponsSlotCount?.[0]?.secondaryWeapon || 0;
  const prevSecondaryTuples = Array.from(
      {length: Math.max(prevSecondaryWeaponSlots.length, prevSecondaryWeaponModifications.length)},
      (_, idx) => ({
        slot: prevSecondaryWeaponSlots[idx] || Item.fromRawData({}),
        mod: prevSecondaryWeaponModifications[idx] ?? null,
      })
  );
  let retainedSecondaryTuples = prevSecondaryTuples;
  if (prevSecondaryTuples.length > secondaryWeaponCount) {
    const filledSec = prevSecondaryTuples.filter(t => t.slot && t.slot.id);
    const emptySec = prevSecondaryTuples.filter(t => !t.slot || !t.slot.id);
    retainedSecondaryTuples = [...filledSec, ...emptySec].slice(0, secondaryWeaponCount);
  }

  workshopData.value.data.secondaryWeaponSlots = Array.from(
      {length: secondaryWeaponCount},
      (_, idx) => retainedSecondaryTuples[idx]?.slot || Item.fromRawData({})
  );
  workshopData.value.data.secondaryWeaponModifications = Array.from(
      {length: secondaryWeaponCount},
      (_, idx) => retainedSecondaryTuples[idx]?.mod ?? null
  );
}

/**
 * 选择终结技能
 */
const onSelectUltimate = () => {
  if (poops.readonly)
    return;

  workshopData.value.ultimateModel = false;
  if (!workshopData.value.ultimateSelect)
    return;

  workshopData.value.data.ultimateSlot = workshopData.value.ultimateSelect as any
  workshopData.value.ultimateSelect = null;
}

/**
 * 获取甲板信息
 */
const getDeckInformation = (index: number, type = 'weapon'): Record<string, any> => {
  try {
    // 添加索引边界检查
    if (index < 0 || index >= workshopData.value.data.weaponDirections.length) {
      return {};
    }

    switch (type) {
      case 'weapon':
        const weaponDirections = workshopData.value?.data?.weaponDirections?.[index],
            weapons = workshopData.value?.data?.weaponSlots?.[index];

        // 检查武器是否存在
        if (!weapons || !weapons.type) return {};

        // 顶层甲板武器 大型甲板仅有一个Top
        if (['ballista', 'seaFire'].includes(weapons.type)) return {top: 1, down: 0}
        if (weaponDirections === undefined) return {};

        // 顶层甲板武器仅能使用Top
        if (['bombard', 'longGun', 'torpedo'].includes(weapons.type)) {
          const {top} = cache.value.weaponDirections[weaponDirections] || {}
          return {top: top || 0, down: 0}
        }
        return cache.value.weaponDirections[weaponDirections] || {};

      case 'secondaryWeapon':
        const auxiliaryWeapon = cache.value.weaponDirections;
        if (!auxiliaryWeapon) return {};

        if (typeof auxiliaryWeapon['auxiliaryWeapon'] == 'number')
          return {top: auxiliaryWeapon['auxiliaryWeapon']}

        return auxiliaryWeapon['auxiliaryWeapon'] || {};

      default:
        return {};
    }
  } catch (e) {
    console.error('Error in getDeckInformation:', e)
    return {};
  }
};

/**
 * 导出数据
 */
const onExport = () => {
  const data = assemblyDataProcessing.export(workshopData.value.data)

  return toRaw(data)
}

/**
 * 导入数据
 */
const onLoad = (data) => {
  let d = assemblyDataProcessing.import(data, attr.value.assemblyUseVersion)

  if (!d || JSON.stringify(d) === '{}') return;

  if (d.shipSlot?.id && (ships as any)[d.shipSlot.id]) {
    d.shipSlot = {
      ...(ships as any)[d.shipSlot.id],
      ...d.shipSlot,
    };
  }

  workshopData.value.data = reactive({
    ...toRaw(workshopData.value.data),
    ...d
  })

  updateShipFrigateUpgradeList()
  updateDisplaySlotsCount()
  emit('update:model-value', onExport())
  emit('update:item-change', 'assembly')
  emit('update:ship-change', workshopData.value.data?.shipSlot)
}

const verify = () => {
  return assemblyDataProcessing.verify(workshopData.value.data, attr.value.assemblyUseVersion)
}

const setSetting = (attrData: AssemblyAttr) => {
  if (!attrData) return {onLoad};

  attr.value = {
    ...attr.value,
    ...attrData
  }

  return {onLoad}
}

/**
 * 清理
 */
const onErasure = () => {
  onSlotRemove('ship')
  onSlotRemove('armor')
  onSlotRemove('ultimate')
}

defineExpose({
  onExport,
  onLoad,
  onErasure,
  setSetting,
  verify,
  workshopData,
  getShip: () => workshopData.value?.data?.shipSlot,
  data: workshopData.value.data
})

defineOptions({name: 'AssemblyWidget'})
</script>

<template>
  <v-row class="workshop-ship-interior position-relative pa-5 mt-3" :class="poops.class">
    <v-col class="position-relative" style="z-index: 5" cols="12" lg="12">
      <v-col>
        <div class="mb-12">
          <v-row no-gutters align="end">
            <v-col cols="auto" id="ship_select">
              <!-- 船只 视图卡槽 S -->
              <ItemSlotBase size="110px" v-if="!readonly && !workshopData.data.shipSlot"
                            @click="openAssemblySelector('ship')">
                <v-card class="w-100 d-flex align-center justify-center">
                  <v-icon icon="mdi-plus" size="50"></v-icon>
                </v-card>
              </ItemSlotBase>
              <ItemSlotBase size="110px" v-else-if="readonly && isShowEmpty && !workshopData.data.shipSlot">
                <v-card variant="text" class="w-100 d-flex align-center justify-center">
                  <AssemblySvgIcon name="blockHelper" class="opacity-30" size="50"></AssemblySvgIcon>
                </v-card>
              </ItemSlotBase>

              <v-hover v-slot="{ isHovering, props : propsHoverClose }" v-else>
                <v-card
                    v-bind="propsHoverClose"
                    variant="text"
                    class="mx-auto">
                  <ItemSlotBase size="150px"
                                v-if="workshopData.data.shipSlot && workshopData.data.shipSlot.id"
                                :padding="2"
                                :class="[workshopData.data.shipSlot && workshopData.data.shipSlot.id ? 'bg-amber-test' : '']">
                    <ShipIconWidget :id="workshopData.data.shipSlot.id"
                                    :is-show-tooltip="poops.perfectDisplay"
                                    :isOpenDetail="false"
                                    :margin="0"
                                    :padding="0"/>
                  </ItemSlotBase>

                  <v-overlay
                      v-if="!readonly"
                      :model-value="!!isHovering"
                      class="align-center justify-center"
                      scrim="#000"
                      @click="onSlotRemove('ship')"
                      contained>
                    <v-icon icon="mdi-delete" color="red" size="50"></v-icon>
                  </v-overlay>
                </v-card>

                <div class="mt-2 text-center text-caption text-grey w-100 " :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                  <ShipName :id="workshopData.data.shipSlot.id" :locale="poops.locale"></ShipName>
                </div>
              </v-hover>
              <!-- 船只 视图卡槽 E -->
            </v-col>

            <v-col class="ml-2" cols="auto">
              <!-- 升级部件 视图卡槽 S -->
              <div v-if="workshopData.data.shipUpgradeSlot">
                <v-hover v-slot="{ isHovering, props : propsHoverClose }">
                  <div>
                    <v-card
                        class="mx-auto"
                        variant="text"
                        v-bind="propsHoverClose">
                      <ItemSlotBase
                          size="99px"
                          :class="[workshopData.data.shipUpgradeSlot ? 'bg-amber-test' : '']">
                        <ItemIconWidget :id="workshopData.data.shipUpgradeSlot.id"
                                        :is-open-detail="!readonly"
                                        :is-show-tooltip="poops.perfectDisplay"></ItemIconWidget>
                      </ItemSlotBase>

                      <v-overlay
                          v-if="!readonly"
                          :model-value="!!isHovering"
                          class="align-center justify-center"
                          scrim="#000"
                          @click="onSlotRemove('upgrade')"
                          contained>
                        <v-icon icon="mdi-delete" color="red" size="40"></v-icon>
                      </v-overlay>
                    </v-card>

                    <div class="mt-2 text-center text-caption text-grey w-100 " :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                      <ItemName :data="castToAny(workshopData.data.shipUpgradeSlot)" :locale="poops.locale"></ItemName>
                    </div>
                  </div>
                </v-hover>
              </div>

              <ItemSlotBase size="80px" :padding="1"
                            @click="openAssemblySelector('shipUpgrade')"
                            v-if="!readonly && !workshopData.data.shipUpgradeSlot && (currentShipFrigateUpgradeList.length > 0 || workshopData.shipFrigateUpgradeList?.length > 0)">
                <v-card class="w-100 d-flex align-center justify-center">
                  <v-icon icon="mdi-plus" size="20"></v-icon>
                </v-card>
              </ItemSlotBase>
              <ItemSlotBase size="80px" :padding="1"
                            v-else-if="readonly && isShowEmpty && !workshopData.data.shipUpgradeSlot && (currentShipFrigateUpgradeList.length > 0 || workshopData.shipFrigateUpgradeList?.length > 0)">
                <v-card variant="text" class="w-100 d-flex align-center justify-center">
                  <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                </v-card>
              </ItemSlotBase>
              <!-- 升级部件 视图卡槽 E -->
            </v-col>
            <v-col cols="auto" v-if="previousFrigateUpgrades.length > 0">
              <!-- 升级部件 - 上一级预览 视图卡槽 S -->
              <div style="display: grid; grid-template-columns: repeat(3, max-content); align-items: start; justify-items: center; justify-content: start;">
                <div v-for="prevUpgrade in previousFrigateUpgrades" :key="prevUpgrade.id">
                  <v-card variant="text" class="mx-auto pa-0 ma-0">
                    <ItemSlotBase size="45px" class="bg-amber-test">
                      <ItemIconWidget :id="prevUpgrade.id"
                                      :is-open-detail="!readonly"
                                      :is-show-tooltip="poops.perfectDisplay"></ItemIconWidget>
                    </ItemSlotBase>
                  </v-card>
                </div>
              </div>

              <div class="mt-2 text-center text-caption text-grey w-100" :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                {{ t('assembly.workshop.previousFrigateUpgrades') }}
              </div>
              <!-- 升级部件 - 上一级预览 视图卡槽 E -->
            </v-col>
          </v-row>
        </div>

        <div>
          <div>
            <v-row justify="start">
              <!-- 陈设 卡槽 S -->
              <v-col cols="12" sm="4" md="2" lg="2">
                <v-card variant="tonal" class="mb-2 py-2 px-10 font-weight-bold text-center singe-line">
                  {{ t('assembly.workshop.displayTitle') }} ({{ workshopData.data.displaySlots.length || 0 }})
                </v-card>

                <template v-if="appStore.isDebug">
                  {{ workshopData.data.displaySlots || [] }}
                </template>

                <v-row>
                  <v-col
                      v-for="(display, displayIndex) in workshopData.data.displaySlots"
                      :key="displayIndex"
                      cols="4"
                      sm="6"
                      md="12"
                      lg="12">
                    <v-row :justify="mobile ? 'center' : 'start'"
                           style="  display: flex;flex-wrap: nowrap;"
                           v-if="!readonly || isShowEmpty || (display && display.id != null)">
                      <v-col cols="auto">
                        <v-card variant="text" class="bg-transparent text-center pt-1" min-height="40" min-width="30">
                          <span class="text-amber-lighten-5">{{ number.intToRoman(displayIndex + 1) }}</span>
                          <template v-slot:image>
                            <AssemblySvgIcon name="tableFurniture" class="opacity-20" size="38"></AssemblySvgIcon>
                          </template>
                        </v-card>
                      </v-col>
                      <v-col cols="auto">
                        <div>
                          <ItemSlotBase size="80px" class="pa-2"
                                        v-if="!readonly && (!display || display.id == null)">
                            <v-card class="w-100 d-flex align-center justify-center"
                                    variant="text"
                                    :disabled="readonly"
                                    @click="openAssemblySelector('display', displayIndex)">
                              <v-icon icon="mdi-plus"></v-icon>
                            </v-card>
                          </ItemSlotBase>
                          <ItemSlotBase size="80px" v-else-if="readonly && isShowEmpty && (!display || display.id == null)">
                            <v-card variant="text" class="w-100 d-flex align-center justify-center">
                              <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                            </v-card>
                          </ItemSlotBase>

                          <v-hover v-slot="{ isHovering, props : propsHoverClose }" v-if="display && display.id">
                            <v-card variant="text" v-bind="propsHoverClose">
                              <ItemSlotBase size="80px" class="pa-1" :id="display.id">
                                <ItemIconWidget :id="display.id" :is-open-detail="false" :is-show-tooltip="readonly"></ItemIconWidget>
                              </ItemSlotBase>
                              <div class="text-center text-caption text-grey w-100" :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                                <ItemName :data="castToAny(display)" :locale="poops.locale"></ItemName>
                              </div>

                              <v-overlay
                                  v-if="!readonly"
                                  :model-value="!!isHovering"
                                  class="align-center justify-center"
                                  scrim="#000"
                                  @click="onSlotRemove('display', displayIndex)"
                                  contained>
                                <v-icon icon="mdi-delete" color="red" size="40"></v-icon>
                              </v-overlay>
                            </v-card>
                          </v-hover>
                        </div>
                      </v-col>
                    </v-row>
                  </v-col>
                </v-row>
              </v-col>
              <!-- 陈设 卡槽 E -->

              <!-- 武器列表 卡槽 S -->
              <v-col cols="12" sm="8" md="10" lg="6">
                <!-- 主 -->
                <v-card variant="tonal" class="mb-2 py-2 font-weight-bold text-center">
                  {{ t('assembly.workshop.weaponTitle') }}
                </v-card>

                <v-row class="font-weight-bold" align="center">
                  <v-col cols="auto">
                    <img src="../assets/images/icon-weapon.webp" height="28" width="28"/>
                  </v-col>
                  <v-col>
                    <v-divider opacity=".2" thickness="2"></v-divider>
                  </v-col>
                  <v-col cols="auto" class="opacity-50">
                    {{ t('assembly.workshop.mainWeapon') }}
                  </v-col>
                </v-row>
                <div class="ml-5 mb-2"
                     v-if="workshopData.data.weaponSlots && workshopData.data.weaponSlots.length > 0"
                     v-for="(i, index) in workshopData.data.weaponSlots"
                     :key="index">

                  <template v-if="isShowEmpty || workshopData.data.weaponSlots[index] && workshopData.data.weaponSlots[index]?.id">
                    <v-row align="start">
                      <v-col cols="auto" class="d-dlex justify-center align-center">
                        <ShipTopDownPerspectiveWidget
                            :left="workshopData.data.weaponDirections[index] == 'leftSideWeapon'"
                            :right="workshopData.data.weaponDirections[index] == 'rightSideWeapon'"
                            :center-top="workshopData.data.weaponDirections[index] == 'frontWeapon'"
                            :center-down="workshopData.data.weaponDirections[index] == 'aftWeapon'"
                            class="mx-5 mt-2"></ShipTopDownPerspectiveWidget>
                      </v-col>
                      <v-col>
                        <!-- 武器方向 S -->
                        <p class="mb-2 ml-n5 pl-5">
                          <v-select v-if="!readonly" v-model="workshopData.data.weaponDirections[index]"
                                    hide-details
                                    clearable
                                    :context-locale="poops.locale"
                                    :placeholder="t('assembly.selectWeaponDirection')"
                                    variant="solo-filled"
                                    density="compact"
                                    item-value="0"
                                    item-title="0"
                                    :disabled="readonly"
                                    :items="getOptionalShipWeaponDirection()">
                            <template v-slot:item="{ props: itemProps, item }">
                              <v-list-item v-bind="itemProps">
                                <template v-slot:title>
                                  <v-row align="center">
                                    <v-col cols="auto" class="d-dlex justify-center align-center">
                                      <ShipTopDownPerspectiveWidget
                                          :size="'sm'"
                                          :left="(item.raw ?? item)[0] == 'leftSideWeapon'"
                                          :right="(item.raw ?? item)[0] == 'rightSideWeapon'"
                                          :center-top="(item.raw ?? item)[0] == 'frontWeapon'"
                                          :center-down="(item.raw ?? item)[0] == 'aftWeapon'"></ShipTopDownPerspectiveWidget>
                                    </v-col>
                                    <v-col>
                                      {{ t(`codex.ship.${(item.raw ?? item)[0]}`) }}
                                    </v-col>
                                  </v-row>
                                </template>
                              </v-list-item>
                            </template>
                            <template v-slot:chip="{item}">
                              {{ t(`codex.ship.${workshopData.data.weaponDirections[index]}`) }}
                            </template>
                            <template v-slot:no-data>
                              <EmptyView></EmptyView>
                            </template>
                          </v-select>
                        </p>
                        <!-- 武器方向 E -->

                        <v-row>
                          <v-col cols="auto">
                            <v-hover v-slot="{ isHovering, props : propsHoverClose }" v-if="workshopData.data.weaponSlots[index] && workshopData.data.weaponSlots[index]?.id">
                              <v-card variant="text" class="position-relative" v-bind="propsHoverClose">
                                <ItemSlotBase size="80px" class="pa-1" v-if="i && i.id" :id="i.id">
                                  <ItemIconWidget :id="i.id" :is-show-tooltip="readonly" :is-open-detail="false"></ItemIconWidget>
                                </ItemSlotBase>
                                <div class="text-center text-caption text-grey w-100" :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                                  <ItemName :data="castToAny(i)" :locale="poops.locale"></ItemName>
                                </div>

                                <v-overlay
                                    v-if="!readonly"
                                    :model-value="!!isHovering"
                                    class="align-center justify-center"
                                    scrim="#000"
                                    @click="onSlotRemove('weapon', index)"
                                    contained>
                                  <v-icon icon="mdi-delete" color="red" size="40"></v-icon>
                                </v-overlay>
                              </v-card>
                            </v-hover>
                            <ItemSlotBase size="80px" v-else-if="readonly">
                              <v-card variant="text" class="w-100 d-flex align-center justify-center">
                                <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                              </v-card>
                            </ItemSlotBase>
                            <ItemSlotBase size="80px" v-else-if="!workshopData.data.weaponDirections[index]">
                              <v-card variant="text" class="w-100 d-flex align-center justify-center">
                                <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                              </v-card>
                            </ItemSlotBase>
                            <ItemSlotBase size="80px" v-else>
                              <v-card class="w-100 d-flex align-center justify-center"
                                      variant="text"
                                      @click="openAssemblySelector('weapon', index)">
                                <v-icon icon="mdi-plus"></v-icon>
                              </v-card>
                            </ItemSlotBase>

                            <!-- 武器模组插槽 !perfectDisplay &&  -->
                            <div class="mb-2 mt-1" v-if="workshopData.data.weaponSlots && workshopData.data.weaponSlots[index] && workshopData.data.weaponSlots[index]?.id != null">
                              <WeaponModificationWidget :readonly="readonly"
                                                        :disabled="workshopData.data.weaponSlots[index]?.id == null"
                                                        :data="i"
                                                        size="14"
                                                        v-model="workshopData.data.weaponModifications[index]"></WeaponModificationWidget>
                            </div>
                          </v-col>
                          <v-col class="d-flex align-start">
                            <div class="w-100">
                              <div class="opacity-80 text-deck-information d-flex align-center singe-line w-100 mt-2 mb-2">
                                <span class="u" v-if="workshopData.data.weaponDirections[index]">{{ t(`codex.ship.${workshopData.data.weaponDirections[index]}`) }}</span>
                                <v-divider thickness="2" opacity=".2"></v-divider>
                                <v-menu v-if="!readonly" location="bottom end">
                                  <template v-slot:activator="{ props: menuProps }">
                                    <v-btn
                                        v-bind="menuProps"
                                        icon="mdi-dots-vertical"
                                        size="x-small"
                                        variant="text"
                                        density="compact"
                                        class="ml-1">
                                    </v-btn>
                                  </template>
                                  <v-list density="compact" min-width="180" border rounded="lg" class="pa-1">
                                    <v-list-item
                                        rounded="lg"
                                        prepend-icon="mdi-arrow-up"
                                        :disabled="index === 0"
                                        @click="moveWeaponSlot(index, -1)">
                                      <v-list-item-title>{{ t('assembly.workshop.weaponMenu.moveUp') }}</v-list-item-title>
                                    </v-list-item>
                                    <v-list-item
                                        rounded="lg"
                                        prepend-icon="mdi-arrow-down"
                                        :disabled="index >= workshopData.data.weaponSlots.length - 1"
                                        @click="moveWeaponSlot(index, 1)">
                                      <v-list-item-title>{{ t('assembly.workshop.weaponMenu.moveDown') }}</v-list-item-title>
                                    </v-list-item>

                                    <v-divider class="my-1"></v-divider>

                                    <v-list-item
                                        rounded="lg"
                                        prepend-icon="mdi-content-copy"
                                        :disabled="!hasWeaponAt(index)"
                                        @click="cloneWeaponSlot(index, 'weapon')">
                                      <v-list-item-title>{{ t('assembly.workshop.weaponMenu.cloneWeapon') }}</v-list-item-title>
                                    </v-list-item>
                                    <v-list-item
                                        rounded="lg"
                                        prepend-icon="mdi-auto-fix"
                                        :disabled="!hasWeaponModificationsAt(index)"
                                        @click="cloneWeaponSlot(index, 'modifications')">
                                      <v-list-item-title>{{ t('assembly.workshop.weaponMenu.cloneModifications') }}</v-list-item-title>
                                    </v-list-item>
                                    <v-list-item
                                        rounded="lg"
                                        prepend-icon="mdi-content-duplicate"
                                        :disabled="!hasWeaponAt(index)"
                                        @click="cloneWeaponSlot(index, 'both')">
                                      <v-list-item-title>{{ t('assembly.workshop.weaponMenu.cloneWeaponAndModifications') }}</v-list-item-title>
                                    </v-list-item>

                                    <v-divider class="my-1"></v-divider>

                                    <v-list-item
                                        rounded="lg"
                                        prepend-icon="mdi-content-paste"
                                        :disabled="!weaponClipboard"
                                        @click="pasteWeaponSlot(index)">
                                      <v-list-item-title>{{ t('assembly.workshop.weaponMenu.paste') }}</v-list-item-title>
                                    </v-list-item>
                                  </v-list>
                                </v-menu>
                              </div>
                              <p class="opacity-80 text-deck-information">{{ t('codex.ship.topDeck') }}
                                <v-chip size="x-small" density="compact" :variant="getDeckInformation(index).top ? 'flat' : 'tonal'">{{ getDeckInformation(index).top || 0 }}</v-chip>
                              </p>
                              <p class="opacity-80 text-deck-information">{{ t('codex.ship.lowerDeck') }}
                                <v-chip size="x-small" density="compact" :variant="getDeckInformation(index).lower ? 'flat' : 'tonal'">{{ getDeckInformation(index).lower || 0 }}</v-chip>
                              </p>
                            </div>
                          </v-col>
                        </v-row>

                        <!-- 武器模组插槽 仅展示 -->
                        <div class="mb-2 mt-1" v-if="perfectDisplay">
                          <WeaponModificationOnlyShowWidget
                              :item-data="castToAny(i)"
                              :mod-data="workshopData.data.weaponModifications[index]"></WeaponModificationOnlyShowWidget>
                        </div>
                      </v-col>
                      <v-col cols="auto" v-if="attr.isShowWeaponIconArray">
                        <v-row no-gutters v-if="i && i.id" :class="[!i.id ? 'opacity-30' : '']">
                          <v-col align="center" class="mt-n1" v-if="getDeckInformation(index).top">
                            <v-icon icon="mdi-chevron-up" size="16"></v-icon>
                            <ItemSlotBase size="40px"
                                          v-if="i.id"
                                          :padding="0"
                                          :margin="0"
                                          v-for="(p, pIndex) in getDeckInformation(index).top" :key="pIndex + p">
                              <ItemIconWidget :id="i.id" v-if="i.id"
                                              :padding="0"
                                              :margin="0"
                                              :is-show-tooltip="false"
                                              :is-open-detail="false"></ItemIconWidget>
                            </ItemSlotBase>
                          </v-col>
                          <v-col align="center" class="mt-n1" v-if="getDeckInformation(index).lower">
                            <v-icon icon="mdi-chevron-down" size="16"></v-icon>
                            <ItemSlotBase size="40px"
                                          v-if="i.id"
                                          :padding="0"
                                          :margin="0"
                                          v-for="(p, pIndex) in getDeckInformation(index).lower"
                                          :key="pIndex">
                              <ItemIconWidget :id="i.id"
                                              :padding="0"
                                              :margin="0"
                                              :is-show-tooltip="false"
                                              :is-open-detail="false"></ItemIconWidget>
                            </ItemSlotBase>
                          </v-col>
                        </v-row>
                      </v-col>
                    </v-row>
                  </template>
                </div>
                <div v-else>
                  <EmptyView></EmptyView>
                </div>

                <!-- 副 -->
                <v-row class="font-weight-bold" align="center">
                  <v-col cols="auto">
                    <img src="../assets/images/icon-weapon.webp" height="28" width="28"/>
                  </v-col>
                  <v-col>
                    <v-divider opacity=".2" thickness="2"></v-divider>
                  </v-col>
                  <v-col cols="auto" class="opacity-50">
                    {{ t('assembly.workshop.secondaryWeapon') }}
                  </v-col>
                </v-row>

                <div class="ml-5 mb-2"
                     v-if="workshopData.data.secondaryWeaponSlots && workshopData.data.secondaryWeaponSlots.length > 0"
                     v-for="(i, index) in workshopData.data.secondaryWeaponSlots" :key="index">

                  <template v-if="isShowEmpty || workshopData.data.secondaryWeaponSlots[index] && workshopData.data.secondaryWeaponSlots[index]?.id != null">
                    <v-row align="center">
                      <v-col cols="auto" class="d-dlex justify-center align-center">
                        <ShipTopDownPerspectiveWidget
                            :centerCenter="i && !!i.id"
                            class="mx-5 mt-2"></ShipTopDownPerspectiveWidget>
                      </v-col>
                      <v-col>
                        <v-row>
                          <v-col cols="auto">
                            <v-hover v-slot="{ isHovering, props : propsHoverClose }" v-if="workshopData.data.secondaryWeaponSlots[index] && workshopData.data.secondaryWeaponSlots[index]?.id">
                              <v-card variant="text" class="position-relative" v-bind="propsHoverClose">
                                <ItemSlotBase size="80px" class="pa-1" v-if="i && i.id" :id="i.id">
                                  <ItemIconWidget :id="i.id" :is-show-tooltip="readonly"></ItemIconWidget>
                                </ItemSlotBase>
                                <div class="text-center text-caption text-grey w-100" :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                                  <ItemName :data="castToAny(i)" :locale="poops.locale"></ItemName>
                                </div>

                                <v-overlay
                                    v-if="!readonly"
                                    :model-value="!!isHovering"
                                    class="align-center justify-center"
                                    scrim="#000"
                                    @click="onSlotRemove('secondaryWeapon', index)"
                                    contained>
                                  <v-icon icon="mdi-delete" color="red" size="40"></v-icon>
                                </v-overlay>
                              </v-card>
                            </v-hover>
                            <ItemSlotBase size="80px" v-else-if="readonly && workshopData.data.secondaryWeaponSlots[index] && workshopData.data.secondaryWeaponSlots[index]?.id == null">
                              <v-card variant="text" class="w-100 d-flex align-center justify-center">
                                <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                              </v-card>
                            </ItemSlotBase>
                            <ItemSlotBase size="80px" v-else>
                              <v-card class="w-100 d-flex align-center justify-center"
                                      variant="text"
                                      :disabled="readonly"
                                      @click="openAssemblySelector('secondaryWeapon', index)">
                                <v-icon icon="mdi-plus"></v-icon>
                              </v-card>
                            </ItemSlotBase>

                            <!-- 副武器模组插槽 -->
                            <div class="mb-2 mt-1">
                              <WeaponModificationWidget :readonly="readonly"
                                                        :disabled="workshopData.data.secondaryWeaponSlots[index]?.id == null"
                                                        :data="i"
                                                        size="14"
                                                        v-model="workshopData.data.secondaryWeaponModifications[index]"></WeaponModificationWidget>
                            </div>
                          </v-col>
                          <v-col class="d-flex align-start">
                            <div class="w-100">
                              <v-divider thickness="2" opacity=".2" class="w-100 mt-2 mb-2"></v-divider>
                              <p class="opacity-80 text-deck-information">{{ t('codex.ship.topDeck') }}
                                <v-chip size="x-small" density="compact" :variant="getDeckInformation(index, 'secondaryWeapon').top ? 'flat' : 'tonal'">{{ getDeckInformation(index, 'secondaryWeapon').top || 0 }}</v-chip>
                              </p>
                            </div>
                          </v-col>
                          <v-col cols="auto" v-if="attr.isShowWeaponIconArray">
                            <v-row no-gutters v-if="i && i.id" :class="[!i.id ? 'opacity-30' : '']">
                              <v-col align="center" class="mt-n1">
                                <v-icon icon="mdi-chevron-up" size="16"></v-icon>
                                <ItemSlotBase size="40px"
                                              padding="0"
                                              v-for="(p, pIndex) in getDeckInformation(index, 'secondaryWeapon').top" :key="pIndex + p">
                                  <ItemIconWidget :id="i.id" v-if="i.id"
                                                  :is-show-tooltip="false"
                                                  :is-open-detail="false"></ItemIconWidget>
                                </ItemSlotBase>
                              </v-col>
                            </v-row>
                          </v-col>
                        </v-row>

                        <!-- 武器模组插槽 仅展示 -->
                        <div class="mb-2 mt-1" v-if="perfectDisplay">
                          <WeaponModificationOnlyShowWidget
                              :item-data="castToAny(i)"
                              :mod-data="workshopData.data.secondaryWeaponModifications[index]"></WeaponModificationOnlyShowWidget>
                        </div>
                      </v-col>
                    </v-row>
                  </template>
                </div>
                <div v-else>
                  <EmptyView></EmptyView>
                </div>
              </v-col>
              <!-- 武器列表 卡槽 E -->

              <!-- 船甲 卡槽 S -->
              <v-col cols="12" md="auto" lg="auto">
                <v-card variant="tonal" class="mb-2 py-2 px-10 font-weight-bold text-center singe-line">
                  {{ t('assembly.workshop.armorTitle') }}
                </v-card>

                <div class="d-flex align-center justify-center">
                  <template v-if="isShowEmpty || workshopData.data.armorSlot">
                    <v-hover v-slot="{ isHovering, props : propsHoverClose }" v-if="workshopData.data.armorSlot">
                      <v-card variant="text" v-bind="propsHoverClose" class="position-relative d-flex flex-column align-center">
                        <ItemSlotBase size="80px" class="pa-1 mx-auto" :id="workshopData.data.armorSlot.id">
                          <ItemIconWidget :id="workshopData.data.armorSlot.id" :is-open-detail="false" :is-show-tooltip="readonly"></ItemIconWidget>
                        </ItemSlotBase>
                        <div class="text-center text-caption text-grey w-100" :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                          <ItemName :data="castToAny(workshopData.data.armorSlot)" :locale="poops.locale"></ItemName>
                        </div>
                        <v-overlay
                            v-if="!readonly"
                            :model-value="!!isHovering"
                            class="align-center justify-center"
                            scrim="#000"
                            @click="onSlotRemove('armor')"
                            contained>
                          <v-icon icon="mdi-delete" color="red" size="40"></v-icon>
                        </v-overlay>
                      </v-card>
                    </v-hover>

                    <ItemSlotBase size="80px" v-if="!readonly && !workshopData.data.armorSlot">
                      <v-card class="w-100 d-flex align-center justify-center"
                              variant="text"
                              @click="openAssemblySelector('armor')"
                              :disabled="readonly">
                        <v-icon icon="mdi-plus" size="30"></v-icon>
                      </v-card>
                    </ItemSlotBase>
                    <ItemSlotBase size="80px" class="pa-2 d-flex justify-center align-center" v-else-if="readonly && !workshopData.data.armorSlot">
                      <v-card variant="text" class="w-100 h-100 d-flex align-center justify-center">
                        <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                      </v-card>
                    </ItemSlotBase>
                  </template>
                </div>

                <template v-if="workshopData.data.armorSlot != null">
                  <!-- 船甲模组插槽 -->
                  <div class="d-flex justify-center mb-2 mt-1">
                    <WeaponModificationWidget :readonly="readonly"
                                              :data="workshopData.data.armorSlot"
                                              size="14"
                                              v-model="workshopData.data.armorModification[0]"></WeaponModificationWidget>
                  </div>

                  <!-- 船甲模组插槽 仅展示 -->
                  <div class="mb-2 mt-1" style="max-width: 300px" v-if="perfectDisplay">
                    <WeaponModificationOnlyShowWidget
                        :item-data="castToAny(workshopData.data.armorSlot)"
                        :mod-data="workshopData.data.armorModification[0]"></WeaponModificationOnlyShowWidget>
                  </div>
                </template>
              </v-col>
              <!-- 船甲 卡槽 E -->

              <!-- 终极技能 卡槽 S -->
              <v-col cols="12" md="auto" lg="auto">
                <v-card variant="tonal" class="mb-2 py-2 px-10 font-weight-bold text-center singe-line">
                  {{ t('assembly.workshop.ultimateTitle') }}
                </v-card>

                <div class="d-flex align-center justify-center">
                  <template v-if="isShowEmpty || workshopData.data.ultimateSlot">
                    <v-hover v-slot="{ isHovering, props }" v-if="workshopData.data.ultimateSlot">
                      <v-card v-bind="props" variant="text" class="position-relative">
                        <ItemSlotBase size="80px">
                          <UltimateIconWidget :id="workshopData.data.ultimateSlot.id"
                                              :is-open-detail="false"
                                              :is-show-tooltip="false"
                                              :padding="0"
                                              :margin="0"></UltimateIconWidget>
                        </ItemSlotBase>
                        <div class="text-center text-caption text-grey w-100" :class="{'singe-line': !(isFullName || attr.isFullName)}" v-if="attr.isShowItemName">
                          <UltimateName :id="castToAny(workshopData.data.ultimateSlot).id" :locale="poops.locale"></UltimateName>
                        </div>
                        <v-overlay
                            v-if="!readonly"
                            :model-value="!!isHovering"
                            class="align-center justify-center"
                            scrim="#000"
                            @click="onSlotRemove('ultimate')"
                            contained>
                          <v-icon icon="mdi-delete" color="red" size="40"></v-icon>
                        </v-overlay>
                      </v-card>
                    </v-hover>

                    <ItemSlotBase size="80px" v-if="!readonly && !workshopData.data.ultimateSlot">
                      <v-card class="w-100 d-flex align-center justify-center"
                              variant="text"
                              @click="openAssemblySelector('ultimate')"
                              :disabled="readonly">
                        <v-icon icon="mdi-plus" size="30"></v-icon>
                      </v-card>
                    </ItemSlotBase>
                    <ItemSlotBase size="80px" class="pa-2 d-flex justify-center align-center" v-else-if="readonly && !workshopData.data.ultimateSlot">
                      <v-card variant="text" class="w-100 h-100 d-flex align-center justify-center">
                        <AssemblySvgIcon name="blockHelper" class="opacity-30" size="20"></AssemblySvgIcon>
                      </v-card>
                    </ItemSlotBase>
                  </template>
                </div>
              </v-col>
              <!-- 终极技能 卡槽 E -->

            </v-row>
          </div>
        </div>
      </v-col>
    </v-col>

    <div class="assembly-show-image-box" :class="hasImageSlot ? 'overflow-hidden' : ''">
      <slot name="image"></slot>
      <div class="assembly-variable-gradient" v-if="hasImageSlot"></div>
      <div class="background-dot-grid" v-if="hasImageSlot"></div>
    </div>
  </v-row>

  <template v-if="!readonly">
    <!-- 统一物品选择器（使用与 ranking-designed-items 统一的封装组件） S -->
    <ItemView
        ref="itemSelectorRef"
        @finish="onAssemblySelectorFinish"
        @close="() => (selectorTarget = null)"
    />
    <!-- 统一物品选择器 E -->
  </template>
</template>

<style lang="less">
@import "@/assets/styles/link";

.workshop-ships-show-image {
  img {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
  }
}
</style>

<style scoped lang="less">
.workshop-ship {
  background-color: #000;
  user-select: none;
}

.workshop-ship-interior {
  user-select: none;
}

.workshop-ships-show-image {
  -webkit-user-drag: none;
  position: absolute;
  z-index: 1;
  right: 0;
  width: 400px;
}

.text-deck-information {
  font-size: 12px;
}

.assembly-show-image-box {
  position: absolute !important;
  right: 0;
  top: 0;
  z-index: 0;
  opacity: .3;
  width: 100%;
  height: 100%;
  min-height: 300px;
  max-height: 500px;
}

.assembly-variable-gradient {
  --gradient-start: rgba(0, 0, 0, 0);
  --gradient-end: #000000;

  pointer-events: none;
  position: absolute;
  z-index: 2;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  box-shadow: inset -60px 30px 30px #000,
  inset 10px 10px 30px #000,
  inset 300px 40px 100px #000,
  inset 600px 0 1000px rgba(0, 0, 0, 0.58),
  inset 0px -30px 30px #000;

  &:after {
    content: "";
    display: block;
    width: 100%;
    opacity: .8;
  }
}
</style>
