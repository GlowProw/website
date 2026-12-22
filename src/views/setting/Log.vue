<script setup lang="ts">
import {computed, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";
import {useDisplay} from "vuetify/framework";
import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import EmptyView from "@/components/EmptyView.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";
import {ERROR_CODES, logError, useErrorLogger} from "@/assets/sripts/error_logger";
import {useNoticeStore} from "~/stores/noticeStore";
import HtmlLink from "@/components/HtmlLink.vue";
import TimeView from "@/components/TimeView.vue";

const {t} = useI18n();
const route = useRoute();
const router = useRouter();
const {mobile} = useDisplay();
const {CLIENT_ID, SESSION_ID, sessionLogs, exportLogsJSON, clearSessionLogs} = useErrorLogger();
const noticeStore = useNoticeStore();

const LOG_CATEGORIES = [
  'javascript',
  'promise',
  'vue',
  'network',
  'http',
  'router',
  'storage',
  'resource',
  'data',
] as const;

const filterMenuOpen = ref(false);
const selectedCategories = ref<string[]>([]);
const selectedPages = ref<string[]>([]);
const selectedCodes = ref<string[]>([]);
const selectedComponents = ref<string[]>([]);
const sortOrder = ref<'desc' | 'asc'>('desc');
const searchKeyword = ref('');
const expandedLogs = ref<string[]>([]);

/**
 * 提取日志 URL 的页面路径用于按页面筛选
 */
const normalizeLogPage = (rawUrl?: string): string => {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    return parsed.pathname || rawUrl;
  } catch {
    return rawUrl;
  }
};

const parseQueryList = (raw: unknown): string[] => {
  const arr = Array.isArray(raw) ? raw : [raw];
  const res: string[] = [];
  for (const entry of arr) {
    if (typeof entry !== 'string') continue;
    for (const part of entry.split(',')) {
      const k = part.trim();
      if (k && !res.includes(k)) {
        res.push(k);
      }
    }
  }
  return res;
};

const syncFiltersFromRoute = () => {
  const validCats = new Set<string>(LOG_CATEGORIES);
  selectedCategories.value = parseQueryList(route.query.type).filter((v) => validCats.has(v));
  selectedPages.value = parseQueryList(route.query.page);
  selectedCodes.value = parseQueryList(route.query.code);
  selectedComponents.value = parseQueryList(route.query.component);
  sortOrder.value = route.query.sort === 'asc' ? 'asc' : 'desc';
  searchKeyword.value = typeof route.query.keyword === 'string' ? route.query.keyword : '';
};

const syncFiltersToRoute = () => {
  const nextQuery = {...route.query};
  if (selectedCategories.value.length > 0) nextQuery.type = selectedCategories.value.join(',');
  else delete nextQuery.type;

  if (selectedPages.value.length > 0) nextQuery.page = selectedPages.value.join(',');
  else delete nextQuery.page;

  if (selectedCodes.value.length > 0) nextQuery.code = selectedCodes.value.join(',');
  else delete nextQuery.code;

  if (selectedComponents.value.length > 0) nextQuery.component = selectedComponents.value.join(',');
  else delete nextQuery.component;

  if (sortOrder.value !== 'desc') nextQuery.sort = sortOrder.value;
  else delete nextQuery.sort;

  const kw = searchKeyword.value.trim();
  if (kw) nextQuery.keyword = kw;
  else delete nextQuery.keyword;

  router.replace({query: nextQuery});
};

const hasActiveFilters = computed(() =>
  selectedCategories.value.length > 0 ||
  selectedPages.value.length > 0 ||
  selectedCodes.value.length > 0 ||
  selectedComponents.value.length > 0 ||
  sortOrder.value !== 'desc' ||
  searchKeyword.value.trim().length > 0
);

const onResetFilters = () => {
  selectedCategories.value = [];
  selectedPages.value = [];
  selectedCodes.value = [];
  selectedComponents.value = [];
  sortOrder.value = 'desc';
  searchKeyword.value = '';
  syncFiltersToRoute();
};

watch(() => route.query, () => {
  syncFiltersFromRoute();
});

onMounted(() => {
  syncFiltersFromRoute();
});

const toggleExpand = (id: string) => {
  const index = expandedLogs.value.indexOf(id);
  if (index >= 0) {
    expandedLogs.value.splice(index, 1);
  } else {
    expandedLogs.value.push(id);
  }
};

const isExpanded = (id: string) => expandedLogs.value.includes(id);

/**
 * 分类数量统计
 */
const categoryStats = computed(() => {
  const stats: Record<string, number> = {
    all: sessionLogs.value.length,
    network: 0,
    http: 0,
    javascript: 0,
    promise: 0,
    vue: 0,
    router: 0,
    storage: 0,
    resource: 0,
    data: 0
  };
  sessionLogs.value.forEach(log => {
    if (stats[log.category] !== undefined) {
      stats[log.category]++;
    }
  });
  return stats;
});

const categoryLabelMap = computed<Record<string, string>>(() => ({
  javascript: t('setting.log.categoryJs'),
  promise: t('setting.log.categoryPromise'),
  vue: t('setting.log.categoryVue'),
  network: t('setting.log.categoryNet'),
  http: 'HTTP',
  router: 'Router',
  storage: 'Storage',
  resource: 'Resource',
  data: 'Data',
}));

const categorySelectItems = computed(() =>
  LOG_CATEGORIES.map((cat) => ({
    value: cat,
    text: `${categoryLabelMap.value[cat] || cat} (${categoryStats.value[cat] || 0})`,
  }))
);

const pageSelectItems = computed(() => {
  const counts = new Map<string, number>();
  sessionLogs.value.forEach((log) => {
    const p = normalizeLogPage(log.url);
    if (p) counts.set(p, (counts.get(p) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([val, cnt]) => ({
    value: val,
    text: `${val} (${cnt})`,
  }));
});

const codeSelectItems = computed(() => {
  const counts = new Map<string, number>();
  sessionLogs.value.forEach((log) => {
    const c = String(log.code || '').trim();
    if (c) counts.set(c, (counts.get(c) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([val, cnt]) => ({
    value: val,
    text: `${val} (${cnt})`,
  }));
});

const componentSelectItems = computed(() => {
  const counts = new Map<string, number>();
  sessionLogs.value.forEach((log) => {
    const comp = String(log.component || '').trim();
    if (comp) counts.set(comp, (counts.get(comp) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([val, cnt]) => ({
    value: val,
    text: `${val} (${cnt})`,
  }));
});

const sortOrderOptions = computed(() => [
  {value: 'desc', text: t('assembly.browse.filter.desc')},
  {value: 'asc', text: t('assembly.browse.filter.asc')},
]);

/**
 * 依据多选分类、页面、错误代码、组件、关键字及创建时间排序筛选日志
 */
const filteredLogs = computed(() => {
  let list = [...sessionLogs.value];
  if (selectedCategories.value.length > 0) {
    const set = new Set(selectedCategories.value);
    list = list.filter(log => set.has(log.category));
  }
  if (selectedPages.value.length > 0) {
    const set = new Set(selectedPages.value);
    list = list.filter(log => set.has(normalizeLogPage(log.url)));
  }
  if (selectedCodes.value.length > 0) {
    const set = new Set(selectedCodes.value);
    list = list.filter(log => set.has(String(log.code || '').trim()));
  }
  if (selectedComponents.value.length > 0) {
    const set = new Set(selectedComponents.value);
    list = list.filter(log => set.has(String(log.component || '').trim()));
  }
  const kw = searchKeyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter(log =>
      String(log.message || '').toLowerCase().includes(kw) ||
      String(log.code || '').toLowerCase().includes(kw) ||
      String(log.component || '').toLowerCase().includes(kw) ||
      String(log.url || '').toLowerCase().includes(kw)
    );
  }
  list.sort((a, b) => {
    const ta = new Date(a.timestamp).getTime() || 0;
    const tb = new Date(b.timestamp).getTime() || 0;
    return sortOrder.value === 'asc' ? ta - tb : tb - ta;
  });
  return list;
});

/**
 * 模拟测试错误
 * @param type
 */
const triggerTestError = (type: 'net' | 'js' | 'promise' | 'vue') => {
  if (type === 'net') {
    logError(ERROR_CODES.GP_NET_001, '模拟网络连接超时 [Test Network Timeout]', 'Error: Failed to fetch\n    at fetch (api.ts:42)\n    at onClick (Button.vue:12)');
  } else if (type === 'js') {
    logError(ERROR_CODES.GP_JS_UNCAUGHT, 'TypeError: Cannot read property "undefined" of null', 'TypeError: Cannot read property "undefined" of null\n    at render (Log.vue:88)\n    at updateComponent (vue.runtime.esm-bundler.js:1542)');
  } else if (type === 'promise') {
    logError(ERROR_CODES.GP_PROMISE_UNHANDLED, 'Unhandled Rejection: Request failed with status 500', 'Error: Request failed with status 500\n    at axios.ts:108\n    at processTicksAndRejections');
  } else if (type === 'vue') {
    logError(ERROR_CODES.GP_VUE_LIFECYCLE, 'Vue Setup Executed with Unhandled Error', 'Error: Component Setup Failed\n    at setup (Widget.vue:15)\n    at callWithErrorHandling (vue.js:321)', 'TestComponent');
  }
};

/**
 * 触发 useNoticeStore 通知测试
 * @param type
 */
const triggerNoticeTest = (type: 'single' | 'queue' | 'net' | '4xx' | '5xx' | 'js' | 'persistent' | 'persistentQueue') => {
  if (type === 'single') {
    noticeStore.info('这是一条常规提示通知测试消息', {title: '普通提示', mode: 'minimal'});
  } else if (type === 'queue') {
    noticeStore.success('操作已成功执行并同步到云端', {title: '成功'});
    noticeStore.warning('当前偏好配置发生了变动，请留意保存', {title: '警告'});
    noticeStore.error('尝试连接远程搜索 Worker 失败', {title: '故障通知'});
  } else if (type === 'net') {
    noticeStore.error('客户端无法连接远程服务器或网络请求发送失败 (GP_NET_001)', {
      title: '网络连接异常',
      errorCode: ERROR_CODES.GP_NET_001,
      stack: new Error('TypeError: Failed to fetch\n    at XMLHttpRequest.send (http.ts:128)\n    at getSmugglersReport (smugglers_service.ts:42)')
    });
  } else if (type === '4xx') {
    noticeStore.error('请求已被服务器拒绝，HTTP 400 Bad Request / 认证失效 (GP_HTTP_4XX)', {
      title: '客户端请求错误',
      errorCode: ERROR_CODES.GP_HTTP_4XX,
      stack: new Error('ApiError: Request failed with status code 400\n    at createError (AxiosError.js:45)\n    at settle (settle.js:18)')
    });
  } else if (type === '5xx') {
    noticeStore.error('后端服务器在处理请求时遭遇内部未捕获故障 (GP_HTTP_5XX)', {
      title: '服务端响应异常',
      errorCode: ERROR_CODES.GP_HTTP_5XX,
      stack: new Error('ApiError: 500 Internal Server Error\n    at processResponse (api-util.ts:25)\n    at async getAssemblyItem (assembly_service.ts:88)')
    });
  } else if (type === 'js') {
    noticeStore.error('Uncaught TypeError: Cannot read properties of undefined (reading "title")', {
      title: 'JS 未捕获运行时异常',
      errorCode: ERROR_CODES.GP_JS_UNCAUGHT,
      stack: new Error('TypeError: Cannot read properties of undefined (reading "title")\n    at AppMessageWidget.vue:150\n    at renderComponentRoot (vue.esm-bundler.js:890)')
    });
  } else if (type === 'persistent') {
    noticeStore.error('此错误弹窗没有倒计时器（timeout: 0），不会自动倒计时消退！必须主动点击右上角 ✕ 按钮关闭。', {
      title: '常驻错误通知 (无定时器)',
      timeout: 0,
      errorCode: ERROR_CODES.GP_HTTP_5XX,
      stack: new Error('Persistent Error Notification Test Stack Trace\n    at triggerNoticeTest (Log.vue:80)')
    });
  } else if (type === 'persistentQueue') {
    noticeStore.error('【第 1 条 - 无定时器】必须主动点击右上角 ✕ 关掉我！关掉后第 2 条通知才会开始倒计时！', {
      title: '第 1 条：常驻通知 (无定时器)',
      timeout: 0,
      errorCode: ERROR_CODES.GP_NET_001,
      stack: new Error('Queue Item 1 (Persistent Manual Close)')
    });
    noticeStore.warning('【第 2 条 - 5秒倒计时】第 1 条被手动关闭后，我才成功显示并开始倒计时！', {
      title: '第 2 条：定时通知 (5秒倒计时)',
      timeout: 5000
    });
  }
};

/**
 * 复制客户端 ID
 */
const copyClientId = () => {
  navigator.clipboard.writeText(CLIENT_ID);
};
</script>

<template>
  <v-row>
    <!-- 客户端会话与导出信息 S -->
    <v-col cols="12" lg="4">
      <AffixBoxHasTitleView>
        <p class="text-caption opacity-60 mb-4">
          {{ t('setting.log.description') }}
        </p>

        <v-card class="pa-3 mb-4">
          <div class="text-caption text-grey">{{ t('setting.log.clientId') }}</div>
          <div class="d-flex align-center justify-space-between mt-1">
            <span class="font-weight-bold text-caption text-truncate" :title="CLIENT_ID">{{ CLIENT_ID }}</span>
            <v-btn icon="mdi-content-copy" variant="text" density="compact" size="small" @click="copyClientId"></v-btn>
          </div>

          <v-divider class="my-2"></v-divider>

          <div class="text-caption text-grey">{{ t('setting.log.sessionId') }}</div>
          <div class="font-weight-bold text-caption text-truncate mt-1" :title="SESSION_ID">{{ SESSION_ID }}</div>
        </v-card>

        <v-row class="mb-4" align="center">
          <v-col cols="12">
            <v-btn block color="var(--main-color)" prepend-icon="mdi-download" @click="exportLogsJSON">
              {{ t('setting.log.exportBtn') }}
            </v-btn>
          </v-col>
        </v-row>

        <v-divider class="my-6"></v-divider>

        <div class="text-subtitle-2 mb-2">{{ t('setting.log.testTitle') }}</div>
        <div class="d-flex flex-wrap ga-2 mb-4">
          <v-btn size="x-small" variant="tonal" @click="triggerTestError('net')">{{ t('setting.log.netError') }}</v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerTestError('js')">{{ t('setting.log.jsError') }}</v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerTestError('promise')">{{ t('setting.log.promiseError') }}</v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerTestError('vue')">{{ t('setting.log.vueError') }}</v-btn>
        </div>

        <div class="text-subtitle-2 mb-2">{{ t('setting.log.noticeTestTitle') }}</div>
        <div class="d-flex flex-wrap ga-2 mb-2">
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('single')">
            {{ t('setting.log.testSingleNotice') }}
          </v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('queue')">
            {{ t('setting.log.testQueueNotice') }}
          </v-btn>
        </div>
        <div class="d-flex flex-wrap ga-2 mb-2">
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('net')">
            {{ t('setting.log.testNoticeNetError') }}
          </v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('4xx')">
            {{ t('setting.log.testNotice4xxError') }}
          </v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('5xx')">
            {{ t('setting.log.testNotice5xxError') }}
          </v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('js')">
            {{ t('setting.log.testNoticeJsError') }}
          </v-btn>
        </div>
        <div class="d-flex flex-wrap ga-2">
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('persistent')">
            {{ t('setting.log.testNoticePersistent') }}
          </v-btn>
          <v-btn size="x-small" variant="tonal" @click="triggerNoticeTest('persistentQueue')">
            {{ t('setting.log.testNoticePersistentQueue') }}
          </v-btn>
        </div>

        <template v-slot:title>
          {{ t('setting.log.infoTitle') }}
        </template>
      </AffixBoxHasTitleView>
    </v-col>
    <!-- 客户端会话与导出信息 E -->

    <!-- 日志明细列表 S -->
    <v-col cols="12" lg="8">
      <AffixBoxHasTitleView>
        <!-- 筛选栏 S -->
        <v-row align="center" class="mb-4">
          <v-col cols="auto">
            <v-icon>mdi-format-list-bulleted-type</v-icon>
          </v-col>
          <v-col>
            <v-divider opacity=".2" thickness="2"></v-divider>
          </v-col>
          <v-col cols="auto">
            <v-icon-btn
                variant="text"
                @click="clearSessionLogs"
                :disabled="sessionLogs.length === 0"
                :title="t('setting.log.clearBtn')">
              <v-icon>mdi-delete-outline</v-icon>
            </v-icon-btn>
          </v-col>
          <v-divider vertical inset></v-divider>
          <v-col cols="auto">
            <v-menu v-model="filterMenuOpen"
                    open-on-click
                    :close-on-content-click="false">
              <template v-slot:activator="{ props }">
                <div v-bind="props" class="cursor-pointer d-flex align-center">
                  <v-icon :color="hasActiveFilters ? 'amber' : undefined">
                    {{ hasActiveFilters ? 'mdi-filter' : 'mdi-filter-outline' }}
                  </v-icon>
                  <v-icon>mdi-dots-vertical</v-icon>
                </div>
              </template>

              <v-card border :min-width="mobile ? '100%' : 350" :width="mobile ? '100%' : 580" class="pa-2" rounded="lg">
                <v-card-title class="py-8 text-center bg-black mb-4 rounded-lg">
                  <v-icon size="64" :color="hasActiveFilters ? 'amber' : undefined">
                    {{ hasActiveFilters ? 'mdi-filter' : 'mdi-filter-outline' }}
                  </v-icon>
                </v-card-title>

                <v-card-text class="px-5 overflow-y-auto" style="max-height: 65vh;">
                  <VerticalScrollList :is-indicator="false">
                    <v-row>
                      <v-col cols="12">
                        <v-text-field
                            v-model="searchKeyword"
                            :placeholder="t('basic.button.search')"
                            hide-details
                            variant="filled"
                            density="comfortable"
                            clearable
                            @update:model-value="syncFiltersToRoute">
                          <template v-slot:append-inner>
                            <v-icon icon="mdi-magnify"></v-icon>
                          </template>
                        </v-text-field>
                      </v-col>

                      <v-col cols="12">
                        <div class="mb-2">{{ t('codex.filter.byType') }} ({{ categorySelectItems.length }})</div>
                        <v-select
                            v-model="selectedCategories"
                            :items="categorySelectItems"
                            item-value="value"
                            item-title="text"
                            variant="filled"
                            density="comfortable"
                            :placeholder="t('codex.filter.byType')"
                            hide-details
                            multiple
                            chips
                            closable-chips
                            clearable
                            @update:model-value="syncFiltersToRoute">
                        </v-select>
                      </v-col>

                      <v-col cols="12">
                        <div class="mb-2">{{ t('setting.log.filterPage') }} ({{ pageSelectItems.length }})</div>
                        <v-select
                            v-model="selectedPages"
                            :items="pageSelectItems"
                            item-value="value"
                            item-title="text"
                            variant="filled"
                            density="comfortable"
                            :disabled="pageSelectItems.length === 0"
                            :placeholder="t('setting.log.filterPage')"
                            hide-details
                            multiple
                            chips
                            closable-chips
                            clearable
                            @update:model-value="syncFiltersToRoute">
                        </v-select>
                      </v-col>

                      <v-col cols="12">
                        <div class="mb-2">{{ t('setting.log.filterErrorCode') }} ({{ codeSelectItems.length }})</div>
                        <v-select
                            v-model="selectedCodes"
                            :items="codeSelectItems"
                            item-value="value"
                            item-title="text"
                            variant="filled"
                            density="comfortable"
                            :disabled="codeSelectItems.length === 0"
                            :placeholder="t('setting.log.filterErrorCode')"
                            hide-details
                            multiple
                            chips
                            closable-chips
                            clearable
                            @update:model-value="syncFiltersToRoute">
                        </v-select>
                      </v-col>

                      <v-col cols="12">
                        <div class="mb-2">{{ t('setting.log.filterComponent') }} ({{ componentSelectItems.length }})</div>
                        <v-select
                            v-model="selectedComponents"
                            :items="componentSelectItems"
                            item-value="value"
                            item-title="text"
                            variant="filled"
                            density="comfortable"
                            :disabled="componentSelectItems.length === 0"
                            :placeholder="t('setting.log.filterComponent')"
                            hide-details
                            multiple
                            chips
                            closable-chips
                            clearable
                            @update:model-value="syncFiltersToRoute">
                        </v-select>
                      </v-col>

                      <v-col cols="12">
                        <div class="mb-2">{{ t('setting.log.sortCreatedTime') }}</div>
                        <v-select
                            v-model="sortOrder"
                            :items="sortOrderOptions"
                            item-value="value"
                            item-title="text"
                            variant="filled"
                            density="comfortable"
                            hide-details
                            @update:model-value="syncFiltersToRoute">
                        </v-select>
                      </v-col>
                    </v-row>
                  </VerticalScrollList>
                </v-card-text>

                <v-card-actions class="px-5 pt-2">
                  <v-btn
                      variant="text"
                      :disabled="!hasActiveFilters"
                      @click="onResetFilters">
                    {{ t('basic.button.reset') }}
                  </v-btn>
                  <v-spacer></v-spacer>
                  <v-btn color="amber" variant="tonal" @click="filterMenuOpen = false">
                    {{ t('basic.button.close') }}
                  </v-btn>
                </v-card-actions>
              </v-card>
            </v-menu>
          </v-col>
        </v-row>
        <!-- 筛选栏 E -->

        <!-- 日志条目 S -->
        <div v-if="filteredLogs.length > 0" class="log-list">
          <v-card
              v-for="log in filteredLogs"
              :key="log.id"
              class="mb-3 pa-3 bg-black"
              density="compact"
              variant="text">
            <div class="d-flex align-center justify-space-between">
              <div class="d-flex align-center ga-2">
                <v-chip size="x-small" color="error" label class="font-weight-bold">
                  {{ log.code }}
                </v-chip>
                <span class="font-weight-bold text-subtitle-2">{{ log.titleKey ? t(log.titleKey) : (log.title || log.code) }}</span>
                <v-chip v-if="log.component" size="x-small" variant="outlined">
                  {{ log.component }}
                </v-chip>
              </div>
              <span class="text-caption opacity-50">
                <TimeView :time="log.timestamp"></TimeView>
              </span>
            </div>

            <v-card border variant="text" class="mt-2 text-body-2 font-weight-regular text-pre-wrap font-monospace bg-black pa-2 rounded">
              {{ log.message }}
            </v-card>

            <div class="d-flex align-center justify-space-between mt-2">
              <span class="text-caption opacity-50 text-truncate" style="max-width: 400px;" :title="log.url">
                <HtmlLink :href="log.url"></HtmlLink>
              </span>

              <v-btn
                  v-if="log.stack"
                  size="x-small"
                  variant="text"
                  :append-icon="isExpanded(log.id) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
                  @click="toggleExpand(log.id)">
                {{ isExpanded(log.id) ? t('setting.log.collapseStack') : t('setting.log.expandStack') }}
              </v-btn>
            </div>

            <!-- 堆栈明细 S -->
            <v-expand-transition>
              <div v-if="isExpanded(log.id) && log.stack" >
                <v-divider class="my-2"></v-divider>
                <div class="text-caption opacity-70 mb-1 font-weight-bold">{{ t('setting.log.stackTraceTitle') }}</div>
                <pre class="pa-2 bg-grey-darken-4 rounded text-caption font-monospace overflow-x-auto" style="max-height: 250px;">{{ log.stack }}</pre>
              </div>
            </v-expand-transition>
            <!-- 堆栈明细 E -->
          </v-card>
        </div>
        <div v-else class="py-8">
          <EmptyView>
            <template v-slot:description>
              <p class="text-center">{{ t('setting.log.emptyState') }}</p>
            </template>
          </EmptyView>
        </div>
        <!-- 日志条目 E -->

        <template v-slot:title>
          {{ t('setting.log.title') }} ({{ filteredLogs.length }})
        </template>
      </AffixBoxHasTitleView>
    </v-col>
    <!-- 日志明细列表 E -->
  </v-row>
</template>

<style scoped lang="less">
.font-monospace {
  font-family: monospace, 'Courier New', Courier;
}

.text-pre-wrap {
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
