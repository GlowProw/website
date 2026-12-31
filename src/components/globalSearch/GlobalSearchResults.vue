<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'

import {AdvancedQueryParser} from '@/assets/sripts/advanced_query_parser'

import AffixBoxHasTitleView from '@/components/AffixBoxHasTitleView.vue'
import CommoditieIconWidget from '@/components/snbWidget/commoditieIconWidget.vue'
import CommoditieName from '@/components/snbWidget/commoditieName.vue'
import CosmeticIconWidget from '@/components/snbWidget/cosmeticIconWidget.vue'
import CosmeticName from '@/components/snbWidget/cosmeticName.vue'
import EnemiesIconWidget from '@/components/snbWidget/enemiesIconWidget.vue'
import EnemiesName from '@/components/snbWidget/enemiesName.vue'
import ItemIconWidget from '@/components/snbWidget/itemIconWidget.vue'
import ItemName from '@/components/snbWidget/itemName.vue'
import ItemSlotBase from '@/components/snbWidget/ItemSlotBase.vue'
import MapLocationIconWidget from '@/components/snbWidget/mapLocationIconWidget.vue'
import MapLocationName from '@/components/snbWidget/mapLocationName.vue'
import MasteryIconWidget from '@/components/snbWidget/masteryIconWidget.vue'
import MasteryName from '@/components/snbWidget/masteryName.vue'
import MaterialIconWidget from '@/components/snbWidget/materialIconWidget.vue'
import MaterialName from '@/components/snbWidget/materialName.vue'
import ModIconWidget from '@/components/snbWidget/modIconWidget.vue'
import ModName from '@/components/snbWidget/modName.vue'
import SetIconWidget from '@/components/snbWidget/setIconWidget.vue'
import SetName from '@/components/snbWidget/setName.vue'
import ShipIconWidget from '@/components/snbWidget/shipIconWidget.vue'
import ShipName from '@/components/snbWidget/shipName.vue'
import UltimateIconWidget from '@/components/snbWidget/ultimateIconWidget.vue'
import UltimateName from '@/components/snbWidget/ultimateName.vue'

import {buildCodexListQueryParams} from './codexListQuery'
import {TYPE_TO_I18N_KEY, TYPE_TO_LIST_PATH} from './searchMeta'

const props = withDefaults(defineProps<{
  /**
   * 按类型分组后的搜索结果
   */
  searchResult?: Record<string, any[]>
  /**
   * 当前选中的类型标签
   */
  selectedType?: string
  /**
   * 键盘导航选中的结果下标
   */
  selectedResultIndex?: number
  /**
   * 当前已执行的查询文本
   */
  searchQuery?: string
}>(), {
  searchResult: () => ({}),
  selectedType: 'all',
  selectedResultIndex: -1,
  searchQuery: '',
})

const emit = defineEmits<{
  (e: 'update:selectedType', value: string): void
  (e: 'open-item', item: any, type: string): void
  (e: 'close'): void
}>()

const {t, locale} = useI18n()

// 当前选中分类的双向绑定
const selectedTypeModel = computed({
  get: () => props.selectedType,
  set: (value: string) => emit('update:selectedType', value),
})

// 是否存在任意分组结果
const hasResults = computed(() => Object.keys(props.searchResult || {}).length > 0)

// 查询文本中是否存在有效关键词或有效条件（无效条件被跳过时不显示无结果提示）
const hasValidQuery = computed(() => {
  if (!props.searchQuery) return false
  const parsed = AdvancedQueryParser.parse(props.searchQuery)
  return parsed.keywords.length > 0 || parsed.conditions.length > 0
})

/**
 * 分组内实际展示的列表项（全部标签下每组最多展示 30 条，避免上千条节点拖慢输入渲染）
 * @param items 当前分组结果
 */
const getGroupDisplayItems = (items: any[]): any[] => {
  if (!Array.isArray(items)) return []
  return props.selectedType === 'all' ? items.slice(0, 30) : items
}

/**
 * 计算某个类型分组在扁平结果中的起始下标
 * @param type 结果类型
 */
const resultIndexOffset = (type: string): number => {
  let offset = 0
  for (const [currentType, items] of Object.entries(props.searchResult as Record<string, any[]>)) {
    if (props.selectedType !== 'all' && props.selectedType !== String(currentType)) continue
    if (String(currentType) === type) return offset
    offset += getGroupDisplayItems(items).length
  }
  return offset
}

/**
 * 获取类型的展示名称
 * @param type 搜索类型
 */
const getTypeLabel = (type: string) => t(TYPE_TO_I18N_KEY[String(type)] || `codex.${type}s.title`)

/**
 * 构建跳转到 codex 列表页的链接，将高级查询转换为对应筛选参数
 * @param type 搜索类型
 */
const getMoreLink = (type: string) => ({
  path: TYPE_TO_LIST_PATH[String(type)] || `/codex/${type}s`,
  query: buildCodexListQueryParams(props.searchQuery || ''),
})
</script>

<template>
  <!-- 搜索结果标签页 S -->
  <v-tabs
      v-if="hasResults"
      v-memo="[searchResult, selectedType, locale]"
      v-model="selectedTypeModel"
      color="var(--main-color)"
      align-tabs="start"
      class="ml-13"
      density="comfortable">
    <v-tab value="all">{{ t('search.all') }} ({{ Object.values(searchResult).flat().length }})</v-tab>
    <template v-for="(items, type) in searchResult" :key="type">
      <v-tab :value="type" v-if="items.length > 0">
        {{ getTypeLabel(String(type)) }} ({{ items.length }})
      </v-tab>
    </template>
  </v-tabs>
  <!-- 搜索结果标签页 E -->

  <!-- 搜索结果列表 S -->
  <div v-if="hasResults" class="search-results-container">
    <template v-for="(items, type) in searchResult" :key="type">
      <template v-if="selectedType === 'all' || selectedType === String(type)">
        <AffixBoxHasTitleView
            v-memo="[items, selectedType, selectedResultIndex, searchQuery, locale]"
            class="mb-6"
            :offset-top="0">
          <v-list class="elevation-1 px-2" rounded="lg">
            <v-list-item
                v-for="(i, index) in getGroupDisplayItems(items)"
                rounded="lg"
                :key="i.id || index"
                class="pl-1 pr-2"
                :class="{'global-search-results-item--selected': resultIndexOffset(String(type)) + index === selectedResultIndex}"
                @click="emit('open-item', i, String(type))"
                three-line>
              <template v-slot:prepend>
                <ItemSlotBase size="50px" :padding="0" class="mr-2">
                  <template v-if="String(type)=='route'">
                    <v-icon icon="mdi-compass-outline" size="30"></v-icon>
                  </template>
                  <template v-if="String(type)=='item'">
                    <ItemIconWidget :id="i.id"></ItemIconWidget>
                  </template>
                  <template v-if="String(type)=='ship'">
                    <ShipIconWidget :id="i.id"></ShipIconWidget>
                  </template>
                  <template v-if="String(type)=='commodity' || String(type)=='commoditie'">
                    <CommoditieIconWidget :id="i.id"></CommoditieIconWidget>
                  </template>
                  <template v-else-if="String(type)=='material'">
                    <MaterialIconWidget :id="i.id"></MaterialIconWidget>
                  </template>
                  <template v-else-if="String(type)=='modification'">
                    <ModIconWidget :id="i.id"></ModIconWidget>
                  </template>
                  <template v-else-if="String(type)=='cosmetic'">
                    <CosmeticIconWidget :id="i.id"></CosmeticIconWidget>
                  </template>
                  <template v-else-if="String(type)=='ultimate'">
                    <UltimateIconWidget :id="i.id"></UltimateIconWidget>
                  </template>
                  <template v-else-if="String(type)=='mapLocation'">
                    <MapLocationIconWidget :id="i.id"></MapLocationIconWidget>
                  </template>
                  <template v-else-if="String(type)=='set' || String(type)=='sets'">
                    <SetIconWidget :id="i.id"></SetIconWidget>
                  </template>
                  <template v-else-if="String(type)=='mastery' || String(type)=='masterys'">
                    <MasteryIconWidget :id="i.id"></MasteryIconWidget>
                  </template>
                  <template v-else-if="String(type)=='enemy'">
                    <EnemiesIconWidget :id="i.id"></EnemiesIconWidget>
                  </template>
                </ItemSlotBase>
              </template>
              <v-list-item-title class="font-weight-medium d-flex align-center">
                <template v-if="String(type)=='route'">
                  <span>{{ i.name }}</span>
                </template>
                <template v-if="String(type)=='item'">
                  <ItemName :id="i.id"></ItemName>
                </template>
                <template v-if="String(type)=='ship'">
                  <ShipName :id="i.id"></ShipName>
                </template>
                <template v-if="String(type)=='commodity' || String(type)=='commoditie'">
                  <CommoditieName :id="i.id"></CommoditieName>
                </template>
                <template v-else-if="String(type)=='material'">
                  <MaterialName :id="i.id"></MaterialName>
                </template>
                <template v-else-if="String(type)=='modification'">
                  <ModName :id="i.id" :grade="i.grade"></ModName>
                </template>
                <template v-else-if="String(type)=='cosmetic'">
                  <CosmeticName :id="i.id"></CosmeticName>
                </template>
                <template v-else-if="String(type)=='ultimate'">
                  <UltimateName :id="i.id"></UltimateName>
                </template>
                <template v-else-if="String(type)=='mapLocation'">
                  <MapLocationName :id="i.id"></MapLocationName>
                </template>
                <template v-else-if="String(type)=='set' || String(type)=='sets'">
                  <SetName :id="i.id"></SetName>
                </template>
                <template v-else-if="String(type)=='mastery' || String(type)=='masterys'">
                  <MasteryName :id="i.id"></MasteryName>
                </template>
                <template v-else-if="String(type)=='enemy'">
                  <EnemiesName :id="i.id"></EnemiesName>
                </template>
              </v-list-item-title>
              <v-list-item-subtitle>
                {{ String(type) === 'route' ? i.path : (i.key ? `${i.key} · ${i.id}` : i.id) }}
              </v-list-item-subtitle>

              <template v-slot:append>
                <v-icon icon="mdi-arrow-right"></v-icon>
              </template>
            </v-list-item>
          </v-list>

          <template v-slot:title>
            {{ getTypeLabel(String(type)) }} ({{ items.length }})
            
            <router-link v-if="String(type) !== 'route'" class="mt-5 text-caption" :to="getMoreLink(String(type))" variant="text" @click="emit('close')">
              {{ t('codex.more') }}
            </router-link>
          </template>
        </AffixBoxHasTitleView>
      </template>
    </template>
  </div>
  <!-- 搜索结果列表 E -->

  <!-- 无结果提示 S -->
  <div v-else-if="hasValidQuery" class="text-center text-grey py-8">
    {{ t('search.noResults') }}
  </div>
  <!-- 无结果提示 E -->
</template>

<style scoped lang="less">
.global-search-results-item {
  &--selected {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: -2px;
    border-radius: 4px;
  }
}
</style>
