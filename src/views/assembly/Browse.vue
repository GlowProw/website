<script setup lang="ts">
import {computed, nextTick, onMounted, Ref, ref, watch} from "vue";
import {apis, isImeComposing} from "@/assets/sripts";
import {useI18n} from "vue-i18n";
import {AssemblyListResult, ResultData} from "@/assets/types";
import {useRoute, useRouter, type LocationQueryRaw} from "vue-router";
import {ApiError} from "@/assets/types/Api";
import {useNoticeStore} from "~/stores/noticeStore";
import {Seasons} from "glow-prow-data";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {ASSEMBLY_TAG_GROUPS} from "@/components/AssemblyTagsWidget.vue";

import AssemblyWidget from "@/components/AssemblyWidget.vue";
import AssemblyTouring from "@/components/AssemblyTouring.vue";
import AssemblyTempCard from "@/components/AssemblyTempCard.vue";
import EmptyView from "@/components/EmptyView.vue";
import TimeFrame from "@/components/TimeFrame.vue";
import Loading from "@/components/Loading.vue";
import Silk from "@/components/Silk.vue";
import UserAvatar from "@/components/UserAvatar.vue";

import AdsWidget from "@/components/ads/google/index.vue";
import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import AccountCardWidget from "@/components/AccountCardWidget.vue";
import PaginationBar from "@/components/PaginationBar.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";

const {t} = useI18n(),
    {season: readSeason} = useI18nReadName(),
    route = useRoute(),
    router = useRouter(),
    notice = useNoticeStore()

let browsePagination = ref({
      page: 1,
      pageSize: 6
    }),
    browseData: Ref<AssemblyListResult> = ref({
      data: []
    }),
    browseFilter = ref({
      data: {
        keyword: '',
        userId: null,
        authors: [] as string[],
        seasons: [] as string[],
        tags: [] as string[],
        isHasPassword: false,
        sortField: 'createdTime',
        sortOrder: 'desc',
        createdStartAndEnd: null,
        updatedStartAndEnd: null,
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
    }),
    browseAssemblyWidgetRefs = ref([]),
    browseLoading = ref(true),
    isShowMoreFilters = ref(false)

const FILTER_QUERY_KEYS = [
  'keyword',
  'sortField',
  'sortOrder',
  'authors',
  'seasons',
  'tags',
  'createdStart',
  'createdEnd',
  'updatedStart',
  'updatedEnd',
  'page',
  'pageSize',
] as const;

const VALID_SORT_FIELDS = ['createdTime', 'updatedTime', 'likes', 'browseCount'];
const VALID_SORT_ORDERS = ['asc', 'desc'];
const PAGE_SIZE_OPTIONS = [6, 12, 24];

let isSyncingRouteQuery = false;

const activeMoreFiltersCount = computed(() => {
  const {authors, seasons, tags} = browseFilter.value.data;
  const pageSizeActive = browsePagination.value.pageSize !== 6 ? 1 : 0;
  return authors.length + seasons.length + tags.length + pageSizeActive;
});

/**
 * 读取单个字符串形式的路由查询参数
 */
const readQueryString = (value: unknown): string => {
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string' && item.trim() !== '');
    return typeof first === 'string' ? first.trim() : '';
  }
  return typeof value === 'string' ? value.trim() : '';
};

/**
 * 读取多值（逗号分隔或重复参数）形式的路由查询参数
 */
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

/**
 * 将 URL 查询参数回填到左侧筛选条件与分页状态
 */
const syncFilterFromRouteQuery = () => {
  const q = route.query;

  browseFilter.value.data.keyword = readQueryString(q.keyword);

  const sortField = readQueryString(q.sortField);
  browseFilter.value.data.sortField = VALID_SORT_FIELDS.includes(sortField) ? sortField : 'createdTime';

  const sortOrder = readQueryString(q.sortOrder);
  browseFilter.value.data.sortOrder = VALID_SORT_ORDERS.includes(sortOrder) ? sortOrder : 'desc';

  const authors = readQueryList(q.authors);
  const seasons = readQueryList(q.seasons);
  const tags = readQueryList(q.tags);
  browseFilter.value.data.authors = authors;
  browseFilter.value.data.seasons = seasons;
  browseFilter.value.data.tags = tags;

  if (authors.length > 0 || seasons.length > 0 || tags.length > 0) {
    isShowMoreFilters.value = true;
  }

  const createdStart = readQueryString(q.createdStart);
  const createdEnd = readQueryString(q.createdEnd);
  browseFilter.value.data.createdStartAndEnd = createdStart && createdEnd ? `${createdStart},${createdEnd}` : null;

  const updatedStart = readQueryString(q.updatedStart);
  const updatedEnd = readQueryString(q.updatedEnd);
  browseFilter.value.data.updatedStartAndEnd = updatedStart && updatedEnd ? `${updatedStart},${updatedEnd}` : null;

  const parsedPage = Number.parseInt(readQueryString(q.page), 10);
  browsePagination.value.page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const parsedPageSize = Number.parseInt(readQueryString(q.pageSize), 10);
  browsePagination.value.pageSize = PAGE_SIZE_OPTIONS.includes(parsedPageSize) ? parsedPageSize : 6;
  if (browsePagination.value.pageSize !== 6) {
    isShowMoreFilters.value = true;
  }
};

/**
 * 将当前筛选条件与分页同步到 URL 查询参数
 */
const syncFilterToRouteQuery = async () => {
  const {keyword, sortField, sortOrder, authors, seasons, tags, createdStartAndEnd, updatedStartAndEnd} = browseFilter.value.data;
  const {page, pageSize} = browsePagination.value;

  const nextQuery: LocationQueryRaw = {...route.query};
  for (const key of FILTER_QUERY_KEYS) {
    delete nextQuery[key];
  }

  const trimmedKeyword = keyword?.trim();
  if (trimmedKeyword) nextQuery.keyword = trimmedKeyword;
  if (sortField && sortField !== 'createdTime') nextQuery.sortField = sortField;
  if (sortOrder && sortOrder !== 'desc') nextQuery.sortOrder = sortOrder;

  const cleanAuthors = (authors || []).map((v) => String(v).trim()).filter(Boolean);
  if (cleanAuthors.length > 0) nextQuery.authors = cleanAuthors.join(',');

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

/**
 * 赛季多选下拉选项（按最新赛季倒序展示）
 */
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

/**
 * 组装带大类复选与分割线的分组标签下拉选项（参考 Codex 类型筛选）
 */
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
  return childValues.length > 0 && childValues.every((v) => browseFilter.value.data.tags.includes(v));
};

const isTagGroupIndeterminate = (childValues: string[] = []): boolean => {
  const count = childValues.filter((v) => browseFilter.value.data.tags.includes(v)).length;
  return count > 0 && count < childValues.length;
};

const toggleTagGroup = (childValues: string[] = []) => {
  const current = new Set(browseFilter.value.data.tags);
  const allSelected = isTagGroupAllSelected(childValues);
  if (allSelected) {
    childValues.forEach((v) => current.delete(v));
  } else {
    childValues.forEach((v) => current.add(v));
  }
  browseFilter.value.data.tags = Array.from(current);
};

const toggleSingleTag = (tagVal: string) => {
  const current = new Set(browseFilter.value.data.tags);
  if (current.has(tagVal)) {
    current.delete(tagVal);
  } else {
    current.add(tagVal);
  }
  browseFilter.value.data.tags = Array.from(current);
};

/**
 * 监听配装数据加载完成，批量触发每个 AssemblyWidget 的载入
 **/
watch(browseData, (newList: ResultData) => {
  if (newList && newList.data && newList.data.length > 0) {
    nextTick(() => {
      const processBatch = (index = 0) => {
        if (index >= newList.data.length) return;

        const widget = browseAssemblyWidgetRefs.value[index];
        if (widget?.onLoad) {
          widget
              .setSetting({
                assemblyUseVersion: newList.data[index]?.attr?.assemblyUseVersion,
                isShowItemName: newList.data[index]?.attr?.isShowItemName,
              })
              .onLoad(newList.data[index]?.assembly || {})
        }

        // requestAnimationFrame 继续处理下一个
        requestAnimationFrame(() => {
          processBatch(index + 1)
        })
      };

      processBatch()
    })
  }
}, {deep: true})

onMounted(() => {
  syncFilterFromRouteQuery();
  getBrowseList();
})

watch(() => route.query, () => {
  if (isSyncingRouteQuery) return;
  syncFilterFromRouteQuery();
  getBrowseList();
})

/**
 * 搜索并重置回第一页
 */
const onSearch = () => {
  browsePagination.value.page = 1;
  syncFilterToRouteQuery();
  getBrowseList();
};

/**
 * 分页切换并同步到 URL
 */
const onPageChange = () => {
  syncFilterToRouteQuery();
  getBrowseList();
};

/**
 * 清除搜索关键字并重新查询
 */
const onClearSearch = () => {
  browseFilter.value.data.keyword = '';
  onSearch();
};

/**
 * 获取配装列表
 */
const getBrowseList = async () => {
  try {
    browseLoading.value = true

    const {keyword, sortField, sortOrder, isHasPassword, createdStartAndEnd, updatedStartAndEnd, authors, seasons, tags} = browseFilter.value.data;
    const {page, pageSize} = browsePagination.value;

    let createdStart = createdStartAndEnd && createdStartAndEnd.split(',')[0] || null,
        createdEnd = createdStartAndEnd && createdStartAndEnd.split(',')[1] || null,
        updatedStart = updatedStartAndEnd && updatedStartAndEnd.split(',')[0] || null,
        updatedEnd = updatedStartAndEnd && updatedStartAndEnd.split(',')[1] || null;

    const extraQuery: Record<string, any> = {...route.query};
    for (const key of FILTER_QUERY_KEYS) {
      delete extraQuery[key];
    }

    const result = await apis.assemblyApi().getAssemblyList({
          ...extraQuery,
          page,
          pageSize,
          keyword: keyword?.trim() || undefined,
          sortField,
          sortOrder,
          isHasPassword,
          authors: authors && authors.length > 0 ? authors.join(',') : undefined,
          seasons: seasons && seasons.length > 0 ? seasons.join(',') : undefined,
          tags: tags && tags.length > 0 ? tags.join(',') : undefined,
          createdStart,
          createdEnd,
          updatedStart,
          updatedEnd,
        } as any),
        d = result.data;

    const resData = d?.data || d;
    browseData.value = {
      data: resData?.data || (Array.isArray(resData) ? resData : []),
      pagination: resData?.pagination || null,
    };
  } catch (e) {
    if (e instanceof ApiError) {
      const errContent = e.message || e.code;
      notice.error(t(`basic.tips.${e.code}`, {
        content: errContent,
        context: errContent
      }), {stack: e})
    } else {
      const errContent = e instanceof Error ? e.message : String(e);
      notice.error(t('basic.tips.error', {
        content: errContent,
        context: errContent
      }), {stack: e as Error})
    }
  } finally {
    browseLoading.value = false
  }
};
</script>

<template>
  <v-card height="200px" elevation="0">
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
          <v-breadcrumbs-item>{{ t('assembly.title') }}</v-breadcrumbs-item>
        </v-container>
      </v-breadcrumbs>
      <v-divider opacity=".01"></v-divider>

      <v-container class="position-relative">
        <div class="position-absolute top-0 right-0 opacity-10 d-flex ga-2">
          <v-icon icon="mdi-account-heart" size="120"></v-icon>
          <v-icon icon="mdi-assistant" size="120"></v-icon>
          <v-icon icon="mdi-ship-wheel" size="120"></v-icon>
        </div>
      </v-container>
    </template>
  </v-card>
  <v-divider opacity=".06"></v-divider>

  <v-container>
    <v-row align="center">
      <v-col>
        <v-text-field variant="plain"
                      v-model="browseFilter.data.keyword"
                      clearable
                      @keydown.enter="(e: KeyboardEvent) => !isImeComposing(e) && onSearch()"
                      @click:prepend="onSearch"
                      @click:clear="onClearSearch"
                      :placeholder="t('assembly.browse.search')">
          <template v-slot:prepend-inner>
            <v-icon icon="mdi-magnify"></v-icon>
          </template>
        </v-text-field>
      </v-col>
      <v-col cols="auto" class="d-flex ga-2">
        <v-btn to="/assembly/workshop" class="bg-amber text-black">{{ t('assembly.browse.newAssembly') }}</v-btn>
        <v-btn @click="getBrowseList">
          <v-icon icon="mdi-refresh" :class="[browseLoading ? 'spin-icon-load' : '']"></v-icon>
        </v-btn>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" md="3" lg="3">
        <!-- 配装筛选 S -->
        <AffixContainerView>
          <AffixBoxHasTitleView :disabled-title="true">
            <v-row no-gutters>
              <v-col cols="12">
                <v-select
                    tile
                    :label="t('assembly.browse.sort')"
                    v-model="browseFilter.data.sortField"
                    item-title="label"
                    item-value="value"
                    :items="browseFilter.assumption.timeRanges"></v-select>
              </v-col>
              <v-col cols="12">
                <v-select
                    tile
                    v-model="browseFilter.data.sortOrder"
                    item-title="label"
                    item-value="value"
                    :items="browseFilter.assumption.slotOrders"></v-select>
              </v-col>
              <div class="w-100 v-col-12">
                <v-expand-transition>
                  <div v-show="isShowMoreFilters">
                    <v-row no-gutters>
                      <v-col cols="12">
                        <v-combobox
                            tile
                            multiple
                            chips
                            closable-chips
                            clearable
                            hide-no-data
                            :items="[]"
                            :label="t('assembly.browse.filter.author')"
                            v-model="browseFilter.data.authors"></v-combobox>
                      </v-col>
                      <v-col cols="12">
                        <v-select
                            tile
                            multiple
                            chips
                            closable-chips
                            clearable
                            :label="t('assembly.browse.filter.season')"
                            v-model="browseFilter.data.seasons"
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
                            v-model="browseFilter.data.tags"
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
                                    :model-value="browseFilter.data.tags.includes(unwrapTagSelectItem(item).value)"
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
                            v-model="browsePagination.pageSize"
                            :items="PAGE_SIZE_OPTIONS"></v-select>
                      </v-col>
                    </v-row>
                  </div>
                </v-expand-transition>
              </div>
              <v-col cols="12" sm="6" md="6" lg="12">
                <div class="mb-4">
                  <p class="mb-2 ">{{ t('assembly.browse.createdTimeRange') }}</p>
                  <TimeFrame v-model="browseFilter.data.createdStartAndEnd" :allow-future="false" :allow-mode-switch="false"></TimeFrame>
                </div>
              </v-col>
              <v-col cols="12" sm="6" md="6" lg="12">
                <div class="mb-4">
                  <p class="mb-2 ">{{ t('assembly.browse.updatedTimeRange') }}</p>
                  <TimeFrame v-model="browseFilter.data.updatedStartAndEnd" :allow-future="false"></TimeFrame>
                </div>
              </v-col>
              <!--            <v-col cols="12" sm="6" md="6" lg="12">-->
              <!--              <v-checkbox density="compact" hide-details v-model="browseFilter.data.isHasPassword" :label="t('assembly.browse.includePasswordProtected')"></v-checkbox>-->
              <!--            </v-col>-->
            </v-row>

            <div class="d-flex align-center ga-2 mt-2">
              <v-btn class="flex-grow-1" @click="onSearch">
                {{ t('basic.button.submit') }}
              </v-btn>
              <v-btn
                  variant="tonal"
                  min-width="36"
                  width="36"
                  class="px-0"
                  :color="activeMoreFiltersCount > 0 ? 'amber' : undefined"
                  @click="isShowMoreFilters = !isShowMoreFilters">
                <v-badge
                    v-if="activeMoreFiltersCount > 0"
                    :content="activeMoreFiltersCount"
                    color="amber"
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

        <AdsWidget class="my-10" id="assembly-sidebar-browse"></AdsWidget>
      </v-col>
      <v-col cols="12" md="9" lg="9" class="position-relative" style="min-height: 400px;">
        <AdsWidget class="mb-5" id="assembly-browse-up"></AdsWidget>

        <v-row v-if="browseData.data && browseData.data.length > 0">
          <v-col cols="12" md="6" lg="6" v-for="(i, index) in browseData.data"
                 :key="i.uuid || index">
            <AssemblyTempCard :item="i" />
          </v-col>
        </v-row>

        <div class="w-100 py-10" v-else-if="!browseLoading">
          <EmptyView></EmptyView>
        </div>

        <v-overlay class="h-100 d-flex justify-center align-center bg-transparent"
                   contained
                   opacity="0"
                   :transition="false"
                   :z-index="10"
                   v-model="browseLoading">
          <Loading size="100"></Loading>
        </v-overlay>

        <!-- 分页 S -->
        <PaginationBar v-if="browseData.data && browseData.data.length > 0"
                       v-model:page="browsePagination.page"
                       :pagination="browseData.pagination"
                       class="mt-8"
                       @change="onPageChange" />
        <!-- 分页 E -->

        <AdsWidget id="assembly-browse-down"></AdsWidget>
      </v-col>
    </v-row>
  </v-container>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";
</style>
