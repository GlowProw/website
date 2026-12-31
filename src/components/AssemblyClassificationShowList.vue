<script lang="ts" setup>
import {Commodities, Cosmetics, Enemies, Items, MapLocations, Masterys, Materials, Modifications, Npcs, Quests, Sets, Ships, TreasureMaps, Ultimates} from "glow-prow-data";
import {computed, onMounted, provide, ref, useSlots, watch} from "vue";
import {useI18n} from "vue-i18n";

import {useCollectionStore} from "~/stores/collectionStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {AssemblyClassificationShowListProps, AvailableDataStructure, GroupedData} from "@/assets/types";

import AffixContainerView from "@/components/AffixContainerView.vue";
import CollectionToggle from "@/components/CollectionToggle.vue";
import EmptyView from "@/components/EmptyView.vue";
import CommoditieIconWidget from "@/components/snbWidget/commoditieIconWidget.vue";
import CommoditieName from "@/components/snbWidget/commoditieName.vue";
import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";
import EnemiesIconWidget from "@/components/snbWidget/enemiesIconWidget.vue";
import EnemiesName from "@/components/snbWidget/enemiesName.vue";
import ItemDamageTypeWidget from "@/components/snbWidget/itemDamageTypeWidget.vue";
import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MapLocationIconWidget from "@/components/snbWidget/mapLocationIconWidget.vue";
import MapLocationName from "@/components/snbWidget/mapLocationName.vue";
import MasteryIconWidget from "@/components/snbWidget/masteryIconWidget.vue";
import MasteryName from "@/components/snbWidget/masteryName.vue";
import MaterialIconWidget from "@/components/snbWidget/materialIconWidget.vue";
import MaterialName from "@/components/snbWidget/materialName.vue";
import ModIconWidget from "@/components/snbWidget/modIconWidget.vue";
import ModName from "@/components/snbWidget/modName.vue";
import NpcIconWidget from "@/components/snbWidget/npcIconWidget.vue";
import NpcName from "@/components/snbWidget/npcName.vue";
import QuestIconWidget from "@/components/snbWidget/questIconWidget.vue";
import QuestName from "@/components/snbWidget/questName.vue";
import SetIconWidget from "@/components/snbWidget/setIconWidget.vue";
import SetName from "@/components/snbWidget/setName.vue";
import ShipIconWidget from "@/components/snbWidget/shipIconWidget.vue";
import ShipName from "@/components/snbWidget/shipName.vue";
import TreasureMapIconWidget from "@/components/snbWidget/treasureMapIconWidget.vue";
import TreasureMapName from "@/components/snbWidget/treasureMapName.vue";
import UltimateIconWidget from "@/components/snbWidget/ultimateIconWidget.vue";
import UltimateName from "@/components/snbWidget/ultimateName.vue";

const castToAny = (v: any) => v;

const props = withDefaults(
    defineProps<AssemblyClassificationShowListProps>(),
    {
      v: 1,
      tags: () => [],
      sortBy: "rarity",
      loadDataType: "item",
      filterType: "",
      filterFun: (i: any) => true,
      modelValue: "",
      autoExpandFirst: true,
      multiple: false,
      multipleMax: 5,
    })


const {asString, sanitizeString} = useI18nUtils()
const {season: readSeason, mastery: readMastery, npc: readNpc, enemy: readEnemy, quest: readQuest} = useI18nReadName()
const {t} = useI18n()
const collectionStore = useCollectionStore()
const resultData = ref<GroupedData[]>([])
const slots = useSlots()
const emit = defineEmits(['update:modelValue', 'clickSelectItem', 'selectionLimit'])

// 多选上限，未开启多选时固定只能选 1 个
const maxSelectable = computed(() => props.multiple ? Math.max(1, Number(props.multipleMax) || 5) : 1)

// 本地选中集合，连续点击时不必等待父组件回传 props，避免第二次点击基于旧数据被覆盖
const localSelected = ref<any[]>([])

watch(() => props.modelValue, (val) => {
  if (!props.multiple) return
  localSelected.value = Array.isArray(val) ? [...val] : (val ? [val] : [])
}, {immediate: true})

// 选择器属于批量列表，关闭条目内的悬浮卡片，避免一次性挂载大量 tooltip 与详情组件
provide('itemCardTooltipActive', true)

// 搜索相关状态
const searchQuery = ref('')
const sortBy = ref('')
const filterType: any = ref('')

// 加载状态
const isLoading = ref(false)

// 加载源数据
const rawData = computed<any>(() => {
  switch (props.loadDataType) {
    case "ship":
      return Ships;
    case "item":
      return Items;
    case "material":
      return Materials;
    case "cosmetic":
      return Cosmetics;
    case "ultimate":
      return Ultimates;
    case "mastery": {
      // 将各赛季精通树节点按赛季展开并去重，使用 season 作为分组 type 供按赛季筛选
      const result: Record<string, any> = {};
      const seasonKeys = Object.keys(Masterys || {}).reverse();
      for (const seasonKey of seasonKeys) {
        const tree = (Masterys as Record<string, any>)[seasonKey];
        if (!tree?.nodes) continue;
        const seenIds = new Set<string>();
        for (const node of Object.values(tree.nodes) as any[]) {
          const nodeId = node?.id || node?.skill;
          if (!nodeId || seenIds.has(nodeId)) continue;
          seenIds.add(nodeId);
          result[`${seasonKey}:${nodeId}`] = {
            ...node,
            id: nodeId,
            season: seasonKey,
            type: seasonKey,
          };
        }
      }
      return result;
    }
    case "modification":
      return Modifications;
    case "set":
      return Sets;
    case "commoditie":
      return Commodities;
    case "treasureMap":
      return TreasureMaps;
    case "mapLocation":
      return MapLocations;
    case "npc":
      return Npcs;
    case "enemy":
      return Enemies;
    case "quest":
      return Quests;
    default:
      return {};
  }
})

// 缓存名称映射
const nameCache = new Map()

/**
 * 处理物品名称（带缓存）
 */
const onIDataName = (id: string) => {
  if (nameCache.has(id)) {
    return nameCache.get(id)
  }

  const rawId = id;
  const sanitizeId = sanitizeString(id).cleaned;

  if (props.loadDataType === 'mastery') {
    const masteryName = readMastery(rawId).name() || rawId;
    nameCache.set(id, masteryName);
    return masteryName;
  }
  if (props.loadDataType === 'npc') {
    const npcName = readNpc(rawId).name() || rawId;
    nameCache.set(id, npcName);
    return npcName;
  }
  if (props.loadDataType === 'enemy') {
    const enemyName = readEnemy(rawId).name() || rawId;
    nameCache.set(id, enemyName);
    return enemyName;
  }
  if (props.loadDataType === 'quest') {
    const questName = readQuest(rawId).name() || rawId;
    nameCache.set(id, questName);
    return questName;
  }

  const name = asString([
    `snb.ships.${rawId}.name`,
    `snb.ships.${sanitizeId}.name`,
    `snb.items.${rawId}.name`,
    `snb.items.${sanitizeId}.name`,
    `snb.materials.${rawId}.name`,
    `snb.materials.${sanitizeId}.name`,
    `snb.cosmetics.${rawId}.name`,
    `snb.cosmetics.${sanitizeId}.name`,
    `snb.ultimates.${rawId}.name`,
    `snb.ultimates.${sanitizeId}.name`,
    `snb.modifications.${rawId}.name`,
    `snb.modifications.${sanitizeId}.name`,
    `snb.sets.${rawId}.name`,
    `snb.sets.${sanitizeId}.name`,
    `snb.commodities.${rawId}.name`,
    `snb.commodities.${sanitizeId}.name`,
    `snb.treasureMaps.${rawId}.name`,
    `snb.mapLocations.${rawId}.name`
  ])

  nameCache.set(id, name)
  return name;
};

// 计算属性
// 处理筛选、排序和搜索
const processedData = computed(() => {
  let filtered = props.tags.length > 0
      ? Object.values(rawData.value)
          .filter((i: any) => props.tags.includes(i?.type))
      : Object.values(rawData.value)

  // 类型筛选
  if (filterType.value) {
    filtered = filtered.filter((i: any) => i.type === filterType.value)
  }

  // 自定筛选
  if (props?.filterFun) {
    filtered = filtered.filter(props.filterFun)
  }

  // 转换格式并添加name字段
  // 地图坐标的集合 key 与实体 id 并不相同（如 shark-0.55... 的 id 是 shark），
  // 不能再用 id 反查原始数据，否则会丢失 id/type 导致选择与多选失效
  const mapped = filtered.map((i: any) => ({
    ...i,
    id: i.id || i.category,
    name: onIDataName(i.id || i.category),
    rarity: i.rarity || 0,
  }))

  // 地图资源点存在大量相同 id 的坐标（1638 条仅对应 31 个图标），
  // 选择器只按 id 选取，这里按 id 去重，避免重复渲染与选中互相干扰
  const unique = props.loadDataType === 'mapLocation'
      ? Array.from(new Map(mapped.map((d: any) => [d.id, d])).values())
      : mapped

  // 搜索过滤
  const searched = searchQuery.value
      ? unique.filter(d =>
          d.id?.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
          d.name?.toLowerCase().includes(searchQuery.value.toLowerCase())
      )
      : unique;

  // 排序
  return sortItems(searched, sortBy.value)
})

const starData = ref<AvailableDataStructure[]>([])
const isStar = computed(() => props.loadDataType === 'item')

const processedStarData = computed(() => {
  return starData.value.filter(i => props.tags.includes((i as any).type))
})

let updateTimeout: number;

watch([searchQuery, filterType, sortBy], () => {
  clearTimeout(updateTimeout)
  updateTimeout = window.setTimeout(updateData, 300)
})

watch([() => props.tags, () => props.filterFun], () => {
  clearTimeout(updateTimeout)
  updateTimeout = window.setTimeout(updateData, 50)
}, {deep: true})

onMounted(() => {
  sortBy.value = props.sortBy;
  filterType.value = props.filterType;
  collectionStore.onLoadAccount()
  loadStarData()
  updateData()
})

// 收藏状态变化时刷新「我的最爱」列表
watch([() => collectionStore.localMap, () => collectionStore.accountMap], () => {
  loadStarData()
}, {deep: true})

/**
 * 加载收藏数据，本地标记优先，其次为账户已取得记录
 */
const loadStarData = () => {
  const merged = new Map<string, number>()
  const account = (collectionStore.accountMap['item'] || {}) as Record<string, number>
  const local = (collectionStore.localMap['item'] || {}) as Record<string, number>

  for (const [id, time] of Object.entries(account)) merged.set(id, Number(time))
  for (const [id, time] of Object.entries(local)) merged.set(id, Number(time))

  starData.value = Array.from(merged.keys())
      .filter(id => rawData.value[id])
      .map(id => ({
        ...rawData.value[id],
        name: onIDataName(id)
      }))
};

/**
 * 更新数据（防抖处理）
 */
const updateData = () => {
  isLoading.value = true;

  // 使用 requestAnimationFrame 避免阻塞主线程
  requestAnimationFrame(() => {
    const grouped = groupByType(processedData.value)

    // 自动展开第一个分类
    if (props.autoExpandFirst && grouped.length > 0) {
      grouped[0].model = true;
    }

    resultData.value = grouped;
    isLoading.value = false;

    // 滚动到底部
    (setTimeout(() => {
      const element = document.querySelector('.overflow-y-auto')
      if (element) {
        element.scrollTop = 0
      }
    }, 100) as any)
  })
};

/**
 * 排序函数
 *
 * @param {any[]} data data
 * @param {string} sortBy 排序字段
 * @returns {any[]} 返回结果
 */
const sortItems = (data: any[], sortBy: string): any[] => {
  const sorted = [...data];

  switch (sortBy) {
    case "rarity":
      return sorted.sort((a, b) => (b.rarity || 0) - (a.rarity || 0))
    case "tier":
      return sorted.sort((a, b) => (b.tier || 0) - (a.tier || 0))
    case "id":
    default:
      return sorted.sort((a, b) => a.id.localeCompare(b.id))
  }
};

/**
 * 分组函数
 *
 * @param {AvailableDataStructure[]} data data
 * @returns {GroupedData[]} 返回结果
 */
const groupByType = (data: AvailableDataStructure[]): GroupedData[] => {
  const typeMap = new Map<string, AvailableDataStructure[]>()

  data.forEach((d: any) => {
    if (!typeMap.has(d.type)) {
      typeMap.set(d.type, [])
    }
    typeMap.get(d.type)?.push(d)
  })

  return Array.from(typeMap.entries()).map(([type, child]) => ({
    type,
    model: false,
    child,
  }))
};

/**
 * 获取赛季显示名称（复用 AssemblyTagsWidget 的 readSeason(id).name() 规则）
 */
const getSeasonLabel = (seasonId: any): string => {
  const idStr = typeof seasonId === 'object' && seasonId !== null
      ? String(seasonId.id || seasonId.season || '')
      : String(seasonId || '');
  if (!idStr) return t('codex.types.none');
  const raw = readSeason(idStr).name();
  const translated = typeof raw === 'string' ? raw : '';
  return translated && translated !== idStr ? translated : idStr;
};

/**
 * 筛选下拉框选项（精通模式按赛季筛选，其他模式按 tags 类型筛选）
 */
const filterSelectItems = computed(() => {
  if (props.loadDataType === 'mastery') {
    const seasonKeys = Object.keys(Masterys || {}).reverse();
    return [
      { value: '', text: t('assembly.workshop.filter.all') },
      ...seasonKeys.map(seasonKey => ({
        value: seasonKey,
        text: getSeasonLabel(seasonKey),
      }))
    ];
  }
  return [
    { value: '', text: t('assembly.workshop.filter.all') },
    ...props.tags.map(tag => ({
      value: tag,
      text: t(`codex.types.${tag}`)
    }))
  ];
});

/**
 * 首字母大写
 */
const capitalizeFLetter = (str: string) => {
  return str ? str[0].toUpperCase() + str.slice(1) : '';
};

/**
 * 当前条目是否已选中
 * 多选时 modelValue 为数组，单选时仍为单个对象
 * @param id 条目 ID
 */
const isSelected = (id: string) => {
  if (!id) return false
  if (props.multiple) {
    return localSelected.value.some((i: any) => (i?.id || i) === id)
  }
  return Boolean(
    props.modelValue && (props.modelValue.id === id || props.modelValue === id)
  )
}

/**
 * 单击事件
 * 多选模式下切换选中状态，单选模式下直接选中并替换
 */
const onClickEvent = (data: AvailableDataStructure) => {
  if (props.multiple) {
    const selected = [...localSelected.value]
    const index = selected.findIndex((i: any) => i?.id === data.id)

    if (index >= 0) {
      selected.splice(index, 1)
    } else {
      // 达到上限后不再追加，由上层给出提示
      if (selected.length >= maxSelectable.value) {
        emit('selectionLimit', maxSelectable.value)
        return
      }
      selected.push(data)
    }

    localSelected.value = selected
    emit('update:modelValue', selected)
    emit('clickSelectItem', data)
    return
  }

  emit('update:modelValue', data)
  emit('clickSelectItem', data)
};

/**
 * 收藏状态变化时同步「我的最爱」列表
 * @param data 目标数据
 * @param collected 是否已取得
 */
const onCollectChange = (data: AvailableDataStructure, collected: boolean) => {
  const index = starData.value.findIndex(i => i.id === data.id)

  if (!collected) {
    if (index >= 0) starData.value.splice(index, 1)
    return
  }

  if (index >= 0) return
  starData.value.push({
    ...rawData.value[data.id],
    name: onIDataName(data.id)
  })
};

/**
 * 切换分类展开状态
 */
const toggleCategory = (category: GroupedData) => {
  category.model = !category.model;
};

defineExpose({
  updateData,
})

defineOptions({
  name: 'AssemblyClassificationShowList'
})
</script>

<template>
  <div class="w-100">
    <!-- 选择头 S -->
    <AffixContainerView :offsetTop="0">
      <v-row class="my-5 px-4">
        <v-col cols="5">
          <v-text-field
              v-model="searchQuery"
              :loading="isLoading"
              clearable
              hide-details
              variant="underlined"
              @keydown.enter="updateData">
            <template v-slot:append-inner>
              <v-icon @click="updateData">mdi-magnify</v-icon>
            </template>
          </v-text-field>
        </v-col>
        <v-col cols="3">
          <v-select
              v-model="filterType"
              :items="filterSelectItems"
              :label="props.loadDataType === 'mastery' ? t('assembly.tags.titles.seasons') : t('assembly.workshop.filter.byType')"
              clearable
              hide-details
              item-title="text"
              item-value="value"
              variant="underlined"
              @update:modelValue="updateData"
          ></v-select>
        </v-col>
        <v-col cols="3">
          <v-select
              v-model="sortBy"
              :items="[
            { value: 'id', text: t('assembly.workshop.filter.byId') },
            { value: 'rarity', text: t('assembly.workshop.filter.byRarity') },
            { value: 'tier', text: t('assembly.workshop.filter.byTier') }
          ]"
              :label="t('assembly.workshop.filter.byTitle', { key: t(`assembly.workshop.filter.by${capitalizeFLetter(sortBy)}`) })"
              hide-details
              item-title="text"
              item-value="value"
              variant="underlined"
              @update:modelValue="updateData"
          ></v-select>
        </v-col>
        <v-col cols="auto" class="pa-0" v-if="slots.close">
          <slot name="close"></slot>
        </v-col>
      </v-row>
    </AffixContainerView>
    <!-- 选择头 E -->

    <v-divider class="mb-n1" color="#000" thickness="1"></v-divider>

    <div class="w-100 overflow-y-auto overflow-x-hidden" style="max-height: 70vh">
      <!-- 我的最爱 S -->
      <div v-if="isStar && processedStarData.length > 0" class="w-100 pb-3">
        <div class="text-center text-amber font-weight-bold bg-surface pl-4 lr-4 py-4 mb-4">
          {{ t('assembly.workshop.myFavorites') }} ({{ processedStarData.length }})
        </div>

        <v-row class="pl-8 pr-8">
          <v-col v-for="(j, jIndex) in processedStarData" :key="`star-${j.id}`" cols="auto">
            <div class="item text-center position-relative"
                 :class="{ 'is-selected': isSelected(j.id) }"
                 @click="onClickEvent(castToAny(j))">
              <v-icon
                  v-if="isSelected(j.id)"
                  icon="mdi-check-circle"
                  color="amber"
                  size="20"
                  class="selected-badge"/>
              <ItemSlotBase size="99px" :padding="0" :margin="0">
                <template v-if="castToAny(j).type == 'ship'">
                  <ShipIconWidget :id="j.id" :padding="0" :margin="0"
                                  :is-open-new-window="false"
                                  :is-open-detail="false"
                                  :is-show-tooltip="false"/>
                </template>
                <template v-else>
                  <ItemIconWidget :id="j.id" :padding="0" :margin="0"
                                  :is-open-new-window="false"
                                  :is-open-detail="false"
                                  :is-show-tooltip="false"/>
                </template>
              </ItemSlotBase>
              <div class="ml-singe-line" :class="[isSelected(j.id) ? 'text-amber font-weight-bold' : '']">
                <template v-if="castToAny(j).type == 'ship'">
                  <ShipName :data="castToAny(j)"/>
                </template>
                <template v-else>
                  <ItemName :data="castToAny(j)"/>
                </template>
              </div>
              <div class="ml-auto">
                <CollectionToggle type="icon"
                                  target-type="item"
                                  :target-id="j.id"
                                  @change="onCollectChange(castToAny(j), $event.collected)"></CollectionToggle>
              </div>
            </div>
          </v-col>
        </v-row>
      </div>
      <!-- 我的最爱 E -->

      <!-- 可选物品 S -->
      <div class="w-100">
        <!-- 物品展示 -->
        <div v-if="resultData.length > 0">
          <div
              v-for="(category, index) in resultData"
              :key="category.type"
              :class="{ 'mb-8': category.model }">
            <AffixContainerView :offsetTop="0">
              <div :class="{ 'mb-4': category.model }"
                   class="d-flex align-center cursor-pointer text-center text-amber font-weight-bold bg-surface px-4 py-4"
                   @click="toggleCategory(castToAny(category))">
                <span v-if="category.type">
                  {{ loadDataType === 'mastery' ? getSeasonLabel(category.type) : t(`codex.types.${category.type}`) }} ({{ category.child.length }})
                </span>
                <span v-else>
                  {{ t(`codex.types.none`) }}
                </span>
                <v-spacer></v-spacer>
                <v-icon>
                  {{ category.model ? 'mdi-triangle-small-up' : 'mdi-triangle-small-down' }}
                </v-icon>
              </div>
            </AffixContainerView>

            <v-row v-if="category.model" class="pl-8 pr-8">
              <v-col
                  v-for="item in category.child"
                  :key="item.id"
                  :title="castToAny(item).name"
                  cols="auto">
                <div class="item position-relative"
                     :class="{ 'is-selected': isSelected(item.id) }"
                     @click="onClickEvent(castToAny(item))">
                  <v-icon
                      v-if="isSelected(item.id)"
                      icon="mdi-check-circle"
                      color="amber"
                      size="20"
                      class="selected-badge"/>
                  <!-- 根据类型渲染不同的组件 -->
                  <template v-if="loadDataType === 'ship'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <ShipIconWidget
                          :id="item.id"
                          :is-click-open-detail="false"
                          :is-open-detail="false"
                          :is-show-open-detail="false"
                          :is-show-tooltip="false"
                      ></ShipIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <ShipName :data="castToAny(item)"/>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'item'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <ItemIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></ItemIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <ItemName :data="castToAny(item)"/>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'modification'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <ModIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></ModIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <ModName :id="item.id"></ModName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'ultimate'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <UltimateIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></UltimateIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <UltimateName :id="item.id"></UltimateName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'mastery'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <MasteryIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></MasteryIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <MasteryName :id="item.id" :is-show-tooltip="false"></MasteryName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'cosmetic'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <CosmeticIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></CosmeticIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <CosmeticName :id="item.id"></CosmeticName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'set'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <SetIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></SetIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <SetName :id="item.id"></SetName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'commoditie'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <CommoditieIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></CommoditieIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <CommoditieName :id="item.id"></CommoditieName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'treasureMap'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <TreasureMapIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></TreasureMapIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <TreasureMapName :id="item.id"></TreasureMapName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'mapLocation'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <MapLocationIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></MapLocationIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <MapLocationName :id="item.id" :is-show-tooltip="false"></MapLocationName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'npc'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <NpcIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></NpcIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <NpcName :id="item.id" :is-show-tooltip="false"></NpcName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'enemy'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <EnemiesIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></EnemiesIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <EnemiesName :id="item.id" :is-show-tooltip="false"></EnemiesName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'quest'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <QuestIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></QuestIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <QuestName :id="item.id" :is-show-tooltip="false"></QuestName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'material'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <MaterialIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></MaterialIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <MaterialName :id="item.id"></MaterialName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'ultimate'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <UltimateIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></UltimateIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <UltimateName :id="item.id"></UltimateName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'mastery'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <MasteryIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></MasteryIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <MasteryName :id="item.id" :is-show-tooltip="false"></MasteryName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'modification'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <ModIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></ModIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <ModName :id="item.id"></ModName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'cosmetic'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <CosmeticIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></CosmeticIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <CosmeticName :id="item.id"></CosmeticName>
                      </div>
                    </div>
                  </template>

                  <template v-else-if="loadDataType === 'set'">
                    <ItemSlotBase
                        :class="[isSelected(item.id) ? 'bg-amber' : '']"
                        size="99px">
                      <SetIconWidget
                          :id="item.id"
                          :is-open-detail="false"
                          :is-show-tooltip="false"
                      ></SetIconWidget>
                    </ItemSlotBase>
                    <div
                        :class="[isSelected(item.id) ? 'text-amber' : '']"
                        class="text-center d-flex justify-center"
                        style="width: 99px">
                      <div class="singe-line">
                        <SetName :id="item.id"></SetName>
                      </div>
                    </div>
                  </template>

                  <!-- 其他类型的模板... -->
                </div>

                <div v-if="isStar" class="text-center mt-1">
                  <div class="d-flex justify-center">
                    <ItemDamageTypeWidget :data="item" sizeType="mini"></ItemDamageTypeWidget>
                  </div>
                  <CollectionToggle type="icon"
                                    target-type="item"
                                    :target-id="item.id"
                                    @change="onCollectChange(castToAny(item), $event.collected)"></CollectionToggle>
                </div>
              </v-col>
            </v-row>
          </div>
        </div>

        <!-- 无结果提示 -->
        <div v-else class="pt-5 pb-5 text-center w-100">
          <v-icon color="grey" size="64">mdi-magnify-close</v-icon>
          <div class="mt-4">
            <EmptyView></EmptyView>
          </div>
        </div>
      </div>
      <!-- 可选物品 E -->
    </div>
  </div>
</template>

<style lang="less" scoped>
.item {
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  border-radius: 8px;

  &:hover {
    transform: translateY(-2px);
  }

  &.is-selected {
    :deep(.item-base-slot) {
      box-shadow: 0 0 0 2.5px #FFC107, 0 0 14px rgba(255, 193, 7, 0.45) !important;
      border-color: #FFC107 !important;
    }

    :deep(.item-base-slot > .v-card),
    :deep(.item-base-slot .item-slot-card) {
      border: 1.5px solid #FFC107 !important;
    }

    .singe-line,
    .ml-singe-line {
      color: #FFC107 !important;
      font-weight: bold;
    }
  }

  .selected-badge {
    position: absolute;
    top: 4px;
    right: 4px;
    z-index: 10;
    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.85));
    pointer-events: none;
  }
}

.singe-line,
.ml-singe-line {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 99px;
  line-height: 1.4;
  margin-top: 4px;
}
</style>
