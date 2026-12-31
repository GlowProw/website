<script setup lang="ts">
import '@scalar/api-reference/style.css';
import {createApiReference} from '@scalar/api-reference';
import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import {useAuthStore} from "~/stores/userAccountStore";

import {conf, http} from "@/assets/sripts";
import {generateAuthGpHeader} from "@/assets/sripts/fingerprint_auth";
import scalarCustomCss from "@/assets/styles/scalar.less?raw";
import type {ApiTab} from "@/assets/types/views";

import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import Loading from "@/components/Loading.vue";
import Silk from "@/components/Silk.vue";

const {t, locale} = useI18n();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const loading = ref(true);
const error = ref<string | null>(null);
const scalarContainerRef = ref<HTMLElement | null>(null);
const validTabs: ApiTab[] = ['backend', 'assets', 'lang'];

const getTabFromRoute = (): ApiTab => {
  const queryTab = route.query.tab;

  if (typeof queryTab === 'string' && validTabs.includes(queryTab as ApiTab)) {
    return queryTab as ApiTab;
  }

  return 'backend';
};

const activeTab = ref<ApiTab>(getTabFromRoute());
const specUrl = computed(() => {
  const base = http.globalUrl?.location || '/api/';
  return `${base.replace(/\/+$/, '')}/openapi.json`;
});
const apiTabs = computed(() => [
  {value: 'backend' as const, label: t('apps.apiDocs.tabs.backend')},
  {value: 'assets' as const, label: t('apps.apiDocs.tabs.assets')},
  {value: 'lang' as const, label: t('apps.apiDocs.tabs.lang')},
]);
const assetsSpecUrl = '/openApi/assets-api.json';
const langSpecUrl = '/openApi/lang-api.json';

let scalarInstance: any = null;
let abortController: AbortController | null = null;

/**
 * 基于全局配置计算API发起请求的目标服务器地址
 */
const apiBaseOrigin = computed(() => {
  const prod = (conf.CONF.child as any)[conf.CONF.requestProductionName];

  if (!prod) return 'https://api.glow-prow.top';

  const portStr = prod.port ? `:${prod.port}` : '';

  return `${prod.protocol || 'https'}://${prod.host}${portStr}`;
});

watch(activeTab, (newTab) => {
  // 监听 activeTab 变化，同步更新 URL query 参数 ?tab= 并重新渲染
  if (route.query.tab !== newTab) {
    router.replace({query: {...route.query, tab: newTab}});
  }

  initScalar();
});

watch(() => route.query.tab, (newTabQuery) => {
  // 监听 URL query 变化，同步 activeTab
  if (typeof newTabQuery === 'string' && validTabs.includes(newTabQuery as ApiTab)) {
    activeTab.value = newTabQuery as ApiTab;
  }
});

watch(locale, () => {
  initScalar();
});

onMounted(() => {
  initScalar();
});

onUnmounted(() => {
  abortController?.abort();

  if (scalarInstance?.destroy) {
    try {
      scalarInstance.destroy();
    } catch (_) {
    }
    scalarInstance = null;
  }
});

/**
 * 初始化实例
 */
const initScalar = async () => {
  if (typeof window === 'undefined') return;

  try {
    loading.value = true;
    error.value = null;

    abortController?.abort();
    abortController = new AbortController();

    const authGpHeader = generateAuthGpHeader();
    const userToken = authStore.user?.token || '';
    const isBackend = activeTab.value === 'backend';

    let specification: any;

    if (isBackend) {
      try {
        const response = await fetch(specUrl.value, {
          signal: abortController.signal,
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'x-auth-gp': authGpHeader,
            'x-lang': locale.value
          }
        });

        if (!response.ok) {
          throw new Error(`OpenAPI 规范请求返回 HTTP ${response.status} ${response.statusText}`);
        }

        const ct = response.headers.get('content-type');

        if (!ct.includes('application/json')) {
          throw new Error(`OpenAPI 规范响应 Content-Type 异常（${ct}），接口可能被 CDN/路由规则拦截`);
        }
        specification = await response.json();

      } catch (fetchErr: any) {
        if (fetchErr instanceof DOMException && fetchErr.name === 'AbortError') return;

        // 给用户更可读的错误提示
        const msg = fetchErr?.message || String(fetchErr);

        if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
          throw new Error(`无法连接到 API 服务器 (${apiBaseOrigin.value})，请检查网络或 CORS 配置`);
        }

        throw fetchErr;
      }
    } else {
      // 静态文件，直接从同源 public 目录加载
      const targetUrl = activeTab.value === 'assets' ? assetsSpecUrl : langSpecUrl;
      const response = await fetch(targetUrl, {signal: abortController.signal});
      if (!response.ok) throw new Error(`OpenAPI 规范加载失败 HTTP ${response.status}`);

      specification = await response.json();
    }

    // 仅后端需要注入服务器地址与认证
    if (isBackend) {
      specification.servers = [
        {
          url: apiBaseOrigin.value,
          description: 'API Host'
        }
      ];
      delete (specification as any).host;
      delete (specification as any).basePath;

      specification.components = specification.components || {};
      specification.components.securitySchemes = {
        'x-token': {
          type: 'apiKey',
          name: 'x-token',
          in: 'header',
        },
        'x-auth-gp': {
          type: 'apiKey',
          name: 'x-auth-gp',
          in: 'header',
        },
        'x-lang': {
          type: 'apiKey',
          name: 'x-lang',
          in: 'header',
          description: 'Language from webpage'
        },
        ...((specification.components as any).securitySchemes || {})
      };
    }

    if (specification.info) {
      specification.info.title = '';
      specification.info.description = '';
    }

    const container = scalarContainerRef.value || document.getElementById('val-api-reference');
    if (!container) return;

    // 清理旧实例与旧内容
    if (scalarInstance?.destroy) {
      try {
        scalarInstance.destroy();
      } catch (_) {
      }
      scalarInstance = null;
    }
    container.replaceChildren();

    const scalarConfig: any = {
      content: specification,
      localization: {
        locale: locale.value
      },
      layout: 'classic',
      darkMode: true,
      hideDarkModeToggle: true,
      hideDownloadButton: true,
      hideModels: true,
      hideSearch: true,
      showDeveloperTools: 'never',
      withDefaultFonts: false,
      showOperationId: false,
      customCss: scalarCustomCss,
      snapOffset: 160,
    };

    if (isBackend) {
      scalarConfig.servers = [
        {
          url: apiBaseOrigin.value,
          description: 'API Host'
        }
      ];
      scalarConfig.authentication = {
        preferredSecurityScheme: 'x-token',
        apiKey: {
          token: userToken
        },
        securitySchemes: {
          'x-token': {
            value: userToken
          },
          'x-auth-gp': {
            value: authGpHeader
          },
          'x-lang': {
            value: locale.value
          }
        }
      };
    } else {
      scalarConfig.servers = specification.servers || [];
    }

    scalarInstance = createApiReference(container, scalarConfig);

    loading.value = false;
  } catch (err: any) {
    if (err instanceof DOMException && err.name === 'AbortError') return;

    console.error('[Scalar] 初始化文档失败:', err);
    error.value = err?.message || '加载 OpenAPI 规范失败';
    loading.value = false;
  }
};

defineOptions({
  name: 'ApiDocsView'
});
</script>

<template>
  <div>
    <v-card height="200px" class="header-card">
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
            <v-breadcrumbs-item to="/apps">{{ t('apps.title') }}</v-breadcrumbs-item>
            <v-breadcrumbs-divider></v-breadcrumbs-divider>
            <v-breadcrumbs-item>{{ t('apps.apiDocs.name') }}</v-breadcrumbs-item>
          </v-container>
        </v-breadcrumbs>
        <v-divider opacity=".01"></v-divider>

        <v-container class="position-relative">
          <div class="position-absolute top-0 right-0 opacity-10 d-flex ga-2">
            <v-icon icon="mdi-api" size="120"></v-icon>
            <v-icon icon="mdi-code-json" size="120"></v-icon>
          </div>
        </v-container>
      </template>
    </v-card>
    <v-divider opacity=".06"></v-divider>

    <v-container class="py-0">
      <v-row>
        <v-col cols="12">
          <v-tabs
              stacked
              align-tabs="center"
              color="var(--main-color)"
              item-value="value.value"
              v-model="activeTab">
            <v-tab
                v-for="tab in apiTabs"
                :key="tab.value"
                :text="tab.label"
                :value="tab.value">
              {{ tab.label }}
            </v-tab>
          </v-tabs>
        </v-col>
      </v-row>
    </v-container>
    <v-divider></v-divider>

    <v-container>
      <v-row>
        <v-col cols="12" lg="3">
          <AffixBoxHasTitleView>
            <p class="text-subtitle-1 text-medium-emphasis mb-5">
              {{ t('apps.apiDocs.intro1') }}
            </p>

            <p class="text-subtitle-1 text-medium-emphasis mb-5">
              {{ t('apps.apiDocs.intro2') }}
            </p>
            <template v-slot:title>{{ t('apps.apiDocs.descriptionTitle') }}</template>
          </AffixBoxHasTitleView>
        </v-col>

        <v-col cols="12" lg="9">
          <AffixBoxHasTitleView>
            <div class="scalar-wrapper position-relative">
              <div v-if="loading" class="py-16 text-center">
                <Loading size="120"></Loading>
              </div>

              <!-- 错误提示 -->
              <div v-if="error" class="py-16 text-center px-4">
                <v-alert
                    type="warning"
                    variant="tonal"
                    max-width="600"
                    class="mx-auto mb-4 text-start">
                  <p class="font-weight-bold mb-1">{{ t('apps.apiDocs.loadError') }}</p>
                  <p class="text-caption opacity-80">{{ error }}</p>
                </v-alert>
                <v-btn color="amber" variant="tonal" prepend-icon="mdi-refresh" @click="initScalar">
                  {{ t('apps.apiDocs.retry') }}
                </v-btn>
              </div>

              <!-- 容器 S -->
              <div
                  id="val-api-reference"
                  ref="scalarContainerRef"
                  class="scalar-container"
                  v-show="!loading && !error">
              </div>
              <!-- 容器 E -->
            </div>

            <template v-slot:title>
              {{ t('apps.apiDocs.apisTitle') }}
            </template>
          </AffixBoxHasTitleView>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>

<style scoped lang="less">
@import url(@/assets/styles/scalar.less);

.scalar-wrapper {
  min-height: 100vh;
  position: relative;
  background-color: transparent;
}
</style>
