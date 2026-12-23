<script setup lang="ts">
import RhombusWidget from "@/components/snbWidget/rhombusWidget.vue";
import {Item} from "glow-prow-data/src/entity/Items";
import {computed, nextTick, onMounted, ref, toRaw, watch} from "vue";
import type {Rarity} from "glow-prow-data/src/types/Rarity";
import {Modifications} from "glow-prow-data";
import {useI18n} from "vue-i18n";
import EmptyView from "@/components/EmptyView.vue";
import ModName from "@/components/snbWidget/modName.vue";
import ModDescription from "@/components/snbWidget/modDescription.vue";
import BtnWidget from "@/components/snbWidget/btnWidget.vue";
import ModIconWidget from "@/components/snbWidget/modIconWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import type {ModCategory, ModItem, ModRarity, ModSlot} from "@/assets/types/Codex";
import {filterAvailableModifications, getWeaponAllowedGrades, WEAPON_MOD_SLOT_CONFIG,} from "@/assets/sripts/modification_util";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";
import AffixContainerView from "@/components/AffixContainerView.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const MOD_TYPE_ICON_CATEGORY = 'modifications/slotTypeIcons'
const cdnStore = useCDNAssetsServiceStore()
const getModTypeIconUrl = (type: string) => cdnStore.currentService.image.url({
  'glow-prow': {id: type, category: MOD_TYPE_ICON_CATEGORY},
  'glow-prow-zh-cn': {id: type, category: MOD_TYPE_ICON_CATEGORY},
  'local-test': {id: type, category: MOD_TYPE_ICON_CATEGORY}
})

const WEAPON_MOD_CONFIG: Record<Rarity, { slotType: ModRarity[] }> = {
  common: {slotType: WEAPON_MOD_SLOT_CONFIG.common},
  uncommon: {slotType: WEAPON_MOD_SLOT_CONFIG.uncommon},
  rare: {slotType: WEAPON_MOD_SLOT_CONFIG.rare},
  epic: {slotType: WEAPON_MOD_SLOT_CONFIG.epic},
  legendary: {slotType: WEAPON_MOD_SLOT_CONFIG.legendary}
};

const MOD_STYLE_CONFIG: Record<ModRarity, string> = {
  'basic': '#D0FFD024',
  'advanced': '#BBDCFF24',
  'special': '#F9EBFF24',
  'mythic': '#FFB74D24'
};

const props = withDefaults(defineProps<{
  size?: string | number,
  readonly?: boolean,
  data: Item | any,
  disabled?: boolean,
  type?: string,
  modelValue?: ModSlot[],
  block?: boolean,
  variant?: any,
  btnVariant?: any,
  btnSize?: string | number,
  btnClass?: any,
  isClickOpen?: boolean,
  isChip?: boolean,
  chipSize?: string | number,
  chipVariant?: any,
}>(), {
  readonly: false,
  size: 14,
  disabled: false,
  block: true,
  variant: 'text',
  btnSize: 'x-small',
  btnClass: 'px-1',
  isClickOpen: true,
  isChip: false,
  chipSize: 'default',
  chipVariant: 'tonal',
})

const emit = defineEmits<{
  'update:modelValue': [value: ModSlot[]]
}>()

const {t} = useI18n()
const allowedGrades = computed(() => getWeaponAllowedGrades(props.data?.rarity));

const MOD_CATEGORIES = computed<{ value: ModCategory; label: string }[]>(() => {
  const allCategories: { value: ModCategory; label: string }[] = [
    {value: 'all', label: t('assembly.weaponModification.categories.all')},
    {value: 'basic', label: t('assembly.weaponModification.categories.basic')},
    {value: 'advanced', label: t('assembly.weaponModification.categories.advanced')},
    {value: 'special', label: t('assembly.weaponModification.categories.special')},
    {value: 'mythic', label: t('assembly.weaponModification.categories.mythic')}
  ];
  return allCategories.filter(cat => cat.value === 'all' || allowedGrades.value.has(cat.value as ModRarity));
});

const show = ref(false)
const modIconImages = ref<Record<string, string>>({})
const availableModulesData = ref<Record<ModRarity, ModItem[]>>({
  basic: [],
  advanced: [],
  special: [],
  mythic: []
})
const selectedCategory = ref<ModCategory>('all')
const filteredMods = ref<Record<ModRarity, ModItem[]>>({
  basic: [],
  advanced: [],
  special: [],
  mythic: []
})

const isModelValueEmpty = computed(() => {
  return !props.modelValue || props.modelValue.length === 0;
})

const slotStats = computed(() => ({
  basic: props.modelValue?.filter((i: ModSlot) => i.type === 'basic').length || 0,
  advanced: props.modelValue?.filter((i: ModSlot) => i.type === 'advanced').length || 0,
  special: props.modelValue?.filter((i: ModSlot) => i.type === 'special').length || 0,
  mythic: props.modelValue?.filter((i: ModSlot) => i.type === 'mythic').length || 0
}))

// 无视模组条件
let isIgnoreConditions = ref(false)
let searchQuery = ref('');

const totalAvailableMods = computed(() => {
  return Object.values(filteredMods.value).reduce((total, mods) => total + (mods?.length || 0), 0)
})

const displaySlots = computed(() => {
  if (props.modelValue && props.modelValue.length > 0) {
    return props.modelValue;
  }
  return getExpectedSlotTypes().map((type: ModRarity) => ({
    type,
    rarity: 'none' as const,
    value: null
  }));
});

watch(() => props.data, (newData: Item, oldData: Item) => {
  if (newData) {
    if (oldData && (newData.id !== oldData.id || newData.rarity !== oldData.rarity)) {
      syncSlots(newData.id !== oldData.id);
    } else {
      syncSlots(false);
    }
  }
  updateAvailableMods();
}, {deep: true, immediate: true})

watch(() => props.modelValue, (newVal) => {
  if (newVal) {
    newVal.forEach(slot => {
      if (!slot.rarity) {
        slot.rarity = slot.value ? 'normal' : 'none';
      } else if (!slot.value) {
        slot.rarity = 'none';
      }
    });
  }
  if (newVal && props.data) {
    const slotTypes = getExpectedSlotTypes();
    if (newVal.length !== slotTypes.length) {
      syncSlots(false);
    }
  }
  updateAvailableMods();
}, {deep: true, immediate: true})

watch([searchQuery, selectedCategory], () => updateFilteredMods())

watch(() => isIgnoreConditions.value, () => {
  updateAvailableMods()
})

onMounted(() => {
  initializeResources()
  nextTick(() => syncSlots(false))
})

/**
 * 获取槽位颜色
 * @param slot 槽位
 * @param inactive 是否为禁用状态
 * @returns 槽位颜色
 */
const getModSlotColor = (slot: any, inactive = false) => {
  const style = MOD_STYLE_CONFIG[slot?.type as ModRarity];
  if (!style) return undefined;
  return style.replace(/[\d.]+\)$/, `${inactive ? 0.45 : 1})`);
};

/**
 * 获取武器当前稀有度的槽位类型
 * @returns 武器当前稀有度的槽位类型
 */
const getExpectedSlotTypes = (): ModRarity[] => {
  const rarity = (props.data?.rarity || 'common') as Rarity;
  return WEAPON_MOD_CONFIG[rarity]?.slotType || WEAPON_MOD_CONFIG.common.slotType;
};

/**
 * 同步槽位数据
 * @param forceReset 是否强制重置槽位数据
 */
const syncSlots = (forceReset = false) => {
  if (props.readonly) return;
  const slotTypes = getExpectedSlotTypes();
  const currentSlots = props.modelValue || [];

  if (forceReset || !currentSlots || currentSlots.length === 0) {
    emit('update:modelValue',
        slotTypes.map((type: ModRarity) => ({
          type,
          value: null
        })));
    return;
  }

  // 检查现有卡槽数量与类型是否与当前武器稀有度完全匹配
  const isMatch = currentSlots.length === slotTypes.length &&
      currentSlots.every((slot, idx) => slot?.type === slotTypes[idx]);

  if (!isMatch) {
    // 保留已有的已装配模组数据如果槽位类型匹配，不足的补充新槽位，多余的截断
    const newSlots: ModSlot[] = slotTypes.map((type, idx) => {
      if (idx < currentSlots.length && currentSlots[idx]?.type === type) {
        return currentSlots[idx];
      }
      return {
        type,
        rarity: 'none',
        value: null
      };
    });
    emit('update:modelValue', newSlots);
  }
};

/**
 * 加载模组图标
 */
const loadModImages = () => {
  modIconImages.value = {
    basic: getModTypeIconUrl('basic'),
    advanced: getModTypeIconUrl('advanced'),
    special: getModTypeIconUrl('special'),
    mythic: getModTypeIconUrl('mythic')
  };
};

/**
 * 检查模组是否匹配搜索查询
 * @param mod 模组
 * @param query 搜索查询
 * @returns 是否匹配
 */
const matchesSearchQuery = (mod: ModItem, query: string): boolean => {
  if (!query.trim()) return true;

  const searchTerm = query.toLowerCase()

  // 搜索模组名称和ID
  if (
      t(`snb.modifications.${mod.id}.name`)?.toLowerCase().includes(searchTerm) ||
      mod.id?.toLowerCase().includes(searchTerm)
  ) {
    return true;
  }

  // 搜索效果关键词
  if (mod.effects?.some((effect: string) =>
      effect.toLowerCase().includes(searchTerm)
  )) {
    return true;
  }

  // 搜索伤害类型
  if (mod.damageType?.toLowerCase().includes(searchTerm)) {
    return true;
  }

  return false;
};

/**
 * 按武器稀有度分类模组
 * @param modificationsRaw 原始模组数据
 * @returns 按武器稀有度分类的模组数据
 */
const categorizeModificationsByGrade = (modificationsRaw: any): Record<ModRarity, ModItem[]> => {
  if (!props.data?.type) {
    return {
      basic: [],
      advanced: [],
      special: [],
      mythic: [],
    };
  }

  return filterAvailableModifications(props.data, modificationsRaw, {
    installedMods: props.modelValue,
    ignoreConditions: isIgnoreConditions.value,
    filterByAllowedGrades: true,
  });
};

/**
 * 更新筛选后的模组数据
 */
const updateFilteredMods = () => {
  const result: Record<ModRarity, ModItem[]> = {
    basic: [],
    advanced: [],
    special: [],
    mythic: []
  };
  const supportedTypes = new Set(allowedGrades.value);

  Object.entries(availableModulesData.value).forEach(([grade, mods]) => {
    const ModRarity = grade as ModRarity;

    // 仅保留当前武器卡槽支持的类型，未支持的分类不展示
    if (!supportedTypes.has(ModRarity)) {
      return;
    }

    // 分类筛选
    if (selectedCategory.value !== 'all' && selectedCategory.value !== ModRarity) {
      return;
    }

    // 搜索筛选
    result[ModRarity] = (mods || []).filter(mod => matchesSearchQuery(mod, searchQuery.value));
  });

  // 移除武器卡槽不支持的类型
  (Object.keys(result) as ModRarity[]).forEach((type) => {
    if (!supportedTypes.has(type)) {
      delete result[type];
    }
  });

  filteredMods.value = result;
};

/**
 * 更新可用模组数据
 */
const updateAvailableMods = () => {
  availableModulesData.value = categorizeModificationsByGrade(Modifications)
  updateFilteredMods()
};

/**
 * 初始化资源
 */
const initializeResources = () => {
  loadModImages()
  updateAvailableMods()
};

/**
 * 确认修改
 */
const onConfirm = () => {
  if (!show.value) return;

  show.value = false;
  emit('update:modelValue', toRaw(props.modelValue))
};

/**
 * 开始拖动模组
 * @param event 拖动事件
 * @param modItem 斖动的模组
 */
const onDragStart = (event: DragEvent, modItem: ModItem) => {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/json', JSON.stringify(modItem))
  }
};

/**
 * 划分卡槽类型阶段分组
 * 连续相同类型的卡槽属于同一阶段
 */
const getSlotGroups = (slots: ModSlot[]) => {
  const groups: number[][] = [];
  if (!slots || slots.length === 0) return groups;

  let currentGroup: number[] = [0];
  for (let i = 1; i < slots.length; i++) {
    if (slots[i]?.type === slots[i - 1]?.type) {
      currentGroup.push(i);
    } else {
      groups.push(currentGroup);
      currentGroup = [i];
    }
  }
  groups.push(currentGroup);
  return groups;
};

/**
 * 判断卡槽是否锁定
 * 阶段0（第一组类型，如 basic）默认解锁；
 * 后续阶段卡槽必须在前面所有阶段的卡槽都已配置模组后才解锁；
 * 同一阶段内的多个卡槽同时解锁，无先后顺序要求。
 */
const isSlotLocked = (slotIndex: number): boolean => {
  const slots = props.modelValue;
  if (!slots || slotIndex < 0 || slotIndex >= slots.length) return false;

  const groups = getSlotGroups(slots);
  const groupIndex = groups.findIndex(group => group.includes(slotIndex));

  if (groupIndex <= 0) {
    return false;
  }

  // 检查前面所有阶段的分组中，是否所有卡槽都有值
  for (let g = 0; g < groupIndex; g++) {
    const prevGroup = groups[g];
    for (const idx of prevGroup) {
      if (!slots[idx] || !slots[idx].value) {
        return true; // 前置阶段存在未装配模组的空槽，当前卡槽锁定
      }
    }
  }

  return false;
};

/**
 * 清理因前置模组移除而处于锁定状态的后续卡槽
 */
const cleanLockedSlots = () => {
  if (!props.modelValue) return;
  for (let i = 0; i < props.modelValue.length; i++) {
    if (isSlotLocked(i)) {
      props.modelValue[i].value = null;
      props.modelValue[i].rarity = 'none';
    }
  }
};

/**
 * 处理模组拖拽到卡槽
 * @param event 拖拽事件
 * @param slotIndex 目标卡槽索引
 */
const onDrop = (event: DragEvent, slotIndex: number) => {
  event.preventDefault()
  if (isSlotLocked(slotIndex)) {
    return;
  }
  const data = event.dataTransfer?.getData('application/json')

  if (data && props.modelValue && props.modelValue[slotIndex]) {
    try {
      const modItem = JSON.parse(data) as ModItem;

      // 检查模组类型是否匹配卡槽类型
      if (modItem.grade === props.modelValue[slotIndex].type) {
        props.modelValue[slotIndex].value = modItem;
        if (!props.modelValue[slotIndex].rarity || props.modelValue[slotIndex].rarity === 'none') {
          props.modelValue[slotIndex].rarity = 'normal';
        }
      } else {
        console.warn('模组类型与卡槽不匹配')
      }
    } catch (error) {
      console.error('解析拖拽数据失败:', error)
    }
  }
};

/**
 * 处理模组拖拽到卡槽时的 over 事件
 * @param event 拖拽事件
 * @param slotIndex 目标卡槽索引
 */
const onDragOver = (event: DragEvent, slotIndex?: number) => {
  if (slotIndex !== undefined && isSlotLocked(slotIndex)) {
    return;
  }
  event.preventDefault()
};

/**
 * 移除卡槽中的模组
 * @param slotIndex 目标卡槽索引
 */
const removeModification = (slotIndex: number) => {
  if (props.modelValue && props.modelValue[slotIndex]) {
    props.modelValue[slotIndex].value = null;
    props.modelValue[slotIndex].rarity = 'none';
    cleanLockedSlots();
  }
};

/**
 * 处理模组列表点击事件
 * @param modItem 点击的模组
 */
const onModItemClick = (modItem: ModItem) => {
  if (!props.modelValue || props.readonly) return;
  // 查找第一个未锁定且类型匹配的空卡槽
  const targetIndex = props.modelValue.findIndex((slot, idx) =>
      slot.type === modItem.grade && !slot.value && !isSlotLocked(idx)
  );
  if (targetIndex !== -1) {
    props.modelValue[targetIndex].value = modItem;
    if (!props.modelValue[targetIndex].rarity || props.modelValue[targetIndex].rarity === 'none') {
      props.modelValue[targetIndex].rarity = 'normal';
    }
  }
};

/**
 * 清除搜索查询
 */
const clearSearch = () => {
  searchQuery.value = '';
};

// 模组分组折叠状态
const collapsedGroups = ref<Record<string, boolean>>({})

/**
 * 判断模组分组是否处于折叠状态
 * @param type 分组类型
 */
const isGroupCollapsed = (type: string): boolean => Boolean(collapsedGroups.value[type])

/**
 * 切换模组分组折叠状态
 * @param type 分组类型
 */
const toggleGroupCollapse = (type: string) => {
  collapsedGroups.value[type] = !collapsedGroups.value[type]
}

/**
 * 获取卡槽显示名称
 * @param type 卡槽类型
 * @returns 卡槽显示名称
 */
const getSlotDisplayName = (type: ModRarity): string => {
  return t(`assembly.modification.${type}`)
};

/**
 * 处理打开模组配置弹窗事件
 * @param e 事件对象
 */
const onOpenDialog = (e?: Event) => {
  if (e) {
    e.stopPropagation();
    e.preventDefault();
  }
  if (!props.isClickOpen || props.disabled) return;
  show.value = true;
};

defineExpose({
  weaponModConfig: WEAPON_MOD_CONFIG,
  modStyleConfig: MOD_STYLE_CONFIG,
  isSlotLocked,
  onOpenDialog,
})

defineOptions({
  name: 'WeaponModificationWidget',
  inheritAttrs: false
})
</script>

<template>
  <!-- 武器扩展模组插槽 S -->
  <v-chip
      v-if="isChip"
      :size="chipSize"
      :variant="chipVariant"
      :disabled="disabled"
      :class="btnClass"
      :link="isClickOpen && !disabled"
      v-bind="$attrs">
    <div class="d-inline-flex align-center ga-1">
      <div
          v-for="(i, index) in displaySlots"
          :key="index"
          class="d-inline-flex align-center">
        <RhombusWidget
            :size="size"
            :type="i?.rarity || (i?.value ? 'normal' : 'none')"
            :activate-color="getModSlotColor(i)"
            :inactive-color="getModSlotColor(i, true)"></RhombusWidget>
      </div>
    </div>
  </v-chip>

  <v-btn
      v-else
      :block="block"
      :variant="btnVariant || variant"
      :size="btnSize"
      :disabled="disabled"
      :class="btnClass"
      :ripple="isClickOpen"
      v-bind="$attrs"
      @click="onOpenDialog">
    <div
        v-for="(i, index) in displaySlots"
        :key="index"
        class="d-inline-flex align-center">
      <RhombusWidget
          :size="size"
          :type="i?.rarity || (i?.value ? 'normal' : 'none')"></RhombusWidget>
    </div>
  </v-btn>
  <!-- 武器扩展模组插槽 E -->

  <v-dialog v-if="isClickOpen && !readonly" v-model="show" scrollable :max-width="readonly ? 700 : 1200" :z-index="3000">
    <v-container>
      <v-card rounded="lg" border class="pa-2 modification-dialog">
        <v-card-title class="d-flex align-center py-5 bg-black rounded-lg">
          <ItemSlotBase size="80px" class="mr-4" :padding="0" v-if="data?.id">
            <ItemIconWidget :id="data.id" :margin="0" :padding="0" :is-open-detail="false" :is-show-open-detail="false"></ItemIconWidget>
          </ItemSlotBase>
          <div>
            <div class="text-h6 text-amber">
              {{ t('assembly.weaponModification.title') }}
            </div>
            <p class="u" v-if="data?.id">
              <ItemName :id="data.id"></ItemName>
            </p>
          </div>
          <v-spacer/>
          <v-btn icon @click="show = false">
            <v-icon icon="mdi-close"/>
          </v-btn>
        </v-card-title>

        <v-card-text style="height: calc(100vh - 300px)">
          <v-row class="py-4">
            <!-- 已安装模组 S -->
            <v-col cols="12" :md="readonly ? 12 : 5" :lg="readonly ? 12 : 5">
              <div class="font-weight-bold mb-3 d-flex align-center">
                <span>{{ t('assembly.weaponModification.installed') }}</span>
              </div>

              <v-card
                  v-for="(mod, modIndex) in displaySlots"
                  :key="modIndex"
                  variant="flat"
                  class="mb-3 mod-slot"
                  border
                  :color="isSlotLocked(modIndex) ? 'rgba(60,60,60,0.18)' : MOD_STYLE_CONFIG[mod.type]"
                  @drop="onDrop($event, modIndex)"
                  @dragover="onDragOver($event, modIndex)"
                  :class="{
                  'slot-highlight': !mod.value && !isSlotLocked(modIndex),
                  'slot-locked': isSlotLocked(modIndex)
                }">
                <v-row align="center" no-gutters>
                  <v-col cols="auto" class="px-3 py-2">
                    <v-img :src="modIconImages[mod.type]"/>

                    <div>
                      <v-select v-model="mod.rarity"
                                variant="plain"
                                tile
                                density="compact"
                                :disabled="!mod.value || readonly || isSlotLocked(modIndex)"
                                :menu-icon="null"
                                hide-spin-buttons
                                hide-details
                                persistent-clear
                                eager
                                width="20"
                                class="mx-auto"
                                :items="['normal', 'adept', 'adept-congenital']">
                        <template v-slot:loader></template>
                        <template v-slot:append-inner></template>
                        <template v-slot:selection>
                          <RhombusWidget
                              :size="20"
                              :type="isSlotLocked(modIndex) ? 'none' : (mod.value ? (mod.rarity ?? 'normal') : 'none')"></RhombusWidget>
                        </template>
                        <template v-slot:item="{props, item}">
                          <v-list-item v-bind="props" class="text-center">
                            <template v-slot:title>
                              <RhombusWidget
                                  :size="30"
                                  :type="(item as any).raw ?? item"></RhombusWidget>
                            </template>
                          </v-list-item>
                        </template>
                      </v-select>
                    </div>
                  </v-col>
                  <v-divider vertical opacity=".06"/>
                  <v-col class="pa-3">
                    <template v-if="isSlotLocked(modIndex)">
                      <div class="d-flex align-center text-caption text-grey opacity-60">
                        <v-icon icon="mdi-lock-outline" size="18" class="mr-2"/>
                        <span>{{ t('assembly.weaponModification.lockedTip') }} ({{ getSlotDisplayName(mod.type) }})</span>
                      </div>
                    </template>
                    <template v-else-if="mod.value">
                      <v-card variant="tonal" class="pa-2">
                        <v-row align="center" no-gutters>
                          <v-col cols="auto">
                            <ItemSlotBase size="40px" class="mr-2" :padding="0">
                              <ModIconWidget
                                  v-if="mod.value"
                                  class="bg-transparent"
                                  :is-open-detail="readonly"
                                  :id="mod.value.id"
                                  :padding="0"
                                  :margin="0"
                              />
                              <v-icon v-else-if="isSlotLocked(modIndex)" icon="mdi-lock" color="grey-lighten-1" size="24"/>
                            </ItemSlotBase>
                          </v-col>
                          <v-col>
                            <ModName
                                :id="mod.value.id"
                                :grade="mod.value.grade"
                            />
                            <ModDescription
                                class="opacity-50"
                                :id="mod.value.id"
                                :variants="mod.value.variants"
                                :grade="mod.value.grade"
                                :type="data.type"
                            />
                          </v-col>
                        </v-row>
                      </v-card>
                    </template>
                    <template v-else>
                      <div class="text-caption text-grey" v-if="!readonly">
                        {{ t('assembly.weaponModification.dragTip', {type: getSlotDisplayName(mod.type)}) }}
                      </div>
                      <EmptyView v-else/>
                    </template>
                  </v-col>
                  <v-col cols="auto" v-if="!readonly && mod.value && !isSlotLocked(modIndex)">
                    <v-btn
                        icon
                        variant="text"
                        size="small"
                        @click.stop="removeModification(modIndex)"
                        class="mr-2">
                      <v-icon>mdi-delete</v-icon>
                    </v-btn>
                  </v-col>
                </v-row>

                <v-img :src="modIconImages[mod.type]" class="opacity-15 mod-slot-right-icon"/>
              </v-card>
            </v-col>
            <!-- 已安装模组 E -->

            <!-- 可选择模组 S -->
            <v-col cols="12" md="7" lg="7" v-if="!readonly">
              <div class="d-flex align-center mb-2">
                <p class="font-weight-bold ma-0">{{ t('assembly.weaponModification.available') }}</p>
                <v-chip size="small" variant="tonal" class="ml-2">
                  {{ t('assembly.weaponModification.availableCount', {count: totalAvailableMods}) }}
                </v-chip>
              </div>

              <!-- 搜索和筛选 -->
              <v-card variant="flat" class="mb-4 bg-transparent">
                <v-row no-gutters align="center">
                  <v-col cols="12" sm="6" class="pr-sm-2">
                    <v-text-field
                        v-model="searchQuery"
                        density="compact"
                        variant="outlined"
                        :placeholder="t('assembly.weaponModification.searchPlaceholder')"
                        prepend-inner-icon="mdi-magnify"
                        hide-details
                        clearable
                        @click:clear="clearSearch"
                    />
                  </v-col>
                  <v-col cols="12" sm="6" class="pl-sm-2 mt-2 mt-sm-0">
                    <v-select
                        v-model="selectedCategory"
                        :items="MOD_CATEGORIES"
                        item-value="value"
                        item-title="label"
                        density="compact"
                        variant="outlined"
                        hide-details
                    />
                  </v-col>
                </v-row>
              </v-card>

              <VerticalScrollList :is-indicator="true" :is-mask="true" class="mod-list">
                <template #default>
                  <div v-for="(mods, type) in filteredMods"
                       :key="type"
                       :style="{backgroundColor: MOD_STYLE_CONFIG[type], backdropFilter: 'blur(20px)'}"
                       class="rounded-lg border mb-2">
                    <AffixContainerView :offset-top="0">
                      <template #default="{isAffix}">
                        <v-row class="mod-group-header d-flex align-center justify-start w-100 px-3 py-3"
                               :class="{'pt-5': isAffix}"
                               role="button"
                               tabindex="0"
                               :aria-expanded="!isGroupCollapsed(type)"
                               @click="toggleGroupCollapse(type)"
                               @keydown.enter.prevent="toggleGroupCollapse(type)"
                               @keydown.space.prevent="toggleGroupCollapse(type)">
                          <v-col cols="auto">
                            <v-img
                                :src="modIconImages[type]"
                                width="40"
                                height="40"
                            />
                          </v-col>
                          <v-col>
                            <v-divider></v-divider>
                          </v-col>
                          <v-col cols="auto" class="d-flex align-center">
                            {{ t(`assembly.modification.${type}`) }}
                            <v-chip size="x-small" variant="tonal" class="ml-1">
                              {{ mods?.length || 0 }}
                            </v-chip>
                            <v-icon
                                icon="mdi-triangle-small-down"
                                size="22"
                                class="mod-group-arrow ml-2"
                                :class="{'mod-group-arrow--collapsed': isGroupCollapsed(type)}"/>
                          </v-col>
                        </v-row>
                      </template>
                    </AffixContainerView>

                    <v-expand-transition>
                      <div v-if="!isGroupCollapsed(type)" class="px-2 py-2">
                        <v-card
                            v-for="(modItem, modItemIndex) in mods"
                            :key="modItemIndex"
                            variant="tonal"
                            class="pa-2 mb-2 mod-item"
                            draggable="true"
                            @click="onModItemClick(modItem)"
                            @dragstart="onDragStart($event, modItem)">
                          <v-row no-gutters>
                            <v-col cols="auto">
                              <ItemSlotBase size="40px" class="mr-2" :padding="0">
                                <ModIconWidget
                                    :id="modItem.id"
                                    :padding="0"
                                    :margin="0"
                                />
                              </ItemSlotBase>
                            </v-col>
                            <v-col>
                              <ModName
                                  :id="modItem.id"
                                  :grade="modItem.grade"
                              />
                              <ModDescription
                                  class="opacity-50"
                                  :id="modItem.id"
                                  :variants="modItem.variants"
                                  :grade="modItem.grade"
                                  :type="data.type"
                              />
                            </v-col>
                          </v-row>
                        </v-card>

                        <v-alert
                            v-if="!mods || mods.length === 0"
                            variant="tonal"
                            color="grey"
                            class="text-center">
                          {{ t('assembly.weaponModification.noMatching') }}
                        </v-alert>
                      </div>
                    </v-expand-transition>
                  </div>
                </template>

                <!--              <v-expansion-panels variant="accordion" tile static class="bg-transparent">-->
                <!--                <v-expansion-panel-->
                <!--                    v-for="(mods, type) in filteredMods"-->
                <!--                    :key="type"-->
                <!--                    :bg-color="MOD_STYLE_CONFIG[type as ModRarity]">-->
                <!--                  <template v-slot:title>-->
                <!--                    <v-row class="d-flex align-center justify-start w-100">-->
                <!--                      <v-col cols="auto">-->
                <!--                        <v-img-->
                <!--                            :src="modIconImages[type]"-->
                <!--                            width="40"-->
                <!--                            height="40"-->
                <!--                            class="mr-4"-->
                <!--                        />-->
                <!--                      </v-col>-->
                <!--                      <v-col class="flex-grow-1">-->
                <!--                        {{ t(`assembly.modification.${type}`) }}-->
                <!--                        <v-chip size="x-small" variant="tonal" class="ml-1">-->
                <!--                          {{ mods?.length || 0 }}-->
                <!--                        </v-chip>-->
                <!--                      </v-col>-->
                <!--                    </v-row>-->
                <!--                  </template>-->
                <!--                  <template v-slot:text>-->
                <!--                    <div>-->
                <!--                      <v-card-->
                <!--                          v-for="(modItem, modItemIndex) in mods"-->
                <!--                          :key="modItemIndex"-->
                <!--                          variant="tonal"-->
                <!--                          class="pa-2 mb-2 mod-item"-->
                <!--                          draggable="true"-->
                <!--                          @click="onModItemClick(modItem)"-->
                <!--                          @dragstart="onDragStart($event, modItem)">-->
                <!--                        <v-row no-gutters>-->
                <!--                          <v-col cols="auto">-->
                <!--                            <ItemSlotBase size="40px" class="mr-2" :padding="0">-->
                <!--                              <ModIconWidget-->
                <!--                                  :id="modItem.id"-->
                <!--                                  :padding="0"-->
                <!--                                  :margin="0"-->
                <!--                              />-->
                <!--                            </ItemSlotBase>-->
                <!--                          </v-col>-->
                <!--                          <v-col>-->
                <!--                            <ModName-->
                <!--                                :id="modItem.id"-->
                <!--                                :grade="modItem.grade"-->
                <!--                            />-->
                <!--                            <ModDescription-->
                <!--                                class="opacity-50"-->
                <!--                                :id="modItem.id"-->
                <!--                                :variants="modItem.variants"-->
                <!--                                :grade="modItem.grade"-->
                <!--                                :type="data.type"-->
                <!--                            />-->
                <!--                          </v-col>-->
                <!--                        </v-row>-->
                <!--                      </v-card>-->

                <!--                      <v-alert-->
                <!--                          v-if="!mods || mods.length === 0"-->
                <!--                          variant="tonal"-->
                <!--                          color="grey"-->
                <!--                          class="text-center">-->
                <!--                        {{ t('assembly.weaponModification.noMatching') }}-->
                <!--                      </v-alert>-->
                <!--                    </div>-->
                <!--                  </template>-->
                <!--                </v-expansion-panel>-->
                <!--              </v-expansion-panels>-->
              </VerticalScrollList>
            </v-col>
            <!-- 可选择模组 E -->
          </v-row>
        </v-card-text>

        <v-card-actions v-if="!readonly">
          <div class="d-flex ml-2 align-center">
            <v-checkbox v-model="isIgnoreConditions" density="compact" hide-details hide-spin-buttons></v-checkbox>
            {{ t('assembly.workshop.ignoreConditions') }}
            <v-btn icon class="ml-1" v-tooltip="t('assembly.weaponModification.ignoreConditionsTip')">
              <v-icon size="15">mdi-help</v-icon>
            </v-btn>
          </div>
          <v-spacer/>
          <v-btn @click="show = false">{{ t('basic.button.cancel') }}</v-btn>
          <v-btn class="bg-amber text-black px-4" @click="onConfirm">
            <BtnWidget
                :disabled="!show"
                size="25"
                hotkey-action="quickConfirm"
                keyboard-shortcut="f"
                class="ml-1"
                line-color="rgba(83,83,83,0.68)"
                color="#000"
                @action-complete="onConfirm">
              {{ t('basic.button.submit') }}
            </BtnWidget>
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-container>
  </v-dialog>
</template>

<style scoped lang="less">
.modification-dialog {
  max-height: 95vh;
}

.slot-highlight {
  transition: all 0.3s;
}

.slot-locked {
  opacity: 0.6;
  border-style: dashed !important;
}

.mod-item {
  cursor: grab;
  transition: all 0.2s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.05);
  }

  &:active {
    cursor: grabbing;
    transform: translateY(0);
  }
}

.mod-slot {
  transition: all 0.3s ease;
}

.mod-slot-right-icon {
  position: absolute;
  bottom: -20px;
  right: 5px;
  width: 100px;
  height: 150px;
  z-index: -2
}

.mod-list {
  height: calc(100vh - 400px);
  overflow-y: auto;
}

.mod-group-header {
  cursor: pointer;
  user-select: none;
  border-radius: 8px;
  transition: background-color 0.2s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.04);
  }
}

.mod-group-arrow {
  transition: transform 0.22s ease;
  transform: rotate(0deg);
}

.mod-group-arrow--collapsed {
  transform: rotate(-90deg);
}
</style>
