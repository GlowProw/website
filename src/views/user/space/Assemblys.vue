<script setup lang="ts">
import {Seasons} from 'glow-prow-data';
import {computed, inject, onMounted, ref, watch, Ref} from 'vue';
import {useI18n} from 'vue-i18n';
import {useRoute, useRouter, type LocationQueryRaw} from 'vue-router';

import {useNoticeStore} from '~/stores/noticeStore';

import {apis, isImeComposing} from '@/assets/sripts';
import {handleApiError} from '@/assets/sripts/error_handler';
import {useI18nReadName} from '@/assets/sripts/i18n_read_name';
import {AssemblyListResult} from '@/assets/types';

import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";
import {ASSEMBLY_TAG_GROUPS} from '@/components/AssemblyTagsWidget.vue';
import AssemblyTempCard from '@/components/AssemblyTempCard.vue';
import EmptyView from '@/components/EmptyView.vue';
import Loading from '@/components/Loading.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import TimeFrame from '@/components/TimeFrame.vue';

const {t} = useI18n();
const {season: readSeason} = useI18nReadName();
const route = useRoute();
const router = useRouter();
const notice = useNoticeStore();

const spaceContext = inject<{
  targetUserId: Ref<string>;
  spaceBlocked: Ref<boolean>;
}>('spaceContext');

const PAGE_SIZE_OPTIONS = [6, 12, 24];
const VALID_SORT_FIELDS = ['createdTime', 'updatedTime', 'likes', 'browseCount'];
const VALID_SORT_ORDERS = ['asc', 'desc'];
const FILTER_QUERY_KEYS = [
  'keyword',
  'sortField',
  'sortOrder',
  'seasons',
  'tags',
  'createdStart',
  'createdEnd',
  'updatedStart',
  'updatedEnd',
  'page',
  'pageSize',
] as const;

let isSyncingRouteQuery = false;

const loading = ref(false);
const isShowMoreFilters = ref(false);
const userAssemblysData = ref<AssemblyListResult>({
  code: '0',
  data: [],
});
const spacePagination = ref({
  page: 1,
  pageSize: 6,
});
const spaceFilter = ref({
  data: {
    keyword: '',
    seasons: [] as string[],
    tags: [] as string[],
    sortField: 'createdTime',
    sortOrder: 'desc',
    createdStartAndEnd: null as string | null,
    updatedStartAndEnd: null as string | null,
  },
  assumption: {
    slotOrders: [
      {value: 'asc', label: t('assembly.browse.filter.asc')},
      {value: 'desc', label: t('assembly.browse.filter.desc')}
    ],
    timeRanges: [
      {value: 'createdTime', label: t('assembly.browse.filter.createdTime')},
      {value: 'updatedTime', label: t('assembly.browse.filter.updatedTime')},
      {value: 'likes', label: t('assembly.browse.filter.likes')},
      {value: 'browseCount', label: t('assembly.browse.filter.browseCount')},
    ]
  }
});

const activeMoreFiltersCount = computed(() => {
  const {seasons, tags} = spaceFilter.value.data;
  const pageSizeActive = spacePagination.value.pageSize !== 6 ? 1 : 0;
  return seasons.length + tags.length + pageSizeActive;
});

const readQueryString = (value: unknown): string => {
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string' && item.trim() !== '');
    return typeof first === 'string' ? first.trim() : '';
  }
  return typeof value === 'string' ? value.trim() : '';
};

const readQueryList = (value: unknown): string[] => {
  const rawList = Array.isArray(value) ? value : [value];
  const result: string[] = [];
  for (const entry of rawList) {
    if (typeof entry !== 'string') continue;
    for (const part of entry.split(',')) {
      const trimmed = part.trim();
      if (trimmed && !result.includes(trimmed)) {
        result.push(trimmed);
      }
    }
  }
  return result;
};

const syncFilterFromRouteQuery = () => {
  const q = route.query;

  spaceFilter.value.data.keyword = readQueryString(q.keyword);

  const sortField = readQueryString(q.sortField);
  spaceFilter.value.data.sortField = VALID_SORT_FIELDS.includes(sortField) ? sortField : 'createdTime';

  const sortOrder = readQueryString(q.sortOrder);
  spaceFilter.value.data.sortOrder = VALID_SORT_ORDERS.includes(sortOrder) ? sortOrder : 'desc';

  const seasons = readQueryList(q.seasons);
  const tags = readQueryList(q.tags);
  spaceFilter.value.data.seasons = seasons;
  spaceFilter.value.data.tags = tags;

  const createdStart = readQueryString(q.createdStart);
  const createdEnd = readQueryString(q.createdEnd);
  spaceFilter.value.data.createdStartAndEnd = createdStart && createdEnd ? `${createdStart},${createdEnd}` : null;

  const updatedStart = readQueryString(q.updatedStart);
  const updatedEnd = readQueryString(q.updatedEnd);
  spaceFilter.value.data.updatedStartAndEnd = updatedStart && updatedEnd ? `${updatedStart},${updatedEnd}` : null;

  const parsedPage = Number.parseInt(readQueryString(q.page), 10);
  spacePagination.value.page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const parsedPageSize = Number.parseInt(readQueryString(q.pageSize), 10);
  spacePagination.value.pageSize = PAGE_SIZE_OPTIONS.includes(parsedPageSize) ? parsedPageSize : 6;

  if (seasons.length > 0 || tags.length > 0 || spacePagination.value.pageSize !== 6) {
    isShowMoreFilters.value = true;
  }
};

const syncFilterToRouteQuery = async () => {
  const {keyword, sortField, sortOrder, seasons, tags, createdStartAndEnd, updatedStartAndEnd} = spaceFilter.value.data;
  const {page, pageSize} = spacePagination.value;

  const nextQuery: LocationQueryRaw = {...route.query};
  for (const key of FILTER_QUERY_KEYS) {
    delete nextQuery[key];
  }

  const trimmedKeyword = keyword?.trim();
  if (trimmedKeyword) nextQuery.keyword = trimmedKeyword;
  if (sortField && sortField !== 'createdTime') nextQuery.sortField = sortField;
  if (sortOrder && sortOrder !== 'desc') nextQuery.sortOrder = sortOrder;

  const cleanSeasons = (seasons || []).map((v) => String(v).trim()).filter(Boolean);
  if (cleanSeasons.length > 0) nextQuery.seasons = cleanSeasons.join(',');

  const cleanTags = (tags || []).map((v) => String(v).trim()).filter(Boolean);
  if (cleanTags.length > 0) nextQuery.tags = cleanTags.join(',');

  if (createdStartAndEnd) {
    const [start, end] = String(createdStartAndEnd).split(',');
    if (start && end) {
      nextQuery.createdStart = start;
      nextQuery.createdEnd = end;
    }
  }

  if (updatedStartAndEnd) {
    const [start, end] = String(updatedStartAndEnd).split(',');
    if (start && end) {
      nextQuery.updatedStart = start;
      nextQuery.updatedEnd = end;
    }
  }

  if (page > 1) nextQuery.page = String(page);
  if (pageSize && pageSize !== 6) nextQuery.pageSize = String(pageSize);

  const normalize = (obj: Record<string, any>) =>
      Object.keys(obj)
          .sort()
          .reduce((acc, k) => {
            if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
              acc[k] = String(obj[k]);
            }
            return acc;
          }, {} as Record<string, string>);

  if (JSON.stringify(normalize(route.query)) === JSON.stringify(normalize(nextQuery))) {
    return;
  }

  isSyncingRouteQuery = true;
  try {
    await router.replace({query: nextQuery});
  } finally {
    isSyncingRouteQuery = false;
  }
};

const seasonOptions = computed(() => {
  return Object.keys(Seasons || {}).reverse().map((seasonId) => {
    const raw = readSeason(seasonId).name();
    const label = typeof raw === 'string' ? raw : '';
    return {
      value: seasonId,
      label: label && label !== seasonId ? label : seasonId,
    };
  });
});

interface TagSelectRow {
  kind: 'group' | 'tag' | 'divider';
  value: string;
  label?: string;
  groupKey?: string;
  childValues?: string[];
  disabled?: boolean;
}

const getTagDisplayLabel = (tag: { value: string; labelKey?: string; seasonId?: string }): string => {
  if (tag.seasonId) {
    const raw = readSeason(tag.seasonId).name();
    const label = typeof raw === 'string' ? raw : '';
    return label && label !== tag.seasonId ? label : tag.seasonId;
  }
  return tag.labelKey ? t(tag.labelKey) : tag.value;
};

const groupedTagSelectItems = computed<TagSelectRow[]>(() => {
  const rows: TagSelectRow[] = [];
  ASSEMBLY_TAG_GROUPS.forEach((group, groupIdx) => {
    if (groupIdx > 0) {
      rows.push({ kind: 'divider', value: `__divider_${group.key}`, disabled: true });
    }
    const childValues = group.tags.map((item) => item.value);
    rows.push({
      kind: 'group',
      value: `__group_${group.key}`,
      label: t(group.titleKey),
      groupKey: group.key,
      childValues,
    });
    for (const tagItem of group.tags) {
      rows.push({
        kind: 'tag',
        value: tagItem.value,
        label: getTagDisplayLabel(tagItem),
        groupKey: group.key,
      });
    }
  });
  return rows;
});

const unwrapTagSelectItem = (item: any): TagSelectRow => {
  return (item?.raw ?? item ?? {}) as TagSelectRow;
};

const isTagGroupAllSelected = (childValues: string[] = []): boolean => {
  return childValues.length > 0 && childValues.every((v) => spaceFilter.value.data.tags.includes(v));
};

const isTagGroupIndeterminate = (childValues: string[] = []): boolean => {
  const count = childValues.filter((v) => spaceFilter.value.data.tags.includes(v)).length;
  return count > 0 && count < childValues.length;
};

const toggleTagGroup = (childValues: string[] = []) => {
  const current = new Set(spaceFilter.value.data.tags);
  const allSelected = isTagGroupAllSelected(childValues);
  if (allSelected) {
    childValues.forEach((v) => current.delete(v));
  } else {
    childValues.forEach((v) => current.add(v));
  }
  spaceFilter.value.data.tags = Array.from(current);
};

const toggleSingleTag = (tagVal: string) => {
  const current = new Set(spaceFilter.value.data.tags);
  if (current.has(tagVal)) {
    current.delete(tagVal);
  } else {
    current.add(tagVal);
  }
  spaceFilter.value.data.tags = Array.from(current);
};

const getUserAssemblysData = async () => {
  const uid = spaceContext?.targetUserId?.value;
  if (!uid || spaceContext?.spaceBlocked?.value) return;

  try {
    loading.value = true;

    const {keyword, sortField, sortOrder, seasons, tags, createdStartAndEnd, updatedStartAndEnd} = spaceFilter.value.data;
    const createdStart = createdStartAndEnd && createdStartAndEnd.split(',')[0] || null,
        createdEnd = createdStartAndEnd && createdStartAndEnd.split(',')[1] || null,
        updatedStart = updatedStartAndEnd && updatedStartAndEnd.split(',')[0] || null,
        updatedEnd = updatedStartAndEnd && updatedStartAndEnd.split(',')[1] || null;

    const result = await apis.userApi().getUserAssemblys(uid, {
      ...spacePagination.value,
      keyword: keyword?.trim() || undefined,
      seasons: seasons && seasons.length > 0 ? seasons.join(',') : undefined,
      tags: tags && tags.length > 0 ? tags.join(',') : undefined,
      sortField,
      sortOrder,
      createdStart,
      createdEnd,
      updatedStart,
      updatedEnd,
    } as any);
    userAssemblysData.value = result.data?.data || {code: '0', data: []};
  } catch (e) {
    handleApiError(e, notice, t, {component: 'UserSpaceAssemblys'});
  } finally {
    loading.value = false;
  }
};

/**
 * 提交筛选条件并回到第一页刷新列表
 */
const onFilterSubmit = () => {
  spacePagination.value.page = 1;
  syncFilterToRouteQuery();
  getUserAssemblysData();
};

const onPageChange = () => {
  syncFilterToRouteQuery();
  getUserAssemblysData();
};

const onClearSearch = () => {
  spaceFilter.value.data.keyword = '';
  onFilterSubmit();
};

watch(() => route.query, () => {
  if (isSyncingRouteQuery) return;
  syncFilterFromRouteQuery();
  getUserAssemblysData();
});

watch(() => spaceContext?.targetUserId?.value, (newUid) => {
  if (newUid) {
    spacePagination.value.page = 1;
    getUserAssemblysData();
  }
});

watch(() => spaceContext?.spaceBlocked?.value, (blocked) => {
  if (!blocked) {
    getUserAssemblysData();
  }
});

onMounted(() => {
  syncFilterFromRouteQuery();
  getUserAssemblysData();
});

defineOptions({
  name: 'SpaceAssemblys',
});
</script>

<template>
  <div>
    <v-row align="center" class="mb-2">
      <v-col>
        <v-text-field
            variant="plain"
            v-model="spaceFilter.data.keyword"
            clearable
            @keydown.enter="(e: KeyboardEvent) => !isImeComposing(e) && onFilterSubmit()"
            @click:prepend="onFilterSubmit"
            @click:clear="onClearSearch"
            :placeholder="t('assembly.browse.search')">
          <template v-slot:prepend>
            <v-icon icon="mdi-magnify"></v-icon>
          </template>
        </v-text-field>
      </v-col>
      <v-col cols="auto">
        <v-btn @click="getUserAssemblysData">
          <v-icon icon="mdi-refresh" :class="[loading ? 'spin-icon-load' : '']"></v-icon>
        </v-btn>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" lg="3">
        <!-- 配装筛选 S -->
        <AffixContainerView>
          <AffixBoxHasTitleView :disabled-title="true">
            <v-row no-gutters>
              <v-col cols="12">
                <v-select
                    tile
                    :label="t('assembly.browse.sort')"
                    v-model="spaceFilter.data.sortField"
                    item-title="label"
                    item-value="value"
                    :items="spaceFilter.assumption.timeRanges"></v-select>
              </v-col>
              <v-col cols="12">
                <v-select
                    tile
                    v-model="spaceFilter.data.sortOrder"
                    item-title="label"
                    item-value="value"
                    :items="spaceFilter.assumption.slotOrders"></v-select>
              </v-col>
              <div class="w-100 v-col-12">
                <v-expand-transition>
                  <div v-show="isShowMoreFilters">
                    <v-row no-gutters>
                      <v-col cols="12">
                        <v-select
                            tile
                            multiple
                            chips
                            closable-chips
                            clearable
                            :label="t('assembly.browse.filter.season')"
                            v-model="spaceFilter.data.seasons"
                            :items="seasonOptions"
                            item-title="label"
                            item-value="value"></v-select>
                      </v-col>
                      <v-col cols="12">
                        <v-select
                            tile
                            multiple
                            chips
                            closable-chips
                            clearable
                            :label="t('assembly.browse.filter.tags')"
                            v-model="spaceFilter.data.tags"
                            :items="groupedTagSelectItems"
                            item-title="label"
                            item-value="value">
                          <template v-slot:item="{ item }">
                            <v-divider v-if="unwrapTagSelectItem(item).kind === 'divider'" class="my-1" />
                            <v-list-item
                                v-else-if="unwrapTagSelectItem(item).kind === 'group'"
                                density="compact"
                                class="font-weight-bold"
                                @click.stop="toggleTagGroup(unwrapTagSelectItem(item).childValues)">
                              <template v-slot:prepend>
                                <v-checkbox-btn
                                    :model-value="isTagGroupAllSelected(unwrapTagSelectItem(item).childValues)"
                                    :indeterminate="isTagGroupIndeterminate(unwrapTagSelectItem(item).childValues)"
                                    color="amber"
                                    @click.stop="toggleTagGroup(unwrapTagSelectItem(item).childValues)" />
                              </template>
                              <v-list-item-title class="font-weight-bold text-amber">
                                {{ unwrapTagSelectItem(item).label }}
                              </v-list-item-title>
                            </v-list-item>
                            <v-list-item
                                v-else
                                density="compact"
                                class="pl-8"
                                @click.stop="toggleSingleTag(unwrapTagSelectItem(item).value)">
                              <template v-slot:prepend>
                                <v-checkbox-btn
                                    :model-value="spaceFilter.data.tags.includes(unwrapTagSelectItem(item).value)"
                                    color="amber"
                                    @click.stop="toggleSingleTag(unwrapTagSelectItem(item).value)" />
                              </template>
                              <v-list-item-title>
                                {{ unwrapTagSelectItem(item).label }}
                              </v-list-item-title>
                            </v-list-item>
                          </template>
                        </v-select>
                      </v-col>
                      <v-col cols="12">
                        <v-select
                            tile
                            :label="t('assembly.browse.filter.pageSize')"
                            v-model="spacePagination.pageSize"
                            :items="PAGE_SIZE_OPTIONS"></v-select>
                      </v-col>
                    </v-row>
                  </div>
                </v-expand-transition>
              </div>
              <v-col cols="12">
                <div class="mb-4">
                  <p class="mb-2 ">{{ t('assembly.browse.createdTimeRange') }}</p>
                  <TimeFrame v-model="spaceFilter.data.createdStartAndEnd" :allow-future="false" :allow-mode-switch="false"></TimeFrame>
                </div>
              </v-col>
              <v-col cols="12">
                <div class="mb-4">
                  <p class="mb-2 ">{{ t('assembly.browse.updatedTimeRange') }}</p>
                  <TimeFrame v-model="spaceFilter.data.updatedStartAndEnd" :allow-future="false"></TimeFrame>
                </div>
              </v-col>
            </v-row>

            <div class="d-flex align-center ga-2 mt-2">
              <v-btn class="flex-grow-1" @click="onFilterSubmit">
                {{ t('basic.button.submit') }}
              </v-btn>
              <v-btn
                  variant="tonal"
                  min-width="36"
                  width="60"
                  class="px-0"
                  :color="activeMoreFiltersCount > 0 ? 'amber' : undefined"
                  @click="isShowMoreFilters = !isShowMoreFilters">
                <v-badge
                    v-if="activeMoreFiltersCount > 0"
                    :content="activeMoreFiltersCount"
                    color="amber"
                    inline
                    floating>
                  <v-icon :icon="isShowMoreFilters ? 'mdi-chevron-up' : 'mdi-chevron-down'"></v-icon>
                </v-badge>
                <v-icon v-else :icon="isShowMoreFilters ? 'mdi-chevron-up' : 'mdi-chevron-down'"></v-icon>
              </v-btn>
            </div>

            <template v-slot:title>
              <v-icon icon="mdi-filter"></v-icon>
              {{ t('assembly.browse.filterTitle') }}
            </template>
          </AffixBoxHasTitleView>
        </AffixContainerView>
        <!-- 配装筛选 E -->
      </v-col>

      <v-col cols="12" lg="9">
        <div class="position-relative" style="min-height: 320px;">
          <v-row v-if="userAssemblysData.data && userAssemblysData.data.length > 0" class="">
            <v-col cols="12" md="6" lg="6" v-for="(i, index) in userAssemblysData.data" :key="i.uuid || index">
              <AssemblyTempCard :item="i" />
            </v-col>
          </v-row>

          <div class="text-center py-10" v-else-if="!loading">
            <EmptyView></EmptyView>
          </div>

          <!-- 分页 S -->
          <PaginationBar
              v-if="userAssemblysData.pagination"
              v-model:page="spacePagination.page"
              :pagination="userAssemblysData.pagination"
              class="mt-8"
              @change="onPageChange" />
          <!-- 分页 E -->

          <div v-if="loading" class="d-flex justify-center align-center py-10">
            <Loading size="50"></Loading>
          </div>
        </div>
      </v-col>
    </v-row>
  </div>
</template>
