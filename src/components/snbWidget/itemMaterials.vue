<script setup lang="ts">

import {Item, Materials, Ship} from "glow-prow-data";
import {nextTick, onMounted, type Ref, ref, UnwrapRef, useSlots, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import {useAppStore} from "~/stores/appStore";

import EmptyView from "@/components/EmptyView.vue";
import HtmlLink from "@/components/HtmlLink.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MaterialIconWidget from "@/components/snbWidget/materialIconWidget.vue";
import MaterialName from "@/components/snbWidget/materialName.vue";
import MaterialNameRarity from "@/components/snbWidget/materialNameRarity.vue";

const props = withDefaults(
        defineProps<{ data: Item | Ship, isTitle?: boolean, isRawMaterials?: boolean }>(),
        {
          isTitle: true,
          isRawMaterials: true
        }
    ),
    appStore = useAppStore(),
    {t} = useI18n(),
    route = useRoute(),
    router = useRouter(),
    slots = useSlots(),
    materials: any = Materials

let itemDetailData: Ref<any> = ref(null),
    // 后期处理所需物品 对应计算 原材料
    itemRawMaterials = ref<any>({}),
    isShowShipRawList = ref(false)

watch(() => props.data, (value) => {
  if (value)
    itemDetailData.value = value
})

onMounted(() => {
  nextTick(() => {
    if (props.data) {
      itemDetailData.value = props.data;
      onStatisticsRawMaterial()
    }
  })
})

/**
 * 处理计算必要材料对应原材料
 */
const onStatisticsRawMaterial = () => {
  if (!props.isRawMaterials) return

  if (itemDetailData.value && itemDetailData.value.required)
    itemRawMaterials.value = Array.from(itemDetailData.value.required).reduce(
        (acc, [material, quantity]) => {
          if (materials[material.id]?.required) {
            Array.from(materials[material.id].required).forEach(([raw, rawQuantity]) => {
              acc[raw.id] = (acc[raw.id] || 0) + (rawQuantity as number) * quantity;
            })
          }
          return acc;
        },
        {} as Record<string, number>
    );
}

defineOptions({
  name: 'ItemMaterials'
})
</script>

<template>
  <v-row v-if="itemDetailData">
    <v-col cols="12" v-if="slots.default">
      <slot></slot>
    </v-col>

    <!-- 物品建造所需物品 S -->
    <v-col cols="12" sm="12" :lg="props.isRawMaterials ? 6 : 12" :xl="props.isRawMaterials ? 6 : 12">
      <p class="mt-4 mb-2" v-if="isTitle"><b>{{ t('codex.item.required') }}</b></p>
      <template v-if="itemDetailData.required && Array.from(itemDetailData.required).length > 0">
        <div v-for="([i, value], rIndex) in itemDetailData.required"
             :key="rIndex">
          <v-text-field
              :value="value"
              readonly
              hide-details
              variant="underlined"
              density="compact">
            <template v-slot:append>
              <div class="text-right">
                <p class="text-no-wrap">
                  <HtmlLink :is-icon="false" :is-iframe-show="false" :href="`/codex/material/${i.id}`" target="_blank">
                    <MaterialNameRarity :id="i.id">
                      <MaterialName :id="i.id"></MaterialName>
                    </MaterialNameRarity>
                    <v-icon size="14">mdi-open-in-new</v-icon>
                  </HtmlLink>
                </p>
                <p class="text-no-wrap mt-n2 opacity-30" v-if="appStore.isDebug">{{ i.id }}</p>
              </div>
            </template>
            <template v-slot:prepend>
              <div class="d-flex ga-2">
                <ItemSlotBase size="30px"
                              :is-auto-size="false"
                              :is-auto-margin="false"
                              :is-auto-padding="false"
                              :padding="0"
                              :margin="0">
                  <MaterialIconWidget :id="i.id" item-type="items" :padding="0" :margin="0"></MaterialIconWidget>
                </ItemSlotBase>
                <ItemSlotBase size="30px"
                              :is-auto-size="false"
                              :is-auto-margin="false"
                              :is-auto-padding="false"
                              :padding="0"
                              :margin="0"
                              v-if="materials[i.id].faction">
                  <FactionIconWidget :name="materials[i.id].faction.id" size="30px"></FactionIconWidget>
                </ItemSlotBase>
              </div>
            </template>
          </v-text-field>
        </div>
      </template>
      <template v-else>
        <v-card border variant="text">
          <EmptyView></EmptyView>
        </v-card>
      </template>
    </v-col>
    <!-- 物品建造所需物品 E -->

    <!-- 所需物品原材料 S -->
    <v-col cols="12" sm="12" :lg="props.isRawMaterials ? 6 : 12" :xl="props.isRawMaterials ? 6 : 12" v-if="props.isRawMaterials">
      <v-row no-gutters class="mt-4 mb-2" v-if="isTitle">
        <v-col>
          <p><b>{{ t('codex.item.rawMaterials') }}</b></p>
        </v-col>
        <v-spacer></v-spacer>
        <v-btn density="compact" icon @click="isShowShipRawList = !isShowShipRawList" v-if="Object.keys(itemRawMaterials).length > 0">
          <v-icon :icon="`mdi-menu-${isShowShipRawList ? 'down' : 'up'}`"></v-icon>
        </v-btn>
      </v-row>
      <template v-if="Object.entries(itemRawMaterials).length > 0">
        <div v-for="([key, value], rIndex) in Object.entries(itemRawMaterials)"
             :key="rIndex">
          <v-text-field
              :value="value"
              readonly
              hide-details
              variant="underlined"
              density="compact">
            <template v-slot:append>
              <div class="text-right">
                <p class="text-no-wrap">
                  <HtmlLink :is-icon="false" :is-iframe-show="false" :href="`/codex/material/${key}`" target="_blank">
                    <MaterialNameRarity :id="key">
                      <MaterialName :id="key"></MaterialName>
                    </MaterialNameRarity>
                    <v-icon size="12">mdi-open-in-new</v-icon>
                  </HtmlLink>
                </p>
                <p class="text-no-wrap mt-n2 opacity-30" v-if="appStore.isDebug">{{ key }}</p>
              </div>
            </template>
            <template v-slot:prepend>
              <div class="d-flex ga-2">
                <ItemSlotBase size="30px"
                              :is-auto-size="false"
                              :is-auto-margin="false"
                              :is-auto-padding="false"
                              :padding="0"
                              :margin="0">
                  <MaterialIconWidget :id="key" :padding="0" :margin="0"></MaterialIconWidget>
                </ItemSlotBase>
                <ItemSlotBase size="30px"
                              :is-auto-size="false"
                              :is-auto-margin="false"
                              :is-auto-padding="false"
                              :padding="0"
                              :margin="0"
                              v-if="materials[key] && materials[key].faction">
                  <FactionIconWidget :name="materials[key].faction.id" size="30px"></FactionIconWidget>
                </ItemSlotBase>
              </div>
            </template>
          </v-text-field>

          <!-- 所需物品原材料 二级 S -->
          <ul class="ml-10 raw-list" v-if="!isShowShipRawList && materials[key] && materials[key].required">
            <li v-for="([raw,rawValue],rawIndex) in materials[key].required" :key="rawIndex" class="ml-10">
              <v-text-field
                  :value="value"
                  readonly
                  hide-details
                  variant="underlined"
                  density="compact">
                <template v-slot:append>
                  <div class="text-right">
                    <p class="text-no-wrap">
                      <HtmlLink :is-icon="false" :is-iframe-show="false" :href="router.resolve(`/codex/material/${raw.id}`).fullPath" target="_blank">
                        <MaterialNameRarity :id="raw.id">
                          <MaterialName :id="raw.id"></MaterialName>
                        </MaterialNameRarity>
                        <v-icon size="12">mdi-open-in-new</v-icon>
                      </HtmlLink>
                    </p>
                  </div>
                </template>
                <template v-slot:prepend>
                  <div class="d-flex ga-2">
                    <ItemSlotBase size="30px"
                                  :is-auto-size="false"
                                  :is-auto-margin="false"
                                  :is-auto-padding="false"
                                  :padding="0"
                                  :margin="0">
                      <MaterialIconWidget :id="raw.id" item-type="items" :padding="0" :margin="0"></MaterialIconWidget>
                    </ItemSlotBase>
                    <ItemSlotBase size="30px"
                                  :is-auto-size="false"
                                  :is-auto-margin="false"
                                  :is-auto-padding="false"
                                  :padding="0"
                                  :margin="0"
                                  v-if="materials[key] && materials[raw.id].faction">
                      <FactionIconWidget :name="materials[raw.id].faction.id" size="30px"></FactionIconWidget>
                    </ItemSlotBase>
                  </div>
                </template>
              </v-text-field>
            </li>
          </ul>
          <!-- 所需物品原材料 二级 E -->

        </div>
      </template>
      <template v-else>
        <v-card border variant="text">
          <EmptyView></EmptyView>
        </v-card>
      </template>
    </v-col>
    <!-- 所需物品原材料 E -->

  </v-row>
</template>

<style scoped lang="less">
.raw-list {
  list-style-type: none !important;
}
</style>
