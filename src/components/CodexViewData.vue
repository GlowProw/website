<script setup lang="ts">
import {Cosmetics, EmpireSkills, Enemies, Items, MapLocations, Masterys, Materials, Modifications, Npcs, Quests, Sets, Ships, TreasureMaps} from "glow-prow-data";
import {Commodities} from "glow-prow-data/src/entity/Commodities";
import {Ultimates} from "glow-prow-data/src/entity/Ultimates";
import {computed, onBeforeUnmount, onMounted, ref, useSlots, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";
import {useDisplay} from "vuetify/framework";

import {useAppStore} from "~/stores/appStore";

import {AdvancedQueryParser} from "@/assets/sripts/advanced_query_parser";
import {isEditableElement} from "@/assets/sripts/global_hotkeys";
import {useI18nUtils} from "@/assets/sripts/i18n_util";
import {number, rarity} from "@/assets/sripts/index";
import {usePageHotkeys} from "@/assets/sripts/page_hotkeys";
import {useIconGlobalStyle} from "@/assets/sripts/use_icon_global_style";
import type {SearchCondition} from "@/assets/types/AdvancedQuery";
import type {LoadDataType, SortField, SortOrder} from "@/assets/types/Codex";

import EmptyView from "@/components/EmptyView.vue";
import Loading from "@/components/Loading.vue";
import CommoditieIconWidget from "@/components/snbWidget/commoditieIconWidget.vue";
import CommoditieName from "@/components/snbWidget/commoditieName.vue";
import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import CosmeticName from "@/components/snbWidget/cosmeticName.vue";
import EmpireSkillIconWidget from "@/components/snbWidget/empireSkillIconWidget.vue";
import EmpireSkillName from "@/components/snbWidget/empireSkillName.vue";
import EnemiesIconWidget from "@/components/snbWidget/enemiesIconWidget.vue";
import EnemiesName from "@/components/snbWidget/enemiesName.vue";
import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import ItemNameRarity from "@/components/snbWidget/itemNameRarity.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MapLocationIconWidget from "@/components/snbWidget/mapLocationIconWidget.vue";
import MapLocationName from "@/components/snbWidget/mapLocationName.vue";
import MasteryIconWidget from "@/components/snbWidget/masteryIconWidget.vue";
import MasteryName from "@/components/snbWidget/masteryName.vue";
import MaterialIconWidget from "@/components/snbWidget/materialIconWidget.vue";
import MaterialName from "@/components/snbWidget/materialName.vue";
import MaterialNameRarity from "@/components/snbWidget/materialNameRarity.vue";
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
import StandardDialog from "@/components/StandardDialog.vue";

const
    appStore = useAppStore(),
    props = withDefaults(defineProps<{ loadDataType: LoadDataType[] }>(), {
      loadDataType: () => ['item'] as LoadDataType[]
    }),

    // 数据 手稿
    ships = Ships,
    items = Items,
    commodities: any = Commodities,
    materials = Materials,
    ultimates: any = Ultimates,
    cosmetics = Cosmetics,
    modifications = Modifications,
    sets = Sets,
    empireSkills = EmpireSkills,

    // 数据 地图
    treasureMaps = TreasureMaps,
    mapLocation = MapLocations,
    npcs = Npcs,
    enemies = Enemies,

    // 稀有度
    rarityColorConfig = rarity.color,

    // 图鉴条目类型与收藏目标类型的映射，用于列表图标右上角收藏角标
    collectKinds: Record<string, string> = {
      Ship: 'ship',
      Item: 'item',
      Commodity: 'commoditie',
      Material: 'material',
      Cosmetic: 'cosmetic',
      Set: 'set',
      Ultimate: 'ultimate',
      Mod: 'mod',
      TreasureMap: 'treasureMap',
      MapLocation: 'mapLocation',
      Npc: 'npc',
      EmpireSkill: 'empireSkill',
      Mastery: 'mastery'
    },

    route = useRoute(),
    router = useRouter(),
    slots = useSlots(),
    {t, te} = useI18n(),
    {mobile, sm, md, lg, width} = useDisplay(),
    {asString, sanitizeString} = useI18nUtils(),
    {useIconAdaptiveSize} = useIconGlobalStyle()

let data: any = ref([]),
    exceedingItemsCount = ref(0),
    menuModel = ref(false),
    searchInputRef = ref<any>(null),
    // 筛选
    filterData = ref({
      keyValue: '',
      // 从查询文本中解析出的排除关键词（-关键词）与高级查询条件
      excludeKeywords: [] as string[],
      advancedConditions: [] as SearchCondition[],
      sets: [],
      locations: [],
      locationTags: [],
      setTags: [],
      types: [],
      typeTags: [],
      categorys: [],
      categoryTags: [],
      rarities: [],
      rarityTags: [],
      tiers: [],
      tierTags: [],
      seasons: [],
      seasonTags: [],
      worldEvents: [],
      worldEventTags: [],
      inputWidgetKeyValue: '',
      page: 1,
      limit: 50,
      sortField: 'dateAdded' as SortField,
      sortOrder: 'desc' as SortOrder,
      showUnobtainable: 'no' as 'no' | 'yes',
      hasLinked: 'all' as 'all' | 'yes' | 'no'
    }),
    // 类型 筛选器可选选项（原始扁平叶节点，保持快捷键与数量统计准确）
    typeFilterAvailableOptions = computed(() => [
      ...filterData.value.typeTags.map(tag => ({
        value: tag,
        text: asString([
          `codex.types.${tag}`,
          // 敌人类型复用地图分类文案
          `map.types.${tag}.name`,

          // empireSkills type是阵营
          `snb.factions.${tag}.name`
        ], {backRawKey: true, variable: tag})
      }))
    ]),
    // 类型大类分组定义（依据 glow-prow-data ItemProperties.d.ts 的 WeaponTypes / FurnitureTypes）
    TYPE_FILTER_GROUPS: Array<{ key: string; labelKey: string; children: readonly string[] }> = [
      {
        key: 'weapon',
        labelKey: 'codex.typeGroups.weapon',
        children: ['culverin', 'longGun', 'demicannon', 'bombard', 'torpedo', 'ballista', 'seaFire', 'mortar', 'rocket', 'springloader'],
      },
      {
        key: 'furniture',
        labelKey: 'codex.typeGroups.furniture',
        children: ['majorFurniture', 'offensiveFurniture', 'utilityFurniture'],
      },
    ],
    // 带大类分组与分割线的类型下拉选项列表；无归属大类的类型排在最后
    typeFilterDisplayItems = computed(() => {
      const options = typeFilterAvailableOptions.value;
      const optionMap = new Map(options.map(opt => [opt.value, opt]));
      const groupedValues = new Set<string>();
      const activeGroups: Array<{ key: string; label: string; children: Array<{ value: string; text: string }> }> = [];

      for (const group of TYPE_FILTER_GROUPS) {
        const matchedChildren: Array<{ value: string; text: string }> = [];
        for (const childVal of group.children) {
          const opt = optionMap.get(childVal);
          if (opt) {
            matchedChildren.push(opt);
            groupedValues.add(childVal);
          }
        }
        if (matchedChildren.length > 0) {
          activeGroups.push({
            key: group.key,
            label: t(group.labelKey),
            children: matchedChildren,
          });
        }
      }

      const ungrouped = options.filter(opt => !groupedValues.has(opt.value));
      if (activeGroups.length === 0) {
        return options.map(opt => ({...opt, isGroup: false, isChild: false, isDivider: false}));
      }

      const result: Array<Record<string, any>> = [];
      activeGroups.forEach((group, idx) => {
        result.push({
          isGroup: true,
          isChild: false,
          isDivider: false,
          groupKey: group.key,
          value: `__group__${group.key}`,
          text: group.label,
          childValues: group.children.map(c => c.value),
        });
        for (const child of group.children) {
          result.push({
            ...child,
            isGroup: false,
            isChild: true,
            isDivider: false,
            groupKey: group.key,
          });
        }
        if (idx < activeGroups.length - 1 || ungrouped.length > 0) {
          result.push({
            isGroup: false,
            isChild: false,
            isDivider: true,
            value: `__divider__${group.key}`,
            text: '',
          });
        }
      });

      for (const opt of ungrouped) {
        result.push({
          ...opt,
          isGroup: false,
          isChild: false,
          isDivider: false,
        });
      }

      return result;
    }),
    // 类别 筛选器可选选项
    categoryFilterAvailableOptions = computed(() => [
      ...filterData.value.categoryTags.map(tag => ({
        value: tag,
        text: asString([
          `snb.quests.${tag}.name`,
          `codex.categorys.${tag}`,
          `codex.npc.categorys.${tag}`,
          `map.types.${tag}.name`,
          `codex.treasureMap.categorys.${tag}`
        ], {backRawKey: true, variable: tag})
      }))
    ]),
    // 稀有度筛选器可选选项
    rarityFilterAvailableOptions = computed(() => [
      ...filterData.value.rarityTags.map(rarity => ({
        value: rarity,
        text: asString([`codex.raritys.${rarity}`], {backRawKey: true, variable: rarity})
      }))
    ]),
    // tier筛选器可选选项
    tierFilterAvailableOptions = computed(() => [
      ...filterData.value.tierTags.map(tier => ({
        value: tier.toString(),
        text: asString([`codex.tier`], {
          backRawKey: true, variable: {
            num: number.intToRoman(tier)
          }
        })
      }))
    ]),
    // 赛季筛选器可选选项
    seasonFilterAvailableOptions = computed(() => [
      ...filterData.value.seasonTags.map(season => ({
        value: season,
        text: asString([`snb.seasons.${season}.fullName`, `snb.seasons.${season}.name`, `snb.seasons.${season}`], {backRawKey: false, variable: season})
      }))
    ]),
    // 世界事件筛选器可选选项
    worldEventFilterAvailableOptions = computed(() => [
      ...filterData.value.worldEventTags.map(event => ({
        value: event,
        text: asString([`snb.worldEvents.${event}.name`, `snb.worldEvents.${event}`], {backRawKey: false, variable: event})
      }))
    ]),
    // 地点筛选器可选选项
    locationFilterAvailableOptions = computed(() => [
      ...filterData.value.locationTags.map(location => ({
        value: location,
        text: asString([`snb.mapLocations.${location}.name`], {backRawKey: false, variable: location})
      }))
    ]),
    // set筛选器可选选项
    setFilterAvailableOptions = computed(() => [
      ...filterData.value.setTags.map(set => ({
        value: set,
        text: asString([`snb.sets.${set}`], {backRawKey: false, variable: set})
      }))
    ]),
    // 检查是否有活跃的筛选条件
    hasActiveFilters = computed(() => {
      return filterData.value.types.length > 0 ||
          filterData.value.categorys.length > 0 ||
          filterData.value.rarities.length > 0 ||
          filterData.value.tiers.length > 0 ||
          filterData.value.seasons.length > 0 ||
          filterData.value.worldEvents.length > 0 ||
          filterData.value.sets.length > 0 ||
          filterData.value.locations.length > 0 ||
          filterData.value.sortField !== 'dateAdded' ||
          filterData.value.sortOrder !== 'desc' ||
          filterData.value.showUnobtainable !== 'no' ||
          filterData.value.hasLinked !== 'all' ||
          filterData.value.keyValue !== '' ||
          filterData.value.inputWidgetKeyValue !== '' ||
          filterData.value.excludeKeywords.length > 0 ||
          filterData.value.advancedConditions.length > 0;
    }),
    baseSize = computed(() => {
      let s = 120
      if (mobile.value) {
        s = 99
      }
      if (width.value <= 390) {
        s = 80
      }
      return s;
    }),
    sizeRef = useIconAdaptiveSize(baseSize, 120),
    computedOuterPadding = useIconGlobalStyle().useIconBoxPadding(1),
    computedOuterMargin = useIconGlobalStyle().useIconBoxMargin(1),
    computedInnerPadding = useIconGlobalStyle().useIconImagePadding(0),
    computedInnerMargin = useIconGlobalStyle().useIconImageMargin(1),

    size = computed(() => {
      let coreSize = parseInt(String(sizeRef.value)) || baseSize.value;
      // 间距倍率比例（1 单位 = 4px 内边距/外边距）
      // 两侧相加乘以 2（左 + 右 = 8px）
      const outerPad = (computedOuterPadding.value as number) * 8;
      const outerMar = (computedOuterMargin.value as number) * 8;
      const innerPad = (computedInnerPadding.value as number) * 8;
      const innerMar = (computedInnerMargin.value as number) * 8;

      // 为确保不溢出或被截断，根据包裹层内部带有内边距和外边距的 flex 元素影响，
      // 聚合计算所需的物理空间宽度需求。
      return coreSize + outerPad + outerMar + innerPad + innerMar;
    }),
    // 网格最小列宽，窄屏下缩小以充分利用横向空间
    gridMinWidth = computed(() => {
      if (width.value <= 390) {
        return 80
      }
      if (width.value <= 480) {
        return 99
      }
      return size.value
    })

/**
 * 解析搜索框 / URL 中的查询文本，拆分为普通关键词、排除关键词与高级条件
 * @param rawKey 原始查询文本
 */
const parseKeyQuery = (rawKey: string) => {
  const parsed = AdvancedQueryParser.parse(rawKey || '')
  const keywords: string[] = []
  const excludeKeywords: string[] = []
  parsed.keywords.forEach(keyword => {
    if (keyword.startsWith('-') && keyword.length > 1) {
      excludeKeywords.push(keyword.slice(1))
    } else if (keyword) {
      keywords.push(keyword)
    }
  })
  return {
    keywords,
    excludeKeywords,
    conditions: parsed.conditions,
  }
}

/**
 * 构建写回 URL 的查询文本（普通关键词 + 排除关键词 + 高级条件）
 */
const buildKeyQuery = (): string => {
  const parts: string[] = []
  if (filterData.value.keyValue) parts.push(filterData.value.keyValue)
  filterData.value.excludeKeywords.forEach(keyword => parts.push(`-${keyword}`))
  const conditionQuery = AdvancedQueryParser.build({
    keywords: [],
    conditions: filterData.value.advancedConditions,
    rawQuery: '',
  })
  if (conditionQuery) parts.push(conditionQuery)
  return parts.join(' ')
}

// 实体类型与描述文案前缀映射，用于 description 字段条件匹配
const CONDITION_DESCRIPTION_PREFIX: Record<string, string> = {
  Ship: 'ships',
  Item: 'items',
  Commodity: 'commodities',
  Material: 'materials',
  Ultimate: 'ultimates',
  Cosmetic: 'cosmetics',
  Modification: 'modifications',
  TreasureMap: 'treasureMaps',
  MapLocation: 'mapLocations',
  Npc: 'npcs',
  Enemy: 'enemies',
  EmpireSkill: 'empireSkills',
  Mastery: 'masterys',
  Questlog: 'quests',
  Set: 'sets',
}

/**
 * 解析条目用于高级条件匹配的字段值
 * @param item 图鉴条目
 * @param field 条件字段
 * @param nameText 已解析的小写名称文本
 */
const getItemConditionValue = (item: any, field: string, nameText: string): any => {
  switch (String(field || '').toLowerCase()) {
    case 'name':
      return nameText
    case 'id':
      return item.id
    case 'type':
      return item.type
    case 'category':
      return item.category
    case 'tier':
      return item.tier
    case 'grade':
      return item.grade
    case 'gearscore':
      return item.gearScore
    case 'value':
      return item.value
    case 'weight':
      return item.weight
    case 'description': {
      const prefix = CONDITION_DESCRIPTION_PREFIX[item._typeStringName]
      if (!prefix) return ''
      const cleaned = sanitizeString(item.id).cleaned
      return asString([
        `snb.${prefix}.${item.id}.description`,
        `snb.${prefix}.${item.id}.description.general`,
        `snb.${prefix}.${cleaned}.description`,
        `snb.${prefix}.${cleaned}.description.general`,
      ], {backRawKey: true})
    }
    default:
      return item[field]
  }
}

/**
 * 判断条目是否满足单个高级查询条件（匹配语义与全局搜索保持一致）
 * @param item 图鉴条目
 * @param condition 查询条件
 * @param nameText 已解析的小写名称文本
 */
const matchesAdvancedCondition = (item: any, condition: SearchCondition, nameText: string): boolean => {
  const rawValue = getItemConditionValue(item, condition.field, nameText)
  if (rawValue === undefined || rawValue === null || rawValue === '') return false

  const itemValueStr = String(rawValue).toLowerCase()
  const conditionValues = (Array.isArray(condition.value) ? condition.value : [condition.value])
      .map(value => String(value).toLowerCase())
  const operator = condition.operator
  const isStrict = condition.isStrict ??
      (condition.field === 'id' || ['>', '<', '>=', '<=', '!=', '='].includes(operator))

  if (isStrict) {
    switch (operator) {
      case ':':
      case '=':
        return conditionValues.some(value =>
            itemValueStr === value ||
            (Array.isArray(rawValue) && rawValue.map((v: any) => String(v).toLowerCase()).includes(value)))
      case '!=':
        return !conditionValues.some(value => itemValueStr === value)
      case '>':
        return Number(rawValue) > Number(conditionValues[0])
      case '<':
        return Number(rawValue) < Number(conditionValues[0])
      case '>=':
        return Number(rawValue) >= Number(conditionValues[0])
      case '<=':
        return Number(rawValue) <= Number(conditionValues[0])
      default:
        return itemValueStr === conditionValues[0]
    }
  }

  switch (operator) {
    case ':':
    case '=':
      return conditionValues.some(value => itemValueStr.includes(value))
    case '!=':
      return !conditionValues.some(value => itemValueStr.includes(value))
    case '>':
      return Number(rawValue) > Number(conditionValues[0])
    case '<':
      return Number(rawValue) < Number(conditionValues[0])
    case '>=':
      return Number(rawValue) >= Number(conditionValues[0])
    case '<=':
      return Number(rawValue) <= Number(conditionValues[0])
    default:
      return itemValueStr === conditionValues[0]
  }
}

/**
 * 处理数据
 */
const onProcessedData = computed(() => {
      let d = originalData.value;
      let searchValue = filterData.value.keyValue.toLowerCase()
      const excludeKeywords = filterData.value.excludeKeywords.map(keyword => keyword.toLowerCase())
      const advancedConditions = filterData.value.advancedConditions;
      let filterItemTypes = filterData.value.types;
      let filterItemCategorys = filterData.value.categorys;
      let filterRarities = filterData.value.rarities;
      let filterTiers = filterData.value.tiers;
      let filterSeasons = filterData.value.seasons;
      let filterWorldEvents = filterData.value.worldEvents;
      let filterSets = filterData.value.sets;
      let filterLocations = filterData.value.locations;

      const filteredData = d.filter(i => {
        // 检查关键词匹配
        const searchableName = asString([
          i.id,
          `snb.ships.${i.id}.name`,
          `snb.ships.${sanitizeString(i.id).cleaned}.name`,
          `snb.items.${i.id}.name`,
          `snb.items.${sanitizeString(i.id).cleaned}.name`,
          `snb.commodities.${i.id}.name`,
          `snb.commodities.${sanitizeString(i.id).cleaned}.name`,
          `snb.materials.${i.id}.name`,
          `snb.materials.${sanitizeString(i.id).cleaned}.name`,
          `snb.ultimates.${i.id}.name`,
          `snb.ultimates.${sanitizeString(i.id).cleaned}.name`,
          `snb.cosmetics.${i.id}.name`,
          `snb.cosmetics.${sanitizeString(i.id).cleaned}.name`,
          `snb.modifications.${i.id}.name`,
          `snb.modifications.${sanitizeString(i.id).cleaned}.name`,
          `snb.treasureMaps.${i.id}.name`,
          `snb.treasureMaps.${sanitizeString(i.id).cleaned}.name`,
          `snb.worldEvents.${i.id}.name`,
          `snb.worldEvents.${sanitizeString(i.id).cleaned}.name`,
          `snb.mapLocations.${i.id}.name`,
          `snb.mapLocations.${sanitizeString(i.id).cleaned}.name`,
          `snb.npcs.${i.id}.name`,
          `snb.npcs.${sanitizeString(i.id).cleaned}.name`,
          `snb.enemies.${i.id}.name`,
          `snb.enemies.${sanitizeString(i.id).cleaned}.name`,
          `snb.empireSkills.${i.id}.name`,
          `snb.empireSkills.${sanitizeString(i.id).cleaned}.name`,
          `snb.masterys.${i.id}.name`,
          `snb.masterys.${sanitizeString(i.id).cleaned}.name`,
          `snb.quests.${i.id}.name`,
          `snb.quests.${sanitizeString(i.id).cleaned}.name`,
          `snb.quests.${i.category}.name`,
          `snb.sets.${i.id}`,
        ], {
          backRawKey: true
        }).toLowerCase();
        const searchableId = String(i.id || '').toLowerCase();
        const nameMatch = searchableName.indexOf(searchValue) >= 0;
        const idMatch = searchableId.indexOf(searchValue) >= 0;
        const excludeMatch = excludeKeywords.some(keyword =>
            searchableName.includes(keyword) || searchableId.includes(keyword));
        const advancedMatch = advancedConditions.length === 0 ||
            advancedConditions.every(condition => matchesAdvancedCondition(i, condition, searchableName));

        // 检查类型匹配
        const typeMatch = filterItemTypes.length === 0 ||
            (i.type && filterItemTypes.includes(i.type)) ||
            (!i.type && filterItemTypes.includes('none'))

        // 检查类别匹配
        const categoryMatch = filterItemCategorys.length === 0 ||
            (Array.isArray(i.category) && i.category.some((c: string) => filterItemCategorys.includes(c))) ||
            (typeof i.category === 'string' && filterItemCategorys.includes(i.category)) ||
            (!i.category && filterItemCategorys.includes('none'))

        // 检查稀有度匹配
        const rarityMatch = filterRarities.length === 0 ||
            (i.rarity && filterRarities.includes(i.rarity)) ||
            (!i.rarity && filterRarities.includes('none'))

        // 检查tier匹配
        const tierMatch = filterTiers.length === 0 ||
            (i.tier && filterTiers.includes(i.tier.toString())) ||
            (!i.tier && filterTiers.includes('none'))

        // 检查Set匹配（含所属集合与关联集合）
        const setMatch = filterSets.length === 0 ||
            (i.set && i.set.id && filterSets.includes(i.set.id)) ||
            (Array.isArray(i.linked) && i.linked.some((linkedItem: any) =>
                linkedItem && linkedItem._typeStringName === 'Set' && filterSets.includes(linkedItem.id)
            ))

        // 检查关联关系匹配
        const hasLinkedItems = Array.isArray(i.linked) && i.linked.length > 0;
        const linkedMatch = filterData.value.hasLinked === 'all' ||
            (filterData.value.hasLinked === 'yes' && hasLinkedItems) ||
            (filterData.value.hasLinked === 'no' && !hasLinkedItems);

        // 检查地点匹配
        const locationMatch = filterLocations.length === 0 ||
            (i.obtainable && Array.isArray(i.obtainable) &&
                i.obtainable.some(location => filterLocations.includes(location.id)))

        // 检查赛季匹配
        let seasonMatch = true;
        if (filterSeasons.length > 0) {
          seasonMatch = false;
          if (i.bySeason && filterSeasons.includes(i.bySeason.id)) {
            seasonMatch = true;
          } else if (i.seasons && Array.isArray(i.seasons) &&
              i.seasons.some((s: string) => filterSeasons.includes(s))) {
            seasonMatch = true;
          }
        }

        // 检查世界事件匹配
        let worldEventMatch = true;
        if (filterWorldEvents.length > 0) {
          worldEventMatch = false;

          if (i.worldEvent) {
            if (Array.isArray(i.worldEvent)) {
              worldEventMatch = i.worldEvent.some((event: any) => {
                const eventId = typeof event === 'string' ? event : event?.id;
                return Boolean(eventId && filterWorldEvents.includes(eventId));
              });
            } else if (typeof i.worldEvent === 'string') {
              worldEventMatch = filterWorldEvents.includes(i.worldEvent);
            } else if (typeof i.worldEvent === 'object' && i.worldEvent.id) {
              worldEventMatch = filterWorldEvents.includes(i.worldEvent.id);
            }
          }
        }

        // 默认隐藏 unobtainable 物品
        if (filterData.value.showUnobtainable !== 'yes' && i.unobtainable) {
          return false;
        }

        // 关键词匹配是基础条件，其他筛选条件可选
        const keywordMatch = nameMatch || idMatch;

        // 返回匹配结果
        return keywordMatch && !excludeMatch && advancedMatch && typeMatch && categoryMatch && rarityMatch &&
            tierMatch && seasonMatch && worldEventMatch && setMatch && linkedMatch && locationMatch;
      })

      // 排序
      const sortedData = filteredData.sort((a, b) => {
        const field = filterData.value.sortField;
        const order = filterData.value.sortOrder;

        let aValue = a[field];
        let bValue = b[field];

        // 处理日期排序
        if (field === 'dateAdded' || field === 'lastUpdated') {
          aValue = aValue ? new Date(aValue).getTime() : 0;
          bValue = bValue ? new Date(bValue).getTime() : 0;
          if (isNaN(aValue)) aValue = 0;
          if (isNaN(bValue)) bValue = 0;
        }

        // 处理空值：有日期的条目排在无日期条目之前
        if (!aValue && !bValue) {
          return String(a.id || '').localeCompare(String(b.id || ''));
        }
        if (!aValue) return 1;
        if (!bValue) return -1;

        if (aValue !== bValue) {
          if (aValue < bValue) return order === 'asc' ? -1 : 1;
          if (aValue > bValue) return order === 'asc' ? 1 : -1;
        }

        // 主排序列相同时的次要排序字段，保证排序稳定与最新优先
        if (field === 'dateAdded') {
          let aUpdated = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0;
          let bUpdated = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0;
          if (!isNaN(aUpdated) && !isNaN(bUpdated) && aUpdated !== bUpdated) {
            return order === 'asc' ? aUpdated - bUpdated : bUpdated - aUpdated;
          }
        } else if (field === 'lastUpdated') {
          let aAdded = a.dateAdded ? new Date(a.dateAdded).getTime() : 0;
          let bAdded = b.dateAdded ? new Date(b.dateAdded).getTime() : 0;
          if (!isNaN(aAdded) && !isNaN(bAdded) && aAdded !== bAdded) {
            return order === 'asc' ? aAdded - bAdded : bAdded - aAdded;
          }
        }

        return String(a.id || '').localeCompare(String(b.id || ''));
      })

      if (isSearching.value) {
        exceedingItemsCount.value = Math.max(sortedData.length - maximumSearchCount, 0)
      } else {
        exceedingItemsCount.value = 0
      }
      return isSearching.value ? sortedData.slice(0, maximumSearchCount) : sortedData;
    }),
    maximumSearchCount = appStore.isDebug ? 10000 : 300,
    originalData = computed(() => {
      let d: any[] = []
      props.loadDataType.forEach(type => {
        switch (type) {
            // 手稿
          case "ship":
            d = d.concat(Object.values(ships))
            break;
          case "item":
            d = d.concat(Object.values(items))
            break;
          case "commoditie":
            d = d.concat(Object.values(commodities))
            break;
          case "material":
            d = d.concat(Object.values(materials))
            break;
          case "cosmetic":
            d = d.concat(Object.values(cosmetics))
            break;
          case "ultimate":
            d = d.concat(Object.values(ultimates))
            break;
          case "modification":
            d = d.concat(Object.values(modifications))
            break;
          case "set":
            d = d.concat(Object.values(sets))
            break;
            // 地图
          case "treasureMap":
            d = d.concat(Object.values(treasureMaps))
            break;
          case "mapLocation":
            // 资源类地图点位共享同一 id（如 abaka），挂上唯一键以区分各自坐标位置
            d = d.concat(
                Object.entries(mapLocation).map(([key, i]: [string, any]) => {
                  i._mapKey = key
                  return i
                })
            )
            break;
          case "npc":
            d = d.concat(Object.values(npcs))
            break;
          case "enemy":
            d = d.concat(Object.values(enemies))
            break;
          case "empireSkill":
            // 同一技能在不同阵营会以「技能id-阵营」作为唯一键，列表需要保留该键才能定位到技能本体
            // 数据对象是类实例，直接补挂键即可，避免复制或包裹导致原型 getter 失效
            d = d.concat(
                Object.entries(empireSkills)
                    .filter(([, i]: [string, any]) => i.id !== 'root')
                    .map(([key, i]: [string, any]) => {
                      i._skillKey = key
                      return i
                    })
            )
            break;
          case "quest":
            d = d.concat(Object.values(Quests))
            break;
          case "mastery": {
            const masteryMap = new Map();
            Object.values(Masterys).forEach((tree: any) => {
              if (tree && tree.nodes) {
                Object.values(tree.nodes).forEach((node: any) => {
                  if (!masteryMap.has(node.id)) {
                    masteryMap.set(node.id, {
                      ...node,
                      _typeStringName: 'Mastery',
                      seasons: [node.season],
                    });
                  } else {
                    const existing = masteryMap.get(node.id);
                    if (existing && !existing.seasons.includes(node.season)) {
                      existing.seasons.push(node.season);
                    }
                  }
                });
              }
            });
            d = d.concat(Array.from(masteryMap.values()));
            break;
          }
        }
      })
      // 预先默认按添加日期倒序排序，保证任何场景下初始数据都将新添加排在最前面
      return Object.values(d).sort((a: any, b: any) => {
        const aTime = a.dateAdded ? new Date(a.dateAdded).getTime() : 0;
        const bTime = b.dateAdded ? new Date(b.dateAdded).getTime() : 0;
        if (!isNaN(aTime) && !isNaN(bTime) && aTime !== bTime) {
          return bTime - aTime;
        }
        return String(a.id || '').localeCompare(String(b.id || ''));
      })
    }),
    isSearching = computed(() =>
        !!(filterData.value.keyValue) ||
        filterData.value.excludeKeywords.length > 0 ||
        filterData.value.advancedConditions.length > 0),
    isType = computed(() => filterData.value.types.length > 0),
    isCategory = computed(() => filterData.value.categorys.length > 0),
    isRarity = computed(() => filterData.value.rarities.length > 0),
    isTier = computed(() => filterData.value.tiers.length > 0),
    isSeason = computed(() => filterData.value.seasons.length > 0),
    isWorldEvent = computed(() => filterData.value.worldEvents.length > 0),
    isSet = computed(() => filterData.value.sets.length > 0),
    isLinked = computed(() => filterData.value.hasLinked !== 'all'),
    isLocation = computed(() => filterData.value.locations.length > 0),

    isFilterLocation = computed(() => props.loadDataType.includes('treasureMap')),
    isFilterSet = computed(() => props.loadDataType.includes('cosmetic')),
    isFilterLinked = computed(() => props.loadDataType.includes('cosmetic') || props.loadDataType.includes('set')),

    // 是否应该显示无限滚动
    isShouldShowInfiniteScroll = computed(() =>
        !isSearching.value &&
        !isType.value &&
        !isCategory.value &&
        !isRarity.value &&
        !isTier.value &&
        !isSeason.value &&
        !isWorldEvent.value &&
        !isSet.value &&
        !isLinked.value &&
        !isLocation.value)

const refreshInfiniteData = () => {
  filterData.value.page = 1;
  const allData = onProcessedData.value;
  data.value = allData.slice(0, filterData.value.limit);
  filterData.value.page = 2;
}

watch(isShouldShowInfiniteScroll, (shouldShow) => {
  if (shouldShow) {
    refreshInfiniteData();
  }
})

watch([() => filterData.value.sortField, () => filterData.value.sortOrder], () => {
  if (isShouldShowInfiniteScroll.value) {
    refreshInfiniteData();
  }
})


watch(() => route.query, (newQuery) => {
  const rawKey = Array.isArray(newQuery.key) ? String(newQuery.key[0] || '') : String(newQuery.key || '');
  const parsedKey = parseKeyQuery(rawKey);
  filterData.value.keyValue = parsedKey.keywords.join(' ');
  filterData.value.inputWidgetKeyValue = parsedKey.keywords.join(' ');
  filterData.value.excludeKeywords = parsedKey.excludeKeywords;
  filterData.value.advancedConditions = parsedKey.conditions;
  if (newQuery.type) {
    filterData.value.types = Array.isArray(newQuery.type) ? newQuery.type : newQuery.type.split(',')
  }
  if (newQuery.category) {
    filterData.value.categorys = Array.isArray(newQuery.category) ? newQuery.category : newQuery.category.split(',')
  }
  if (newQuery.rarity) {
    filterData.value.rarities = Array.isArray(newQuery.rarity) ? newQuery.rarity : newQuery.rarity.split(',')
  }
  if (newQuery.tier) {
    filterData.value.tiers = Array.isArray(newQuery.tier) ? newQuery.tier : newQuery.tier.split(',')
  }
  if (newQuery.season) {
    filterData.value.seasons = Array.isArray(newQuery.season) ? newQuery.season : newQuery.season.split(',')
  }
  if (newQuery.worldEvent) {
    filterData.value.worldEvents = Array.isArray(newQuery.worldEvent) ? newQuery.worldEvent : newQuery.worldEvent.split(',')
  }
  if (newQuery.location) {
    filterData.value.locations = Array.isArray(newQuery.location) ? newQuery.location : newQuery.location.split(',')
  }
  if (newQuery.set) {
    filterData.value.sets = Array.isArray(newQuery.set) ? newQuery.set : newQuery.set.split(',')
  }
  if (newQuery.sortField) {
    filterData.value.sortField = newQuery.sortField as SortField;
  }
  if (newQuery.sortOrder) {
    filterData.value.sortOrder = newQuery.sortOrder as SortOrder;
  }
  if (newQuery.showUnobtainable === 'yes' || newQuery.showUnobtainable === 'no') {
    filterData.value.showUnobtainable = newQuery.showUnobtainable;
  }
  if (newQuery.linked === 'yes' || newQuery.linked === 'no' || newQuery.linked === 'all') {
    filterData.value.hasLinked = newQuery.linked;
  }
}, {immediate: true})

onMounted(() => {
  onInitTypeLoad()
  onInitCategoryLoad()
  onInitRarityLoad()
  onInitTierLoad()
  onInitSeasonLoad()
  onInitWorldEventLoad()
  onInitSetLoad()
  onInitLocationLoad()
  if (isShouldShowInfiniteScroll.value && data.value.length === 0) {
    refreshInfiniteData()
  }
  window.addEventListener('keydown', onNumberFilterKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onNumberFilterKeydown)
})

/**
 * 初始筛选可选 类型 标签选项
 */
const onInitTypeLoad = () => {
  let d = originalData.value
  filterData.value.typeTags = [...new Set(d.map(i => i.type || 'none'))]
}

/**
 * 初始筛选可选 类别 标签选项
 */
const onInitCategoryLoad = () => {
  let d = originalData.value
  const allCategories = new Set<string>()
  d.forEach(i => {
    if (Array.isArray(i.category)) {
      i.category.forEach((c: string) => {
        if (typeof c === 'string' && c.length > 0) allCategories.add(c)
      })
    } else if (typeof i.category === 'string' && i.category.length > 0) {
      allCategories.add(i.category)
    } else {
      allCategories.add('none')
    }
  })
  filterData.value.categoryTags = [...allCategories].sort()
}

/**
 * 初始筛选可选 稀有度 标签选项
 */
const onInitRarityLoad = () => {
  let d = originalData.value
  filterData.value.rarityTags = [...new Set(d.map(i => i.rarity || 'none'))]
}

/**
 * 初始筛选可选 tier 标签选项
 */
const onInitTierLoad = () => {
  let d = originalData.value
  filterData.value.tierTags = [...new Set(d.map(i => i.tier || 'none').filter(tier => tier !== 'none'))]
}

/**
 * 初始筛选可选赛季选项
 */
const onInitSeasonLoad = () => {
  let d = originalData.value
  const allSeasons = new Set<string>()
  d.forEach(i => {
    if (i.bySeason) {
      allSeasons.add(i.bySeason.id)
    }
  })

  filterData.value.seasonTags = [...allSeasons].sort()
}

/**
 * 初始筛选可选世界事件选项
 */
const onInitWorldEventLoad = () => {
  let d = originalData.value
  const allWorldEvents = new Set<string>()

  d.forEach(i => {
    if (i.worldEvent) {
      if (Array.isArray(i.worldEvent)) {
        i.worldEvent.forEach((event: any) => {
          const eventId = typeof event === 'string' ? event : event?.id;
          if (eventId) allWorldEvents.add(eventId);
        })
      } else {
        const eventId = typeof i.worldEvent === 'string' ? i.worldEvent : i.worldEvent?.id;
        if (eventId) allWorldEvents.add(eventId);
      }
    }
  })

  filterData.value.worldEventTags = [...allWorldEvents].sort()
}

/**
 * 初始筛选可选Set选项
 */
const onInitSetLoad = () => {
  let d = originalData.value
  const allSet = new Set<string>()

  d.forEach(i => {
    if (i.set) {
      allSet.add(i.set.id)
    }
  })

  filterData.value.setTags = [...allSet].sort()
}

/**
 * 初始筛选可选地点选项
 */
const onInitLocationLoad = () => {
  let d = originalData.value
  const allLocation = new Set<string>()

  d.forEach(i => {
    if (i.obtainable && Array.isArray(i.obtainable)) {
      i.obtainable.forEach(location => {
        if (location) {
          allLocation.add(location.id)
        }
      })
    }
  })

  filterData.value.locationTags = [...allLocation].sort()
}

/**
 * 更新URL查询参数
 */
const updateQueryParams = () => {
  const query: any = {};
  const keyQuery = buildKeyQuery();
  if (keyQuery != '') {
    query.key = keyQuery;
  }
  if (filterData.value.types.length > 0) {
    query.type = filterData.value.types.join(',')
  }
  if (filterData.value.categorys.length > 0) {
    query.category = filterData.value.categorys.join(',')
  }
  if (filterData.value.rarities.length > 0) {
    query.rarity = filterData.value.rarities.join(',')
  }
  if (filterData.value.tiers.length > 0) {
    query.tier = filterData.value.tiers.join(',')
  }
  if (filterData.value.seasons.length > 0) {
    query.season = filterData.value.seasons.join(',')
  }
  if (filterData.value.worldEvents.length > 0) {
    query.worldEvent = filterData.value.worldEvents.join(',')
  }
  if (filterData.value.locations.length > 0) {
    query.location = filterData.value.locations.join(',')
  }
  if (filterData.value.sets.length > 0) {
    query.set = filterData.value.sets.join(',')
  }
  if (filterData.value.sortField !== 'dateAdded') {
    query.sortField = filterData.value.sortField;
  }
  if (filterData.value.sortOrder !== 'desc') {
    query.sortOrder = filterData.value.sortOrder;
  }
  if (filterData.value.showUnobtainable !== 'no') {
    query.showUnobtainable = filterData.value.showUnobtainable;
  }
  if (filterData.value.hasLinked !== 'all') {
    query.linked = filterData.value.hasLinked;
  }

  router.replace({
    query: Object.keys(query).length > 0 ? query : undefined
  })
}

/**
 * 重置所有筛选条件
 */
const resetAllFilters = () => {
  filterData.value.types = [];
  filterData.value.categorys = [];
  filterData.value.rarities = [];
  filterData.value.tiers = [];
  filterData.value.seasons = [];
  filterData.value.worldEvents = [];
  filterData.value.locations = [];
  filterData.value.sets = [];
  filterData.value.sortField = 'dateAdded';
  filterData.value.sortOrder = 'desc';
  filterData.value.showUnobtainable = 'no';
  filterData.value.hasLinked = 'all';
  filterData.value.keyValue = '';
  filterData.value.inputWidgetKeyValue = '';
  filterData.value.excludeKeywords = [];
  filterData.value.advancedConditions = [];

  // 重置并装载第一页数据
  refreshInfiniteData()

  // 更新URL
  updateQueryParams()
}

/**
 * 加载数据
 * @param done
 */
const onLoad = ({done}: any) => {
  // 如果非无限滚动模式（例如处于搜索或激活了其他筛选），直接结束
  if (!isShouldShowInfiniteScroll.value) {
    done('empty')
    return
  }

  const allData = onProcessedData.value;
  const startIndex = (filterData.value.page - 1) * filterData.value.limit;
  const endIndex = startIndex + filterData.value.limit;

  // 确保不会超出数组范围
  if (startIndex >= allData.length) {
    done('empty')
    return;
  }

  const newData = allData.slice(startIndex, endIndex)
  data.value.push(...newData)
  filterData.value.page++;

  if (data.value.length >= allData.length) {
    done('empty')
  } else {
    done('ok')
  }
}

/**
 * 检索
 */
const onSearchItem = () => {
  const parsedKey = parseKeyQuery(filterData.value.inputWidgetKeyValue);
  filterData.value.keyValue = parsedKey.keywords.join(' ');
  filterData.value.inputWidgetKeyValue = parsedKey.keywords.join(' ');
  filterData.value.excludeKeywords = parsedKey.excludeKeywords;
  filterData.value.advancedConditions = parsedKey.conditions;

  // 搜索时重置分页数据
  if (filterData.value.keyValue || filterData.value.excludeKeywords.length > 0 || filterData.value.advancedConditions.length > 0) {
    data.value = []
  }

  updateQueryParams()
}

// 高级条件运算符与多语言标签键映射
const CONDITION_OPERATOR_I18N_KEYS: Record<string, string> = {
  ':': 'fuzzy',
  '=': 'exact',
  '!=': 'notEqual',
  '>': 'gt',
  '>=': 'gte',
  '<': 'lt',
  '<=': 'lte',
}

/**
 * 获取高级条件字段的展示名称
 * @param field 字段名
 */
const getConditionFieldLabel = (field: string) => {
  const key = `search.filters.${field}`
  return te(key) ? t(key) : field
}

/**
 * 获取高级条件运算符的展示名称
 * @param operator 运算符
 */
const getConditionOperatorLabel = (operator: string) => {
  const key = CONDITION_OPERATOR_I18N_KEYS[operator]
  return key ? t(`search.operatorLabels.${key}`) : operator
}

/**
 * 获取高级条件值的展示文本
 * @param condition 查询条件
 */
const getConditionValueLabel = (condition: SearchCondition) => {
  return Array.isArray(condition.value) ? condition.value.join(', ') : condition.value
}

/**
 * 移除指定高级查询条件并同步 URL
 * @param index 条件下标
 */
const onRemoveAdvancedCondition = (index: number) => {
  const nextConditions = [...filterData.value.advancedConditions]
  nextConditions.splice(index, 1)
  filterData.value.advancedConditions = nextConditions
  updateQueryParams()
}

/**
 * 移除指定排除关键词并同步 URL
 * @param index 关键词下标
 */
const onRemoveExcludeKeyword = (index: number) => {
  const nextKeywords = [...filterData.value.excludeKeywords]
  nextKeywords.splice(index, 1)
  filterData.value.excludeKeywords = nextKeywords
  updateQueryParams()
}

/**
 * 过滤物品 类型
 */
const onFilterItemType = (value) => {
  const cleaned = (Array.isArray(value) ? value : []).filter(
      (v: any) => typeof v === 'string' && !v.startsWith('__group__') && !v.startsWith('__divider__')
  );
  filterData.value.types = cleaned;
  updateQueryParams()
  // 类型筛选时重置分页数据
  if (cleaned.length > 0) {
    data.value = []
  }
}

/**
 * 过滤物品 类别
 */
const onFilterCategory = (value) => {
  filterData.value.categorys = value;
  updateQueryParams()
  // 类别筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 过滤物品 稀有度
 */
const onFilterRarity = (value) => {
  filterData.value.rarities = value;
  updateQueryParams()
  // 稀有度筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 过滤物品 tier
 */
const onFilterTier = (value) => {
  filterData.value.tiers = value;
  updateQueryParams()
  // tier筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 过滤赛季
 */
const onFilterSeason = (value) => {
  filterData.value.seasons = value;
  updateQueryParams()
  // 赛季筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 过滤世界事件
 */
const onFilterWorldEvent = (value) => {
  filterData.value.worldEvents = value;
  updateQueryParams()
  // 世界事件筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 过滤Set
 */
const onFilterSet = (value) => {
  filterData.value.sets = value;
  updateQueryParams()
  // set筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 过滤关联装饰/套装
 * @param value 关联筛选状态
 */
const onFilterLinked = (value: 'all' | 'yes' | 'no') => {
  filterData.value.hasLinked = value || 'all';
  updateQueryParams();
  if (filterData.value.hasLinked !== 'all') {
    data.value = [];
  }
};

/**
 * 过滤地点
 */
const onFilterLocation = (value) => {
  filterData.value.locations = value;
  updateQueryParams()
  // 地点筛选时重置分页数据
  if (value.length > 0) {
    data.value = []
  }
}

/**
 * 排序
 */
const onSort = (field: SortField, order: SortOrder) => {
  filterData.value.sortField = field;
  filterData.value.sortOrder = order;
  if (isShouldShowInfiniteScroll.value) {
    refreshInfiniteData()
  }
  updateQueryParams()
}

/**
 * 聚焦搜索输入框，需要先展开筛选菜单
 */
const onFocusSearch = () => {
  menuModel.value = true
  requestAnimationFrame(() => {
    searchInputRef.value?.focus?.()
  })
}

/**
 * 向上翻动一屏列表
 */
const onPrevPage = () => {
  window.scrollBy({top: -Math.round(window.innerHeight * 0.8), behavior: 'smooth'})
}

/**
 * 向下翻动一屏列表
 */
const onNextPage = () => {
  window.scrollBy({top: Math.round(window.innerHeight * 0.8), behavior: 'smooth'})
}

/**
 * 调整图标尺寸
 * @param delta 增减量，正数放大、负数缩小
 */
const onChangeIconSize = (delta: number) => {
  const current = appStore.iconSize?.size || 99
  const next = Math.max(89, Math.min(109, current + delta))
  if (next === current) return
  appStore.setIconSize({
    ...appStore.iconSize,
    size: next,
  })
}

/**
 * 兼容 Vuetify 不同版本 v-select item 插槽结构，提取原始项对象
 */
const unwrapSelectItem = (item: any): Record<string, any> => item?.raw ?? item ?? {};

/**
 * 计算大类下已选中的子类型数量
 */
const countSelectedInTypeGroup = (childValues: string[] = []): number => {
  const selectedSet = new Set(filterData.value.types);
  return childValues.filter(v => selectedSet.has(v)).length;
}

/**
 * 判断大类是否全部选中
 */
const isTypeGroupAllSelected = (childValues: string[] = []): boolean => {
  return childValues.length > 0 && countSelectedInTypeGroup(childValues) === childValues.length;
}

/**
 * 判断大类是否处于部分选中（半选）状态
 */
const isTypeGroupIndeterminate = (childValues: string[] = []): boolean => {
  const count = countSelectedInTypeGroup(childValues);
  return count > 0 && count < childValues.length;
}

/**
 * 切换整个大类的勾选状态，联动其下全部子类型
 */
const onToggleTypeGroup = (childValues: string[] = []) => {
  if (!childValues.length) return;
  const allSelected = isTypeGroupAllSelected(childValues);
  const childSet = new Set(childValues);
  if (allSelected) {
    filterData.value.types = filterData.value.types.filter(v => !childSet.has(v));
  } else {
    const merged = new Set([...filterData.value.types, ...childValues]);
    filterData.value.types = Array.from(merged);
  }
  onFilterItemType(filterData.value.types);
}

/**
 * 数字键切换对应序号的类型筛选
 * @param e 键盘事件
 */
const onNumberFilterKeydown = (e: KeyboardEvent) => {
  if (isEditableElement(e.target)) return
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const digit = parseInt(e.key, 10)
  if (!digit || digit < 1 || digit > 9) return

  const option = typeFilterAvailableOptions.value[digit - 1]
  if (!option) return

  e.preventDefault()
  const selected = filterData.value.types.includes(option.value)
  filterData.value.types = selected
      ? filterData.value.types.filter(value => value !== option.value)
      : [...filterData.value.types, option.value]
  onFilterItemType(filterData.value.types)
}

usePageHotkeys({
  codexFocusSearch: onFocusSearch,
  codexPrevPage: onPrevPage,
  codexNextPage: onNextPage,
  codexIconSizeUp: () => onChangeIconSize(1),
  codexIconSizeDown: () => onChangeIconSize(-1),
})

defineOptions({
  name: 'CodexViewData'
})
</script>

<template>
  <v-row align="center">
    <v-col cols="auto">
      <v-icon>mdi-format-list-bulleted-type</v-icon>
    </v-col>
    <v-col>
      <v-divider opacity=".2" thickness="2"></v-divider>
    </v-col>
    <v-col cols="auto" v-if="slots.action">
      <slot name="action"></slot>
    </v-col>
    <v-divider vertical v-if="slots.action" inset></v-divider>
    <v-col cols="auto">
      <div class="cursor-pointer d-flex align-center" @click="menuModel = true">
        <v-icon :color="hasActiveFilters ? 'amber' : undefined">
          {{ hasActiveFilters ? 'mdi-filter' : 'mdi-filter-outline' }}
        </v-icon>
        <v-icon>mdi-dots-vertical</v-icon>
      </div>
      <StandardDialog
          v-model="menuModel"
          :title="t('basic.filter')"
          :icon="hasActiveFilters ? 'mdi-filter' : 'mdi-filter-outline'"
          width="580"
          height="65vh"
          content-class="px-5"
          scrollable>
        <v-row>
              <v-col cols="12">
                <v-text-field :placeholder="t('basic.button.search')" hide-details
                              variant="filled"
                              density="comfortable"
                              clearable
                              ref="searchInputRef"
                              @keydown.enter="onSearchItem"
                              @click:clear="onSearchItem"
                              v-model="filterData.inputWidgetKeyValue">
                  <template v-slot:append-inner>
                    <v-btn @click="onSearchItem" icon variant="text" density="comfortable">
                      <v-icon icon="mdi-magnify"></v-icon>
                    </v-btn>
                  </template>
                </v-text-field>
              </v-col>
              <v-col cols="12" v-if="filterData.advancedConditions.length > 0 || filterData.excludeKeywords.length > 0">
                <div class="d-flex flex-wrap ga-2">
                  <v-chip
                      v-for="(condition, index) in filterData.advancedConditions"
                      :key="`condition-${index}`"
                      size="small"
                      closable
                      color="amber"
                      variant="tonal"
                      @click:close="onRemoveAdvancedCondition(index)">
                    <span class="font-weight-medium">{{ getConditionFieldLabel(condition.field) }}</span>
                    <span class="mx-1">{{ getConditionOperatorLabel(condition.operator) }}</span>
                    <span>{{ getConditionValueLabel(condition) }}</span>
                  </v-chip>
                  <v-chip
                      v-for="(keyword, index) in filterData.excludeKeywords"
                      :key="`exclude-${index}`"
                      size="small"
                      closable
                      color="error"
                      variant="tonal"
                      @click:close="onRemoveExcludeKeyword(index)">
                    -{{ keyword }}
                  </v-chip>
                </div>
              </v-col>
              <v-col cols="12">
                <div class="mb-2">{{ t('codex.filter.byType') }} ({{ typeFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterItemType"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.types"
                    :disabled="typeFilterAvailableOptions.length == 0"
                    :placeholder="t('codex.filter.byType')"
                    :counter="3"
                    :eager="false"
                    :glow="false"
                    :items="typeFilterDisplayItems"
                    hide-details
                    multiple
                    chips
                    clearable
                >
                  <template v-slot:item="{ item, props: itemProps }">
                    <div v-if="unwrapSelectItem(item).isDivider" class="mt-1"></div>
                    <v-list-item
                        v-else-if="unwrapSelectItem(item).isGroup"
                        density="compact"
                        class="type-group-header"
                        @click.stop.prevent="onToggleTypeGroup(unwrapSelectItem(item).childValues)">
                      <template v-slot:prepend>
                        <v-checkbox-btn
                            :model-value="isTypeGroupAllSelected(unwrapSelectItem(item).childValues)"
                            :indeterminate="isTypeGroupIndeterminate(unwrapSelectItem(item).childValues)"
                            color="amber"
                            @click.stop="onToggleTypeGroup(unwrapSelectItem(item).childValues)"></v-checkbox-btn>
                      </template>
                      <v-list-item-title class="d-flex ga-2 align-center">
                        {{ unwrapSelectItem(item).text }}
                        <v-divider/>
                      </v-list-item-title>
                      <template v-slot:append>
                        <span class="text-caption opacity-60">
                          {{ countSelectedInTypeGroup(unwrapSelectItem(item).childValues) }}/{{ unwrapSelectItem(item).childValues?.length || 0 }}
                        </span>
                      </template>
                    </v-list-item>
                    <v-list-item
                        v-else
                        v-bind="itemProps"
                        density="compact"
                        :class="{ 'pl-8': unwrapSelectItem(item).isChild }">
                      <template v-slot:prepend="{ isSelected }">
                        <v-checkbox-btn
                            :model-value="isSelected"
                            color="amber"></v-checkbox-btn>
                      </template>
                    </v-list-item>
                  </template>
                </v-select>
              </v-col>

              <v-col cols="12">
                <div class="mb-2">{{ t('codex.filter.byCategory') }} ({{ categoryFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterCategory"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.categorys"
                    :disabled="categoryFilterAvailableOptions.length == 0"
                    :placeholder="t('codex.filter.byCategory')"
                    :counter="3"
                    :eager="false"
                    :glow="false"
                    :items="categoryFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable
                ></v-select>
              </v-col>

              <v-col cols="6">
                <div class="mb-2">{{ t('codex.filter.byRarity') }} ({{ rarityFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterRarity"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.rarities"
                    :disabled="rarityFilterAvailableOptions.length == 0"
                    :placeholder="t('codex.filter.byRarity')"
                    :counter="3"
                    :eager="false"
                    :glow="false"
                    :items="rarityFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable>
                  <template v-slot:item="{ item, props }">
                    <v-list-item
                        v-bind="props"
                        :style="`color: ${rarityColorConfig[item.value]}`">
                      <template v-slot:prepend>
                        <v-checkbox
                            class="pa-0 ma-0"
                            density="compact"
                            hide-spin-buttons
                            hide-details
                            :model-value="filterData.rarities.includes(item.value)"
                            @click.stop
                        ></v-checkbox>
                      </template>
                    </v-list-item>
                  </template>

                  <template v-slot:selection="{ item, index }">
                    <v-chip
                        v-if="index < 2"
                        :style="`color: ${rarityColorConfig[item.value]}; border-color: ${rarityColorConfig[item.value]}`"
                        variant="outlined"
                        size="small">
                      {{ (item as any).title }}
                    </v-chip>
                    <span
                        v-if="index === 2"
                        class="text-grey text-caption">
                      +{{ filterData.rarities.length - 2 }} more
                    </span>
                  </template>

                  <template v-slot:chip="{ item }">
                    <v-chip
                        :style="`color: ${rarityColorConfig[item.value]}; border-color: ${rarityColorConfig[item.value]}`"
                        variant="tonal"
                        size="small">
                      {{ (item as any).title }}
                    </v-chip>
                  </template>
                </v-select>
              </v-col>

              <v-col cols="6">
                <div class="mb-2">{{ t('codex.filter.byTier') }} ({{ tierFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterTier"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.tiers"
                    :disabled="tierFilterAvailableOptions.length == 0"
                    :placeholder="t('codex.filter.byTier')"
                    :counter="3"
                    :eager="false"
                    :glow="false"
                    :items="tierFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable
                ></v-select>
              </v-col>

              <v-col cols="6">
                <div class="mb-2">{{ t('codex.filter.bySeason') }} ({{ seasonFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterSeason"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.seasons"
                    :disabled="seasonFilterAvailableOptions.length <= 0"
                    :placeholder="t('codex.filter.bySeason')"
                    :counter="3"
                    :eager="false"
                    :glow="false"
                    :items="seasonFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable
                ></v-select>
              </v-col>

              <!-- 世界事件筛选 -->
              <v-col cols="6">
                <div class="mb-2">{{ t('codex.filter.byWorldEvent') }} ({{ worldEventFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterWorldEvent"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.worldEvents"
                    :disabled="worldEventFilterAvailableOptions.length <= 0"
                    :placeholder="t('codex.filter.byWorldEvent')"
                    :counter="3"
                    :eager="false"
                    :glow="false"
                    :items="worldEventFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable
                ></v-select>
              </v-col>

              <v-col cols="6" v-if="isFilterSet">
                <div class="mb-2">{{ t('codex.filter.bySet') }} ({{ setFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterSet"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.sets"
                    :disabled="setFilterAvailableOptions.length <= 0"
                    :placeholder="t('codex.filter.bySet')"
                    :counter="3"
                    :eager="true"
                    :glow="false"
                    :items="setFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable>
                  <template v-slot:item="{props, item}">
                    <v-list-item v-bind="props">
                      <template v-slot:prepend>
                        <v-checkbox
                            class="pa-0 ma-0"
                            density="compact"
                            hide-spin-buttons
                            hide-details
                            :model-value="filterData.sets.includes(item.value)"
                            @click.stop
                        ></v-checkbox>
                      </template>
                      <template v-slot:append>
                        <ItemSlotBase size="30px" :padding="0">
                          <SetIconWidget :id="((item as any).raw ?? item).value" :is-open-detail="false" :is-show-tooltip="false" :is-show-open-detail="false"></SetIconWidget>
                        </ItemSlotBase>
                      </template>
                      <template v-slot:title>
                        {{ (item as any).title || item.value }}
                      </template>
                    </v-list-item>
                  </template>
                </v-select>
              </v-col>

              <v-col cols="6" v-if="isFilterLinked">
                <div class="mb-2">{{ t('codex.filter.byLinked.label') }}</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterLinked"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.hasLinked"
                    :items="[
                      { value: 'all', text: t('codex.filter.byLinked.all') },
                      { value: 'yes', text: t('codex.filter.byLinked.yes') },
                      { value: 'no', text: t('codex.filter.byLinked.no') }
                    ]"
                    hide-details></v-select>
              </v-col>

              <v-col cols="6" v-if="isFilterLocation">
                <div class="mb-2">{{ t('codex.filter.byLocation') }} ({{ locationFilterAvailableOptions.length || 0 }})</div>
                <v-select
                    variant="filled"
                    @update:model-value="onFilterLocation"
                    item-value="value"
                    item-title="text"
                    density="comfortable"
                    v-model="filterData.locations"
                    :disabled="locationFilterAvailableOptions.length <= 0"
                    :placeholder="t('codex.filter.byLocation')"
                    :counter="3"
                    :eager="true"
                    :glow="false"
                    :items="locationFilterAvailableOptions"
                    hide-details
                    multiple
                    chips
                    clearable></v-select>
              </v-col>
              <v-col cols="12">
                <div class="mb-2">{{ t('codex.filter.sortBy') }}</div>
                <v-row>
                  <v-col cols="6">
                    <v-select
                        variant="filled"
                        @update:model-value="onSort(filterData.sortField, filterData.sortOrder)"
                        item-value="value"
                        item-title="text"
                        density="comfortable"
                        v-model="filterData.sortField"
                        :items="[
                          { value: 'dateAdded', text: t('codex.filter.dateAdded') },
                          { value: 'lastUpdated', text: t('codex.filter.lastUpdated') }
                        ]"
                        hide-details
                    ></v-select>
                  </v-col>
                  <v-col cols="6">
                    <v-select
                        variant="filled"
                        @update:model-value="onSort(filterData.sortField, filterData.sortOrder)"
                        item-value="value"
                        item-title="text"
                        density="comfortable"
                        v-model="filterData.sortOrder"
                        :items="[
                          { value: 'desc', text: t('codex.filter.descending') },
                          { value: 'asc', text: t('codex.filter.ascending') }
                        ]"
                        hide-details
                    ></v-select>
                  </v-col>
                </v-row>

                <v-row>
                  <v-col cols="6">
                    <v-select
                        variant="filled"
                        item-value="value"
                        item-title="text"
                        density="comfortable"
                        v-model="filterData.showUnobtainable"
                        @update:model-value="updateQueryParams"
                        :items="[
                          { value: 'no', text: t('codex.filter.showUnobtainable.no') },
                          { value: 'yes', text: t('codex.filter.showUnobtainable.yes') }
                        ]"
                        hide-details
                        :label="t('codex.filter.showUnobtainable.label')"
                        persistent-hint
                    ></v-select>
                  </v-col>
                </v-row>
              </v-col>
        </v-row>
        <template #actions>
          <v-btn
              @click="resetAllFilters"
              variant="outlined"
              color="error"
              :disabled="!hasActiveFilters"
              prepend-icon="mdi-refresh">
            {{ t('basic.button.reset') }}
          </v-btn>
          <v-spacer></v-spacer>
          <v-btn variant="tonal" @click="menuModel = false">
            {{ t('common.close') }}
          </v-btn>
        </template>
      </StandardDialog>
    </v-col>
  </v-row>

  <template v-if="exceedingItemsCount > 0">
    <v-alert class="w-100 mb-5" type="warning" variant="tonal">
      {{ t('codex.ships.searchCountOverflowTip', {maximumSearchCount, exceedingItemsCount}) }}
    </v-alert>
  </template>

  <v-infinite-scroll class="mt-3" @load="onLoad">
    <template v-if="isShouldShowInfiniteScroll">
      <v-row class="list" no-gutters :style="`--grid-min-width: ${gridMinWidth}px`">
        <v-card v-for="i in data" :key="i._mapKey || i._skillKey || i.id" :width="size" variant="text">
          <div class="position-relative d-flex justify-center">
            <ItemSlotBase
                class="position-relative"
                :size="`${baseSize}px`"
                :id="i.id"
                :collect-id="i.id"
                :collect-type="collectKinds[i._typeStringName]">
              <ShipIconWidget :id="i.id" v-if="i._typeStringName == 'Ship'"></ShipIconWidget>
              <ItemIconWidget :id="i.id" v-if="i._typeStringName == 'Item'"></ItemIconWidget>
              <CommoditieIconWidget :id="i.id" v-if="i._typeStringName == 'Commodity'"></CommoditieIconWidget>
              <MaterialIconWidget :id="i.id" v-if="i._typeStringName == 'Material'"></MaterialIconWidget>
              <CosmeticIconWidget :id="i.id" v-if="i._typeStringName == 'Cosmetic'"></CosmeticIconWidget>
              <SetIconWidget :id="i.id" v-if="i._typeStringName == 'Set'"></SetIconWidget>
              <UltimateIconWidget :id="i.id" v-if="i._typeStringName == 'Ultimate'"></UltimateIconWidget>
              <ModIconWidget :id="i.id" v-if="i._typeStringName == 'Modification'"></ModIconWidget>

              <TreasureMapIconWidget :id="i.id" v-if="i._typeStringName == 'TreasureMap'"></TreasureMapIconWidget>
              <MapLocationIconWidget :id="i._mapKey || i.id" :data="i" v-if="i._typeStringName == 'MapLocation'"></MapLocationIconWidget>
              <NpcIconWidget :data="i" v-if="i._typeStringName == 'Npc'"></NpcIconWidget>
              <EnemiesIconWidget :data="i" v-if="i._typeStringName == 'Enemy'"></EnemiesIconWidget>
              <EmpireSkillIconWidget :id="i.id" :skill-key="i._skillKey" v-if="i._typeStringName == 'EmpireSkill'"></EmpireSkillIconWidget>
              <MasteryIconWidget :id="i.id" :name="i.skill" :category="i.category" :with-background="true" v-if="i._typeStringName == 'Mastery'"></MasteryIconWidget>
              <QuestIconWidget :id="i.id" v-if="i._typeStringName == 'Questlog'"></QuestIconWidget>
            </ItemSlotBase>

            <div v-if="i.set && i.set.id && isFilterSet" class="position-absolute subordinate-data">
              <ItemSlotBase size="50px" :padding="0" :margin="0">
                <SetIconWidget :id="i.set.id"></SetIconWidget>
              </ItemSlotBase>
            </div>
          </div>
          <div class="text-center singe-line w-100">
            <ShipName :id="i.id" v-if="i._typeStringName == 'Ship'"></ShipName>
            <ItemNameRarity :id="i.id" v-if="i._typeStringName == 'Item'">
              <ItemName :data="i"></ItemName>
            </ItemNameRarity>
            <CommoditieName :id="i.id" v-if="i._typeStringName == 'Commodity'"></CommoditieName>
            <MaterialNameRarity :id="i.id" v-if="i._typeStringName == 'Material'">
              <MaterialName :id="i.id"></MaterialName>
            </MaterialNameRarity>
            <CosmeticName :id="i.id" v-if="i._typeStringName == 'Cosmetic'"></CosmeticName>
            <SetName :id="i.id" v-if="i._typeStringName == 'Set'"></SetName>
            <UltimateName :id="i.id" v-if="i._typeStringName == 'Ultimate'"></UltimateName>
            <ModName :id="i.id" v-if="i._typeStringName == 'Modification'" :grade="i.grade"></ModName>

            <TreasureMapName :data="i" v-if="i._typeStringName == 'TreasureMap'"></TreasureMapName>
            <MapLocationName :id="i.id" v-if="i._typeStringName == 'MapLocation'"></MapLocationName>
            <NpcName :data="i" v-if="i._typeStringName == 'Npc'"></NpcName>
            <EnemiesName :id="i.id" v-if="i._typeStringName == 'Enemy'"></EnemiesName>
            <EmpireSkillName :id="i.id" v-if="i._typeStringName == 'EmpireSkill'"></EmpireSkillName>
            <MasteryName :id="i.id" v-if="i._typeStringName == 'Mastery'"></MasteryName>
            <QuestName :id="i.id" v-if="i._typeStringName == 'Questlog'"></QuestName>
          </div>
        </v-card>
      </v-row>
    </template>
    <template v-else>
      <!-- 搜索或筛选时的显示 S -->
      <v-row class="list" no-gutters :style="`--grid-min-width: ${gridMinWidth}px`">
        <v-card v-for="i in onProcessedData" :key="i._mapKey || i._skillKey || i.id" :width="size" variant="text">
          <div class="position-relative d-flex justify-center">
            <ItemSlotBase class="position-relative"
                          :size="`${baseSize}px`"
                          :id="i.id"
                          :collect-id="i.id"
                          :collect-type="collectKinds[i._typeStringName]">
              <ShipIconWidget :id="i.id" v-if="i._typeStringName == 'Ship'"></ShipIconWidget>
              <ItemIconWidget :id="i.id" v-if="i._typeStringName == 'Item'"></ItemIconWidget>
              <CommoditieIconWidget :id="i.id" v-if="i._typeStringName == 'Commodity'"></CommoditieIconWidget>
              <MaterialIconWidget :id="i.id" v-if="i._typeStringName == 'Material'"></MaterialIconWidget>
              <CosmeticIconWidget :id="i.id" v-if="i._typeStringName == 'Cosmetic'"></CosmeticIconWidget>
              <SetIconWidget :id="i.id" v-if="i._typeStringName == 'Set'"></SetIconWidget>
              <UltimateIconWidget :id="i.id" v-if="i._typeStringName == 'Ultimate'"></UltimateIconWidget>
              <ModIconWidget :id="i.id" v-if="i._typeStringName == 'Modification'"></ModIconWidget>

              <TreasureMapIconWidget :id="i.id" v-if="i._typeStringName == 'TreasureMap'"></TreasureMapIconWidget>
              <MapLocationIconWidget :id="i._mapKey || i.id" :data="i" v-if="i._typeStringName == 'MapLocation'"></MapLocationIconWidget>
              <NpcIconWidget :data="i" v-if="i._typeStringName == 'Npc'"></NpcIconWidget>
              <EnemiesIconWidget :data="i" v-if="i._typeStringName == 'Enemy'"></EnemiesIconWidget>
              <EmpireSkillIconWidget :id="i.id" :skill-key="i._skillKey" v-if="i._typeStringName == 'EmpireSkill'"></EmpireSkillIconWidget>
              <MasteryIconWidget :id="i.id" :name="i.id" :category="i.category" :with-background="true" v-if="i._typeStringName == 'Mastery'"></MasteryIconWidget>
              <QuestIconWidget :id="i.id" v-if="i._typeStringName == 'Questlog'"></QuestIconWidget>
            </ItemSlotBase>

            <div v-if="i.set && i.set.id && isFilterSet" class="position-absolute subordinate-data">
              <ItemSlotBase size="40px" :padding="0">
                <SetIconWidget :id="i.set.id"></SetIconWidget>
              </ItemSlotBase>
            </div>
          </div>
          <div class="text-center singe-line w-100">
            <ShipName :id="i.id" v-if="i._typeStringName == 'Ship'"></ShipName>
            <ItemNameRarity :id="i.id" v-if="i._typeStringName == 'Item'">
              <ItemName :data="i"></ItemName>
            </ItemNameRarity>
            <CommoditieName :id="i.id" v-if="i._typeStringName == 'Commodity'"></CommoditieName>
            <MaterialNameRarity :id="i.id" v-if="i._typeStringName == 'Material'">
              <MaterialName :id="i.id"></MaterialName>
            </MaterialNameRarity>
            <CosmeticName :id="i.id" v-if="i._typeStringName == 'Cosmetic'"></CosmeticName>
            <SetName :id="i.id" v-if="i._typeStringName == 'Set'"></SetName>
            <UltimateName :id="i.id" v-if="i._typeStringName == 'Ultimate'"></UltimateName>
            <ModName :id="i.id" v-if="i._typeStringName == 'Modification'" :grade="i.grade"></ModName>

            <TreasureMapName :data="i" v-if="i._typeStringName == 'TreasureMap'"></TreasureMapName>
            <MapLocationName :id="i.id" v-if="i._typeStringName == 'MapLocation'"></MapLocationName>
            <NpcName :data="i" v-if="i._typeStringName == 'Npc'"></NpcName>
            <EnemiesName :id="i.id" v-if="i._typeStringName == 'Enemy'"></EnemiesName>
            <EmpireSkillName :id="i.id" v-if="i._typeStringName == 'EmpireSkill'"></EmpireSkillName>
            <MasteryName :id="i.id" v-if="i._typeStringName == 'Mastery'"></MasteryName>
            <QuestName :id="i.id" v-if="i._typeStringName == 'Questlog'"></QuestName>
          </div>
        </v-card>
      </v-row>
      <!-- 搜索或筛选时的显示 E -->
    </template>

    <template v-slot:empty></template>
    <template v-slot:loading>
      <v-btn density="comfortable" class="my-8" icon>
        <Loading :size="50"></Loading>
      </v-btn>
    </template>
    <template v-slot:load-more="{ props }">
      <v-btn
          icon="mdi-refresh"
          size="small"
          variant="text"
          v-bind="props"
      ></v-btn>
    </template>
  </v-infinite-scroll>

  <!-- 空状态显示 S -->
  <template v-if="(isShouldShowInfiniteScroll && data.length <= 0) || (!isShouldShowInfiniteScroll && onProcessedData.length <= 0)">
    <div class="w-100 mt-4">
      <EmptyView></EmptyView>
    </div>
  </template>
  <!-- 空状态显示 E -->
</template>

<style scoped lang="less">
.list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(var(--grid-min-width, 99px), 1fr));
  gap: inherit;

  .subordinate-data {
    width: auto;
    height: auto;
    right: 0px;
    bottom: 0px;
  }
}

@media (max-width: 480px) {
  .list {
    grid-template-columns: repeat(auto-fill, minmax(var(--grid-min-width, 99px), 1fr));
    gap: 1px;
    justify-items: center;

    :deep(.v-card) {
      width: 100% !important;
    }
  }
}

@media (max-width: 390px) {
  .list {
    grid-template-columns: repeat(auto-fill, minmax(var(--grid-min-width, 80px), 1fr));
    gap: 1px;
    justify-items: center;
  }
}
</style>

<style lang="less">
.v-infinite-scroll__side {
  padding: 0 !important;
}
</style>
