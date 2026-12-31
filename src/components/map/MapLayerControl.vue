<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';
import {useDisplay} from 'vuetify/framework';

import {useAuthStore} from '~/stores/userAccountStore';

import {storage_account} from "@/assets/sripts/index";

import AdsWidget from "@/components/ads/google/index.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const props = defineProps<{
  modelValue: boolean;
  selectedCollectionUuid: string;
  userCollectionsSelect: any[];
  allLayersVisible: boolean;
  availableCategories: any[];
  groupedCategories: Record<string, any[]>;
  layerVisibility: Record<string, boolean>;
  groupVisibility: Record<string, boolean>;
  getCategoryIcon: (category: string) => string;
  getCategoryCount: (category: string) => number;
  getPersonalMarkerIcon: () => string;
  personalMarkersCount: number;
  pathShapesCount: number;
  regionShapesCount: number;
}>();

const emit = defineEmits(['update:modelValue', 'update:selectedCollectionUuid', 'toggle-all-layers', 'update:layer-visibility', 'update:group-visibility', 'init-visibility']);

const {t} = useI18n();
const {mobile} = useDisplay();
const authStore = useAuthStore();

const panelOpen = ref<number[]>([]);

// 船长笔记
const captainNotesVisible = computed(() =>
    props.layerVisibility.shareLocation !== false
    && props.layerVisibility.shapePath !== false
    && props.layerVisibility.shapeRegion !== false,
);

/**
 * 大类总开关一键切换三项（逐项走标准图层事件，持久化与全选状态由父级统一处理）
 **/
const onToggleCaptainNotes = (visible: boolean) => {
  emit('update:layer-visibility', {category: 'shareLocation', visible});
  emit('update:layer-visibility', {category: 'shapePath', visible});
  emit('update:layer-visibility', {category: 'shapeRegion', visible});
};

watch([props.groupVisibility, props.layerVisibility], (value: any) => {
  const isRemember = storage_account.getConfigurationItem('map', 'rememberMarkerSelection', {defaultValue: true});
  if (isRemember) {
    storage_account.updateConfiguration('map', 'marker.select', {
      groupVisibility: value[0],
      layerVisibility: value[1]
    });
  }
}, {deep: true});

onMounted(() => {
  const isRemember = storage_account.getConfigurationItem('map', 'rememberMarkerSelection', {defaultValue: true});
  if (isRemember) {
    let d = storage_account.getConfigurationItem('map', 'marker.select');
    if (d) {
      emit('init-visibility', d);
    }
  }
});

/**
 * 集合开关
 * @param groupName
 */
const toggleGroupPanel = (groupName: string) => {
  const keys = Object.keys(props.groupedCategories);
  const index = keys.indexOf(groupName);

  if (index !== -1) {
    const i = panelOpen.value.indexOf(index);
    if (i !== -1) {
      panelOpen.value.splice(i, 1);
    } else {
      panelOpen.value.push(index);
    }
  }
};

onMounted(() => {
  // 默认展开所有面板
  if (props.groupedCategories) {
    panelOpen.value = Object.keys(props.groupedCategories).map((_, i) => i);
  }
});


defineOptions({name: 'LayerControl'});
</script>

<template>
  <v-navigation-drawer
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      temporary
      absolute
      class="layer-control-panel"
      :scrim="false"
      :style="mobile ? modelValue ? 'min-width: 100%' : 'width: 0' : ''"
      :width="mobile ? '100dvw' : 610">
    <VerticalScrollList :is-indicator="false">
      <AdsWidget id="none" class="my-5 w-100" tile></AdsWidget>

      <v-card
          tile
          elevation="0"
          class="bg-transparent"
          width="100%"
          height="100%">
        <div class="d-flex align-center py-4 px-7">
          <v-row align="center" density="compact">
            <v-col cols="auto">
              <v-icon icon="mdi-layers" class="mr-2 text-amber"></v-icon>
              {{ t('map.layerControl') }}
            </v-col>
            <v-col class="text-amber">
              <v-divider opacity=".2" thickness="2"></v-divider>
            </v-col>
            <v-col cols="auto" class="d-flex ga-2">
              <v-checkbox
                  :model-value="allLayersVisible"
                  @click="emit('toggle-all-layers')"
                  hide-details
                  :title="allLayersVisible ? t('map.hideAll') : t('map.showAll')"
                  density="compact"></v-checkbox>
            </v-col>
          </v-row>
        </div>

        <v-card-text class="pa-0 pb-6">
          <!-- 集合 S -->
          <v-expansion-panels
              variant="default"
              class="bg-transparent"
              multiple
              :tile="true"
              v-model="panelOpen">
            <!-- 船长笔记 S -->
            <v-expansion-panel
                v-if="authStore.isLogin"
                class="bg-transparent"
                elevation="0">
              <v-expansion-panel-title class="pa-0 px-8">
                <div class="d-flex align-center w-100" @click.stop>
                  <div class="font-weight-bold" style="cursor: pointer">
                    <v-icon class="mr-2">mdi-selection-marker</v-icon>
                    {{ t('map.captainNotes') }}
                  </div>
                  <v-spacer></v-spacer>
                  <v-checkbox
                      :model-value="captainNotesVisible"
                      @update:model-value="onToggleCaptainNotes"
                      hide-details
                      class="mr-2"
                      density="compact"></v-checkbox>
                </div>
              </v-expansion-panel-title>
              <v-expansion-panel-text>
                <!-- 地图集 S -->
                <v-select
                    :model-value="selectedCollectionUuid"
                    @update:model-value="emit('update:selectedCollectionUuid', $event)"
                    :items="userCollectionsSelect"
                    item-title="title"
                    item-value="uuid"
                    density="compact"
                    variant="outlined"
                    hide-details
                    :placeholder="t('map.selectCollection')"
                    class="collection-selector mx-3 mb-2">
                  <template v-slot:prepend-inner>
                    <p class="singe-line d-flex align-center">
                      <v-icon icon="mdi-map-marker-multiple" class="mr-2 text-amber"></v-icon>
                      {{ t('map.layerCollection') }}
                    </p>
                  </template>
                  <template v-slot:append>
                    <v-btn icon density="compact" variant="text" to="/account/maps" target="_blank">
                      <v-icon icon="mdi-cog"></v-icon>
                    </v-btn>
                  </template>
                </v-select>
                <!-- 地图集 E -->

                <v-row density="compact" class="bg-transparent py-1 px-2">
                  <!-- 个人标记 -->
                  <v-col cols="6">
                    <v-card border>
                      <div class="bg-black w-100 py-4 d-flex align-center justify-center">
                        <ItemSlotBase size="50px">
                          <v-img
                              :src="getPersonalMarkerIcon()"
                              width="50"
                              height="50"/>
                        </ItemSlotBase>
                      </div>
                      <v-row class="px-5 py-5" align="center">
                        <v-checkbox
                            density="compact"
                            :model-value="layerVisibility.shareLocation"
                            @update:model-value="emit('update:layer-visibility', { category: 'shareLocation', visible: $event })"
                            hide-details
                            hide-spin-buttons></v-checkbox>
                        <div class="ml-2">
                          <p class="d-flex ga-2 singe-line">
                            <span>{{ t('map.personalMarkers') }}</span>
                          </p>
                          <p class="d-flex ga-2 singe-line text-caption">
                            <span class="opacity-60">{{ personalMarkersCount }} {{ t('map.locations') }}</span>
                          </p>
                        </div>
                      </v-row>
                    </v-card>
                  </v-col>

                  <!-- 路径 -->
                  <v-col cols="6">
                    <v-card border>
                      <div class="bg-black w-100 py-4 d-flex align-center justify-center">
                        <ItemSlotBase size="50px">
                          <v-icon icon="mdi-vector-polyline" size="50"></v-icon>
                        </ItemSlotBase>
                      </div>
                      <v-row class="px-5 py-5" align="center">
                        <v-checkbox
                            density="compact"
                            :model-value="layerVisibility.shapePath"
                            @update:model-value="emit('update:layer-visibility', { category: 'shapePath', visible: $event })"
                            hide-details
                            hide-spin-buttons></v-checkbox>
                        <div class="ml-2">
                          <p class="d-flex ga-2 singe-line">
                            <span>{{ t('map.path') }}</span>
                          </p>
                          <p class="d-flex ga-2 singe-line text-caption">
                            <span class="opacity-60">{{ pathShapesCount }} {{ t('map.locations') }}</span>
                          </p>
                        </div>
                      </v-row>
                    </v-card>
                  </v-col>

                  <!-- 区域 -->
                  <v-col cols="6">
                    <v-card border>
                      <div class="bg-black w-100 py-4 d-flex align-center justify-center">
                        <ItemSlotBase size="50px">
                          <v-icon icon="mdi-vector-polygon" size="50"></v-icon>
                        </ItemSlotBase>
                      </div>
                      <v-row class="px-5 py-5" align="center">
                        <v-checkbox
                            density="compact"
                            :model-value="layerVisibility.shapeRegion"
                            @update:model-value="emit('update:layer-visibility', { category: 'shapeRegion', visible: $event })"
                            hide-details
                            hide-spin-buttons></v-checkbox>
                        <div class="ml-2">
                          <p class="d-flex ga-2 singe-line">
                            <span>{{ t('map.region') }}</span>
                          </p>
                          <p class="d-flex ga-2 singe-line text-caption">
                            <span class="opacity-60">{{ regionShapesCount }} {{ t('map.locations') }}</span>
                          </p>
                        </div>
                      </v-row>
                    </v-card>
                  </v-col>
                </v-row>
              </v-expansion-panel-text>
            </v-expansion-panel>
            <!-- 船长笔记 E -->

            <template v-for="(categories, groupName) in groupedCategories" :key="groupName">
              <v-expansion-panel
                  v-if="categories.length > 0"
                  class="bg-transparent"
                  elevation="0">
                <v-expansion-panel-title class="pa-0 px-8">
                  <div class="d-flex align-center w-100" @click.stop>
                    <div class="font-weight-bold" style="cursor: pointer" @click="toggleGroupPanel(groupName)">
                      <v-icon class="mr-2">mdi-selection-marker</v-icon>
                      {{ groupName === 'other' ? t('map.groups.other') : t(`map.groups.${groupName}`) }}
                    </div>
                    <v-spacer></v-spacer>
                    <v-checkbox
                        :model-value="groupVisibility[groupName]"
                        @update:model-value="emit('update:group-visibility', { group: groupName, visible: $event })"
                        hide-details
                        class="mr-2"
                        density="compact"></v-checkbox>
                  </div>
                </v-expansion-panel-title>
                <v-expansion-panel-text>
                  <v-row density="compact" class="bg-transparent py-1 px-2">
                    <v-col cols="6"
                           v-for="category in categories"
                           :key="category.value">
                      <v-card border>
                        <div class="bg-black w-100 py-4 d-flex align-center justify-center">
                          <ItemSlotBase size="50px">
                            <v-img
                                :src="getCategoryIcon(category.value)"
                                cover/>
                          </ItemSlotBase>

                          <v-card hover variant="plain" class="position-absolute top-0 right-0 pa-2">
                            <a :href="`/codex/mapLocations?category=${category.value}`">
                              <v-icon>mdi-open-in-new</v-icon>
                            </a>
                          </v-card>
                        </div>
                        <v-row class="px-5 py-5" align="center">
                          <v-checkbox
                              density="compact"
                              :model-value="layerVisibility[category.value]"
                              @update:model-value="emit('update:layer-visibility', { category: category.value, visible: $event })"
                              hide-details
                              hide-spin-buttons></v-checkbox>
                          <div class="ml-2">
                            <p class="d-flex ga-2 singe-line">
                              <span>{{ category.text }}</span>
                            </p>
                            <p class="d-flex ga-2 singe-line text-caption">
                              <span class="opacity-60">{{ getCategoryCount(category.value) }} {{ t('map.locations') }}</span>
                            </p>
                          </div>
                        </v-row>
                      </v-card>
                    </v-col>
                  </v-row>
                </v-expansion-panel-text>
              </v-expansion-panel>
            </template>
          </v-expansion-panels>
        </v-card-text>
      </v-card>
    </VerticalScrollList>
  </v-navigation-drawer>
</template>

<style scoped lang="less">
.layer-control-panel {
  position: absolute;
  background-color: rgba(0, 0, 0, 0.67);
  backdrop-filter: blur(70px);
  top: 0 !important;
  left: 0;
  bottom: 0;
  padding-top: calc(var(--page-top) + var(--page-search-height) + 16px);
  padding-bottom: var(--page-footer-clear);
  height: 100% !important;
  overflow-y: auto;
  z-index: 30 !important;
}
</style>
