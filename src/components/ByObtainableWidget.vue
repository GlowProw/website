<script setup lang="ts">

import {Commodity, Cosmetic, Cosmetics, Item, Items, MapLocation, MapLocations, Material, Npc, TreasureMap} from "glow-prow-data";
import {computed, useSlots} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {useI18nUtils} from "@/assets/sripts/i18n_util";

import EmptyView from "@/components/EmptyView.vue";
import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemName from "@/components/snbWidget/itemName.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MapLocationNameWidget from "@/components/snbWidget/mapLocationName.vue";

const props = withDefaults(
        defineProps<{ data: Item | Material | Commodity | Cosmetic | TreasureMap, byType: string, isWidget?: boolean }>(),
        {
          byType: '',
          isWidget: false
        }
    ),
    {tm} = useI18n(),
    {asString, sanitizeString} = useI18nUtils(),
    slots = useSlots(),
    items = Items,
    cosmetics = Cosmetics,
    route = useRoute()

/**
 * 判断当前是否处于 widget 展示模式（显式 isWidget 属性或带/不带语言前缀的 /widgets/ 路由）
 */
const isWidgetMode = computed(() =>
    Boolean(props.isWidget) || /^(\/[^/]+)?\/widgets(\/|$)/.test(route.path)
)

let obtainable = computed(() => {
      return filterByObtainable(props.data)
    }),
    seasonI18nMap = computed(() => {
      const map = (tm as any)('snb.seasons') || {}
      const res: Record<string, string> = {}
      for (const [k, v] of Object.entries(map)) {
        res[k] = typeof v === 'object' && v !== null ? ((v as any).name || (v as any).fullName || '') : (v as string)
      }
      return res
    }),
    i18nAdditionalAttr = computed(() => {
      return {
        ...(seasonI18nMap.value as any)
      } as any
    })

/**
 * 字符串类型的关联项：能匹配到地图地点时按地点处理（可跳转），否则当作未知类型
 * @param id
 */
const toUnknownOrLocation = (id: string) => {
  if (MapLocations[id as keyof typeof MapLocations]) {
    return {
      id,
      type: 'MapLocation',
      to: `/map/view?key=${id}`,
    }
  }

  return {
    id,
    type: 'Unknown',
  }
}

/**
 * 处理数据
 * @param d
 */
const filterByObtainable = (d: Item | Material | Cosmetic | Npc | TreasureMap | MapLocation | null | undefined | any): any[] => {
  // 返回检查
  if (!d?.id) return [];

  const obtainable: any | any[] = d?.obtainable || d?.location || [];

  // 物品
  if (obtainable && obtainable._typeStringName == 'Item') {
    return [{
      id: obtainable.id,
      type: obtainable._typeStringName,
      to: `/codex/item/${obtainable.id}`,
    }];
  }

  // 地点
  else if (obtainable && obtainable._typeStringName == 'MapLocation') {
    return [{
      id: obtainable.id,
      type: obtainable._typeStringName,
      to: `/map/view?key=${obtainable.id}`,
    }];
  }

  // 兜底方案: 处理字符串类型的 obtainable
  else if (typeof obtainable === 'string') {
    return [toUnknownOrLocation(obtainable)];
  }

  // 处理数组类型的 obtainable
  if (Array.isArray(obtainable)) {
    return obtainable.flat().reduce<any[]>((acc, element) => {
      // 物品
      if (element && element._typeStringName == 'Item') {
        const item = items[element.id];

        if (item) {
          acc.push({
            id: element.id,
            type: element._typeStringName,
            to: `/codex/item/${element.id}`,
          })
        }
      }
      // 化妆品
      else if (element && element._typeStringName == 'Cosmetics') {
        const cosmetic = cosmetics[element.id];

        if (cosmetic) {
          acc.push({
            id: element.id,
            type: element._typeStringName,
            to: `/codex/commoditie/${element.id}`,
          })
        }
      }
      // 地点
      else if (element && element._typeStringName == 'MapLocation') {
        acc.push({
          id: element.id,
          type: element._typeStringName,
          to: `/map/view?key=${element.id}`,
        });
      }
      // 兜底
      else if (typeof element === 'string') {
        acc.push(toUnknownOrLocation(element))
      }

      return acc;
    }, [])
  }

  return [];
};

// 特殊位置类型与网站地图分类映射
const specialLocationMap: Record<string, string> = {
  anyoneDen: 'den',
  anyoneOutpost: 'outpost',
}

/**
 * 判断是否为特殊地点类型标识
 * @param id
 */
const isSpecialLocation = (id?: string): boolean => {
  if (!id) return false
  return id in specialLocationMap || id === 'anyoneDen' || id === 'anyoneOutpost'
}

/**
 * 获取特殊地点类型的网站翻译文本
 * @param id
 */
const getSpecialLocationText = (id: string): string => {
  const categoryKey = specialLocationMap[id] || (id.startsWith('anyone') ? id.replace('anyone', '').toLowerCase() : id)
  return asString([
    `map.types.${id}.name`,
    `map.types.${categoryKey}.name`,
    `codex.location.${id}`,
    `map.types.${id}`,
    `map.types.${categoryKey}`,
  ], {
    variable: i18nAdditionalAttr.value,
    backRawKey: false
  }) || categoryKey
}

/**
 * 获取文本
 * @param o
 */
const getChipText = (o: any) => {
  if (!o?.id) return ''

  if (isSpecialLocation(o.id)) {
    return getSpecialLocationText(o.id)
  }

  return asString([
    `snb.items.${o.id}.name`,
    `snb.items.${sanitizeString(o.id).cleaned}.name`,
    `snb.mapLocations.${o.id}.name`,
    `snb.locations.${o.id}`,
    `map.types.${o.id}.name`,
  ], {
    variable: i18nAdditionalAttr.value,
    backRawKey: true
  })
}

defineOptions({
  name: "ObtainableWidget"
})
</script>

<template>
  <p class="text-no-wrap font-weight-bold mb-2 mt-2" v-if="slots.default">
    <slot></slot>
  </p>
  <v-chip-group :column="true" class="obtainable-chip-group">
    <v-chip v-for="(o,oIndex) in obtainable"
            :class="['mb-1 mr-1 py-2', { 'obtainable-chip--multiline': isWidgetMode }]"
            exact
            :pill="!isWidgetMode"
            replace
            target="_blank"
            :key="oIndex"
            :to="o.to">
      <v-tooltip content-class="pa-0">
        <template v-slot:default>
          <v-card border class="py-3 px-10">
            <span v-html="getChipText(o)"></span>
          </v-card>
        </template>
        <template v-slot:activator="{props}">
          <div class="d-flex align-center blueprint-item" :class="{ 'is-widget': isWidgetMode }" v-bind="props">
            <ItemSlotBase size="40px" class="mr-2 flex-shrink-0" v-if="o && o.type=='Item'">
              <ItemIconWidget :margin="0" :id="o.id" :is-open-new-window="false" :is-open-detail="false" :is-show-open-detail="false"></ItemIconWidget>
            </ItemSlotBase>

            <template v-if="o.item =='Item'">
              <ItemName :id="o.item.id"></ItemName>
            </template>
            <template v-else-if="o && o.type == 'MapLocation'">
              <MapLocationNameWidget :id="o.id"></MapLocationNameWidget>
              <v-icon icon="mdi-open-in-new" class="ml-1 opacity-60 flex-shrink-0"/>
            </template>
            <template v-else>
              <div class="obtainable-item" :class="{ 'no-limit': isWidgetMode }">
                {{ getChipText(o) }}
              </div>
            </template>
          </div>
        </template>
      </v-tooltip>
    </v-chip>
  </v-chip-group>
  <EmptyView v-if="obtainable.length <= 0"></EmptyView>
</template>

<style scoped lang="less">
@import "@/assets/styles/text.less";

.obtainable-chip-group {
  max-width: 100%;

  :deep(.v-chip) {
    height: auto !important;
    min-height: 32px;
  }

  :deep(.v-chip__content) {
    align-items: center;
  }
}

.obtainable-chip--multiline {
  height: auto !important;
  min-height: 32px;
  max-width: 100%;
  white-space: normal !important;
  border-radius: 12px !important;
  padding-top: 6px !important;
  padding-bottom: 6px !important;

  :deep(.v-chip__content) {
    white-space: normal !important;
    overflow: visible !important;
    height: auto !important;
    line-height: 1.45;
    word-break: break-word;
    overflow-wrap: anywhere;
    flex-wrap: wrap;
  }

  :deep(.blueprint-item.is-widget) {
    align-items: center !important;
  }
}

.blueprint-item.is-widget {
  align-items: flex-start !important;
  max-width: 100%;
}

.obtainable-item {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.no-limit {
    max-width: 100%;
    overflow: visible;
    text-overflow: unset;
    white-space: normal;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
}
</style>
