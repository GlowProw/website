<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";

import {useAppStore} from "~/stores/appStore";

import {appFuns, appNavs} from "@/assets/sripts/index";
import {accountMenuGroups} from "@/assets/sripts/nav_menu";

import I18nWidget from "./i18nWidget.vue";
import HorizontalScrollList from "@/components/HorizontalScrollList.vue";
import HtmlLink from "@/components/HtmlLink.vue";
import Logo from "@/components/Logo.vue";
import ServiceProviderWidget from "@/components/ServiceProviderWidget.vue";

const {t, locale} = useI18n(),
    appStore = useAppStore()

defineOptions({
  name: 'Footer'
})

type FooterBlockId = 'service' | 'community' | 'contact' | 'support' | 'account';

// 瀑布流区块顺序，依次放入当前最矮的一列
const footerBlockOrder: FooterBlockId[] = ['service', 'community', 'contact', 'support', 'account'];
const waterfallRef = ref<HTMLElement | null>(null);
const waterfallColumnCount = ref(3);
const waterfallColumns = ref<FooterBlockId[][]>([['service', 'support'], ['community'], ['contact'], ['account']]);
const blockRefs = new Map<FooterBlockId, HTMLElement>();
let waterfallResizeObserver: ResizeObserver | null = null;
let waterfallLastWidth = 0;
let relayoutRaf: number | null = null;

// 页脚账户空间菜单链接，按当前语言补齐路由前缀
const footerAccountLinks = computed(() => accountMenuGroups.map(group => ({
  title: group.name,
  href: `/${locale.value}${group.path}`
})));

/**
 * 记录区块 DOM，用于测量实际高度
 *
 * @param id 区块标识
 */
const setBlockRef = (id: FooterBlockId) => (el: any) => {
  if (el) {
    blockRefs.set(id, el as HTMLElement);
  } else {
    blockRefs.delete(id);
  }
};

/**
 * 根据容器宽度决定瀑布流列数
 *
 * @param width 瀑布流容器宽度
 */
const getWaterfallColumnCount = (width: number): number => {
  if (width >= 540) return 3;
  if (width >= 340) return 2;
  return 1;
};

/**
 * 把区块依次放入当前最矮的一列
 *
 * @param cols 列数
 * @param heights 各区块测量高度
 */
const distributeBlocks = (cols: number, heights: Record<FooterBlockId, number>): FooterBlockId[][] => {
  const columns: FooterBlockId[][] = Array.from({length: cols}, () => []);
  const colHeights = new Array(cols).fill(0);

  for (const id of footerBlockOrder) {
    let target = 0;
    for (let i = 1; i < cols; i++) {
      if (colHeights[i] < colHeights[target]) target = i;
    }
    columns[target].push(id);
    colHeights[target] += (heights[id] || 0) + 24;
  }

  return columns;
};

/**
 * 测量当前已渲染区块的高度
 */
const measureBlockHeights = (): Record<FooterBlockId, number> => {
  const heights = {} as Record<FooterBlockId, number>;
  for (const id of footerBlockOrder) {
    const el = blockRefs.get(id);
    heights[id] = el ? el.getBoundingClientRect().height : 0;
  }
  return heights;
};

/**
 * 重新计算列数并按最矮列分配区块
 */
const relayoutWaterfall = async () => {
  const container = waterfallRef.value;
  if (!container) return;

  const width = container.clientWidth;
  if (!width) return;
  waterfallLastWidth = width;

  const cols = getWaterfallColumnCount(width);
  const heights = measureBlockHeights();
  const hasMeasuredHeight = footerBlockOrder.some(id => heights[id] > 0);

  if (cols !== waterfallColumnCount.value) {
    waterfallColumnCount.value = cols;
    // 列数变化后先用已有高度分配一次，保证所有区块仍在 DOM 中可被测量
    waterfallColumns.value = distributeBlocks(
        cols,
        hasMeasuredHeight ? heights : {service: 220, community: 280, contact: 220, support: 140, account: 180}
    );
    await nextTick();
  }

  waterfallColumns.value = distributeBlocks(cols, measureBlockHeights());
};

/**
 * 合并同帧内的多次重排请求
 */
const scheduleWaterfallRelayout = () => {
  if (relayoutRaf !== null) cancelAnimationFrame(relayoutRaf);
  relayoutRaf = requestAnimationFrame(() => {
    relayoutRaf = null;
    relayoutWaterfall();
  });
};

watch(locale, () => scheduleWaterfallRelayout());

onMounted(async () => {
  await nextTick();
  relayoutWaterfall();

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => scheduleWaterfallRelayout());
  }

  if (typeof ResizeObserver !== 'undefined' && waterfallRef.value) {
    waterfallResizeObserver = new ResizeObserver(() => {
      const width = waterfallRef.value?.clientWidth || 0;
      if (!width || width === waterfallLastWidth) return;
      scheduleWaterfallRelayout();
    });
    waterfallResizeObserver.observe(waterfallRef.value);
  }

  window.addEventListener('resize', scheduleWaterfallRelayout, {passive: true});
});

onUnmounted(() => {
  if (relayoutRaf !== null) {
    cancelAnimationFrame(relayoutRaf);
    relayoutRaf = null;
  }
  if (waterfallResizeObserver) {
    waterfallResizeObserver.disconnect();
    waterfallResizeObserver = null;
  }
  window.removeEventListener('resize', scheduleWaterfallRelayout);
});
</script>

<template>
  <footer class="footer bg-black border-t" v-if="!appStore?.isPwaInstalled">
    <v-container class="pt-0">
      <footer class="mt-10 mb-10">
        <v-row>
          <v-col cols="12" sm="12" md="4" lg="3" order="3" order-sm="3" order-md="1" order-lg="1">
            <Logo size="60" class="ml-n2"></Logo>
            <h2 class="mt-2 u">
              {{ t('name') }}
            </h2>
            <p class="mb-3 mt-1 opacity-80">{{ t('footer.basic.description') }}</p>
            <p class="opacity-60 mt-2">@2025-{{ new Date().getFullYear() }} {{ t('name') }}</p>
          </v-col>
          <v-col cols="12" sm="12" md="6" lg="7" order="1" order-sm="1" order-md="2" order-lg="2">
            <div class="footer-waterfall" ref="waterfallRef">
              <div
                  v-for="(column, columnIndex) in waterfallColumns"
                  :key="columnIndex"
                  class="footer-waterfall-column">
                <div
                    v-for="blockId in column"
                    :key="blockId"
                    :ref="setBlockRef(blockId)"
                    class="footer-waterfall-block">
                  <template v-if="blockId === 'service'">
                    <b class="text-amber">{{ t('footer.col1.title') }}</b>
                    <ul class="ga-2">
                      <li v-for="(fun, funIndex) in appFuns.list"
                          :key="funIndex"
                          class="d-inline-flex mr-2 v-col-auto pa-0"
                          :class="{'opacity-40':!fun.to }">
                        <HtmlLink
                            :is-icon="false"
                            :is-iframe-show="false"
                            :href="fun.to" target="_blank">
                          {{ t(fun.title) }}
                        </HtmlLink>
                      </li>
                      <v-divider class="my-3"></v-divider>
                      <li>
                        <HtmlLink
                            :is-icon="false"
                            :is-iframe-show="false"
                            href="/search" target="_blank">
                          {{ t('search.title') }}
                        </HtmlLink>
                      </li>
                    </ul>
                  </template>
                  <template v-else-if="blockId === 'community'">
                    <b class="text-amber">{{ t('footer.col2.title') }}</b>
                    <ul>
                      <li>
                        <HtmlLink
                            :is-iframe-show="false"
                            target="_blank" href="https://kook.vip/2s0eQP">
                          {{ t('footer.col2.kook') }}
                        </HtmlLink>
                      </li>
                      <li>
                        <HtmlLink
                            :is-iframe-show="false"
                            href="https://tieba.baidu.com/p/9886565445" target="_blank">
                          {{ t('footer.col2.baiduTieBa') }}
                        </HtmlLink>
                      </li>
                      <li>
                        <HtmlLink
                            :is-iframe-show="false"
                            href="https://www.xiaoheihe.cn/app/bbs/link/160752071" target="_blank">
                          {{ t('footer.col2.xiaoheihe') }}
                        </HtmlLink>
                      </li>
                    </ul>

                    <v-divider class="my-3"></v-divider>

                    <ul>
                      <li
                          class="hidden-sm hidden-xs"
                          v-for="(nav, navIndex) in appNavs.list" :key="navIndex">
                        <HtmlLink
                            :is-iframe-show="false"
                            :href="nav.href"
                            target="_blank">
                          {{ t(nav.title) }}
                        </HtmlLink>
                      </li>
                    </ul>
                  </template>
                  <template v-else-if="blockId === 'contact'">
                    <b class="text-amber">{{ t('footer.col3.title') }}</b>
                    <ul>
                      <li v-for="(service, serviceIndex) in appNavs.services" :key="serviceIndex">
                        <HtmlLink
                            :is-icon="false"
                            :is-iframe-show="false"
                            :href="service.href" target="_blank">
                          {{ t(service.title) }}
                        </HtmlLink>
                      </li>
                    </ul>
                  </template>
                  <template v-else-if="blockId === 'support'">
                    <b class="text-amber">{{ t('footer.col4.title') }}</b>
                    <ul>
                      <li v-for="(item, itemIndex) in appNavs.support" :key="itemIndex">
                        <HtmlLink
                            :is-icon="false"
                            :is-iframe-show="false"
                            :href="item.href" target="_blank">
                          {{ t(item.title) }}
                        </HtmlLink>
                      </li>
                    </ul>
                  </template>
                  <template v-else>
                    <b class="text-amber">{{ t('footer.col5.title') }}</b>
                    <ul>
                      <li v-for="(item, itemIndex) in footerAccountLinks" :key="itemIndex">
                        <HtmlLink
                            :is-icon="false"
                            :is-iframe-show="false"
                            :href="item.href" target="_blank">
                          {{ t(item.title) }}
                        </HtmlLink>
                      </li>
                    </ul>
                  </template>
                </div>
              </div>
            </div>
          </v-col>
          <v-col cols="12" sm="12" md="2" lg="2" order="2" order-sm="2" order-md="3" order-lg="3">
            <I18nWidget/>
          </v-col>
        </v-row>
      </footer>
    </v-container>
    <v-divider></v-divider>
    <v-container class="pt-5 pb-5">
      <HorizontalScrollList :is-indicator="false">
        <ServiceProviderWidget></ServiceProviderWidget>
      </HorizontalScrollList>
    </v-container>
  </footer>
</template>

<style scoped lang="less">
.footer {
  b {
    font-size: 20px;
  }

  ul {
    margin-top: 15px;
    padding-left: 0px;
    list-style-type: none;
    font-size: 14px;

    li {
      margin-bottom: 5px;
    }
  }

  hr {
    opacity: .06;
  }
}

.footer-waterfall {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  width: 100%;
}

.footer-waterfall-column {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.footer-waterfall-block {
  min-width: 0;
  width: 100%;
  overflow-wrap: anywhere;
}
</style>
