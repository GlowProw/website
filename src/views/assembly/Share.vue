<script setup lang="ts">
import {snapdom} from '@zumer/snapdom';
import {computed, nextTick, onMounted, onUnmounted, reactive, Ref, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";
import {useGoTo} from "vuetify";
import {useDisplay} from "vuetify/framework";

import languagesConfig from "@/config/languages";
import {useNoticeStore} from "~/stores/noticeStore";

import {
  hasAssemblyInfoData,
  hasAssemblyWarehouseData,
  hasAssemblyWheelData,
  isAssemblyVisible
} from "@/assets/sripts/assembly_poster_modules";
import {handleApiError} from "@/assets/sripts/error_handler";
import {apis, storage_account, getAppHost, getAppOrigin} from "@/assets/sripts/index";
import MasteryDataProcessing from "@/assets/sripts/mastery_data_processing";
import {createAssemblyPosterDefaults, normalizePosterQueryConfig} from "@/assets/sripts/poster_config";
import type {SharePosterPanelTab} from "@/assets/sripts/share_poster_tabs";
import {useMasteryController} from "@/assets/sripts/use_mastery_controller";
import {ApiError} from "@/assets/types/Api";

import AdsWidget from "@/components/ads/google/index.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";
import AssemblyModulePoster from "@/components/AssemblyModulePoster.vue";
import AssemblyPoster from "@/components/AssemblyPoster.vue";
import HorizontalScrollList from "@/components/HorizontalScrollList.vue";
import Loading from "@/components/Loading.vue";
import MasteryPoster from "@/components/mastery/MasteryPoster.vue";
import SharePosterSettingPanel from "@/components/SharePosterSettingPanel.vue";
import SharePosterSettingTabs from "@/components/SharePosterSettingTabs.vue";
import Silk from "@/components/Silk.vue";
import StandardDialog from "@/components/StandardDialog.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const route = useRoute(),
    router = useRouter(),
    goto = useGoTo(),
    notice = useNoticeStore(),
    {t, locale} = useI18n(),
    {mobile} = useDisplay();

// 配装数据
let assemblyDetailData: Ref<any> = ref({});

// 配装海报生成配置（含通用配置与配装海报配置）
let generateImageValue: Ref<any> = ref({
  ...createAssemblyPosterDefaults(),
  isShowHeader: true,
  isShowWheel: true,
  isShowWarehouse: true,
  isShowInfo: false,
  wheelShowHeader: true,
  wheelShowTitle: true,
  warehouseShowHeader: true,
  warehouseShowTitle: true,
  infoShowHeader: true,
  infoShowTitle: true,
  isMergePoster: false,
  language: locale.value,
});

// 精通海报生成配置（仅保留精通专属开关，通用样式跟随通用配置）
let masteryGenerateImageValue: Ref<any> = ref({
  isShowHeader: true,
  isShowTitle: true,
  isShowTree: true,
  isShowSeasonal: true,
  isShowEffects: true,
  isShowQrCode: true,
  viewMode: 'full'
});

const generateImageConfig = ref({
  widths: [1050, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 2048],
  formats: ['png', 'jpg', 'webp'],
  qualitys: [.6, .8, .9, 1],
  backgrounds: ['#1a1a1a', '#000', '#0a0d12', '#121924', 'rgb(35,26,0)'],
  languages: languagesConfig.child
});

const captureRef = ref<any>(null);
const masteryCaptureRef = ref<any>(null);
const wheelCaptureRef = ref<any>(null);
const warehouseCaptureRef = ref<any>(null);
const infoCaptureRef = ref<any>(null);
const assemblyLoading = ref(false);
const generatedLoading = ref(false);
const generatingStepText = ref('');
// 海报设置弹窗开关
const settingsDialogOpen = ref(false);
// 海报设置面板当前页签
const settingsTab = ref<SharePosterPanelTab>('common');
const posterSwitch = ref(true);
const path = ref("");
const webPath = computed(() => getAppHost());

// 海报节点引用集合（用于缩略图捕获与批量导出）
const posterCaptureRefs: Record<string, Ref<any>> = {
  assembly: captureRef,
  mastery: masteryCaptureRef,
  wheel: wheelCaptureRef,
  warehouse: warehouseCaptureRef,
  info: infoCaptureRef,
};

// 海报缩略图（key 对应海报页 key）
const posterThumbs = reactive<Record<string, { url?: string; loading?: boolean }>>({});
// 配装数据是否已完整装载（接口数据与海报组件渲染数据）
const assemblyDataReady = ref(false);
// 精通星图数据是否已装载完成
const masteryDataReady = ref(false);
// 缩略图捕获请求序号（用于丢弃过期的异步截图结果）
const thumbCaptureTokens: Record<string, number> = {};
// 缩略图刷新防抖定时器
let thumbRefreshTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 等待条件成立，超时返回 false
 * @param check 条件检测函数
 * @param timeout 最大等待时长（毫秒）
 * @param interval 轮询间隔（毫秒）
 */
const waitForCondition = async (check: () => boolean, timeout = 15000, interval = 100): Promise<boolean> => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start >= timeout) return false;
    await new Promise(resolve => setTimeout(resolve, interval));
  }
  return true;
};

/**
 * 判断指定海报页数据是否已装载完成
 * @param key 海报页 key（assembly / mastery / wheel / warehouse / info）
 */
const isPosterDataReady = (key: string): boolean => {
  if (assemblyLoading.value || !assemblyDataReady.value) return false;
  if (key === 'mastery') return hasMastery.value && masteryDataReady.value;
  if (key === 'wheel') return isWheelPosterVisible.value;
  if (key === 'warehouse') return isWarehousePosterVisible.value;
  if (key === 'info') return isInfoPosterVisible.value;
  return true;
};

/**
 * 重置全部缩略图，使所有海报页回到加载图标状态
 */
const resetPosterThumbnails = () => {
  Object.keys(posterThumbs).forEach(key => {
    const url = posterThumbs[key]?.url;
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
    delete posterThumbs[key];
  });
  Object.keys(thumbCaptureTokens).forEach(key => {
    thumbCaptureTokens[key] = (thumbCaptureTokens[key] || 0) + 1;
  });
};

/**
 * 极速捕获海报最低质量缩略图
 * @param node
 */
const captureThumbnail = async (node: HTMLElement): Promise<string> => {
  const res = await snapdom(node, {
    scale: 0.25,
    quality: 0.1,
    fast: true,
    cacheBust: false,
    filter: (n: any) => {
      if (n instanceof HTMLElement) {
        return !(n.tagName === 'IMG' && n.classList.contains('ProseMirror-separator'));
      }
      return true;
    }
  } as any);

  const blob = await res.toBlob({
    type: 'jpg',
    quality: 0.1
  } as any);

  return URL.createObjectURL(blob);
};

/**
 * 更新指定海报页缩略图（等待数据与图片资源就绪后再截图）
 * @param key 海报页 key（assembly / mastery / wheel / warehouse / info）
 */
const updatePosterThumbnail = async (key: string) => {
  const token = (thumbCaptureTokens[key] || 0) + 1;
  thumbCaptureTokens[key] = token;
  const previousUrl = posterThumbs[key]?.url;
  posterThumbs[key] = {...posterThumbs[key], loading: true};
  try {
    // 等待数据装载完成，未就绪时保持加载图标，避免提前截到加载态画面
    const dataReady = await waitForCondition(() => isPosterDataReady(key), 20000);
    if (!dataReady || thumbCaptureTokens[key] !== token) return;

    await nextTick();

    let node: HTMLElement | undefined;
    const nodeReady = await waitForCondition(() => {
      node = posterCaptureRefs[key]?.value?.posterEl;
      return !!node;
    }, 5000);
    if (!nodeReady || !node || thumbCaptureTokens[key] !== token) return;

    await ensureImagesLoaded(node);

    // 等待二维码画布绘制完成
    await waitForCondition(() => {
      const canvas = node!.querySelector('canvas.poster-layout-qr-canvas') as HTMLCanvasElement | null;
      return !canvas || canvas.width > 0;
    }, 3000, 50);

    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await new Promise(resolve => setTimeout(resolve, 120));

    if (thumbCaptureTokens[key] !== token) return;

    const url = await captureThumbnail(node);
    if (thumbCaptureTokens[key] !== token) {
      URL.revokeObjectURL(url);
      return;
    }
    if (previousUrl && previousUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previousUrl);
    }
    posterThumbs[key] = {url, loading: false};
  } catch (err) {
    console.error(`Failed to capture ${key} poster thumbnail:`, err);
    if (thumbCaptureTokens[key] === token) {
      posterThumbs[key] = {...posterThumbs[key], loading: false};
    }
  }
};

/**
 * 更新当前所有可见海报页的缩略图
 */
const updateAllPosterThumbnails = () => {
  posterPages.value.forEach(page => updatePosterThumbnail(page.key));
};

/**
 * 防抖刷新全部海报页缩略图（数据未就绪时不触发截图）
 * @param delay 防抖延迟（毫秒）
 */
const scheduleAllPosterThumbnails = (delay = 200) => {
  if (thumbRefreshTimer) clearTimeout(thumbRefreshTimer);
  thumbRefreshTimer = setTimeout(() => {
    thumbRefreshTimer = null;
    if (assemblyLoading.value || !assemblyDataReady.value) return;
    updateAllPosterThumbnails();
  }, delay);
};

// 精通控制器及数据
const {
  selectedSeasonId,
  seasonOptions,
  activeTree,
  maxPoints,
  localNodes,
  selectedNodeIds,
  selectedSeasonalPerks,
  regularPointsSpent,
  activeSeasonalPerks,
  aggregatedEffects,
  getSkillName,
  getSkillDesc,
  getNodeIconUrl,
  isNodeActive,
  isNodeAvailable,
  getCategoryColor,
  generateShareCode
} = useMasteryController({});

// 是否包含精通方案
const hasMastery = ref(false);

// 轮盘 / 船仓 / 信息海报可用性（模块开启且存在有效数据）
const hasWheelPoster = computed(() => isAssemblyVisible(assemblyDetailData.value) && hasAssemblyWheelData(assemblyDetailData.value));
const hasWarehousePoster = computed(() => isAssemblyVisible(assemblyDetailData.value) && hasAssemblyWarehouseData(assemblyDetailData.value));
const hasInfoPoster = computed(() => isAssemblyVisible(assemblyDetailData.value) && hasAssemblyInfoData(assemblyDetailData.value));

// 是否生成对应模块海报（受设置开关控制）
const isWheelPosterVisible = computed(() => hasWheelPoster.value && !!generateImageValue.value.isShowWheel);
const isWarehousePosterVisible = computed(() => hasWarehousePoster.value && !!generateImageValue.value.isShowWarehouse);
const isInfoPosterVisible = computed(() => hasInfoPoster.value && !!generateImageValue.value.isShowInfo);

// 海报页列表（按展示顺序）
const posterPages = computed<Array<{ key: string; anchor: string; label: string }>>(() => {
  const pages = [
    { key: 'assembly', anchor: 'poster-page-assembly', label: t('assembly.additions.assembly') }
  ];
  if (hasMastery.value) {
    pages.push({ key: 'mastery', anchor: 'poster-page-mastery', label: t('assembly.additions.mastery') });
  }
  if (isWheelPosterVisible.value) {
    pages.push({ key: 'wheel', anchor: 'poster-page-wheel', label: t('assembly.additions.wheel') });
  }
  if (isWarehousePosterVisible.value) {
    pages.push({ key: 'warehouse', anchor: 'poster-page-warehouse', label: t('assembly.additions.warehouse') });
  }
  if (isInfoPosterVisible.value) {
    pages.push({ key: 'info', anchor: 'poster-page-info', label: t('assembly.additions.info') });
  }
  return pages;
});

// 海报总页数
const totalPosterPages = computed(() => posterPages.value.length);

/**
 * 获取指定海报页的页码（从 1 开始）
 * @param key 海报页 key
 */
const getPosterPageIndex = (key: string): number => {
  const index = posterPages.value.findIndex(page => page.key === key);
  return index < 0 ? 1 : index + 1;
};

/**
 * 精通海报配置：通用样式跟随通用配置，其余使用精通专属开关
 */
const masteryPosterConfig = computed(() => {
  const common = generateImageValue.value;
  return {
    ...common,
    ...masteryGenerateImageValue.value,
    filename: common.filename,
    width: common.width,
    format: common.format,
    quality: common.quality,
    language: common.language,
    background: common.background,
  };
});

/**
 * 构建模块海报配置（通用样式继承通用配置，叠加模块独立的头部/标题开关）
 * @param prefix 模块前缀（wheel / warehouse / info）
 */
const buildModulePosterConfig = (prefix: 'wheel' | 'warehouse' | 'info') => computed(() => {
  const common = generateImageValue.value;
  return {
    ...common,
    isShowHeader: common[`${prefix}ShowHeader`] !== false,
    isShowTitle: common[`${prefix}ShowTitle`] !== false,
  };
});

const wheelPosterConfig = buildModulePosterConfig('wheel');
const warehousePosterConfig = buildModulePosterConfig('warehouse');
const infoPosterConfig = buildModulePosterConfig('info');

// 当前选中的 PPT 幻灯片索引
const currentSlideIndex = ref(0);

// 精通方案名称（对应 assembly 名称 + 精通名称）
const masterySeasonTitle = computed(() => {
  const sTitle = seasonOptions.value?.find(s => s.id === selectedSeasonId.value)?.title || selectedSeasonId.value;
  const aName = assemblyDetailData.value?.name || '';
  return aName ? `${aName} - ${sTitle || t('mastery.title')}` : (sTitle || t('mastery.title'));
});

// 精通分享链接（供二维码使用）
const masterySharePath = computed(() => {
  const code = generateShareCode();
  const origin = getAppOrigin();
  return `${origin}/mastery?season=${selectedSeasonId.value}&share=${code}`;
});

/**
 * 监听海报显示相关属性变化，触发重新装载配装数据
 */
watch(() => [
  generateImageValue.value.isFullName,
  generateImageValue.value.isShowItemName
], () => {
  loadAssemblyData();
});

/**
 * 监听配装海报配置变化，同步写入 URL 查询参数和本地存储
 **/
watch(() => generateImageValue.value, (value) => {
  router.push({
    name: route.name as any,
    query: {...route.query, ...generateImageValue.value} as any,
  });

  // 保存配装海报配置
  if (value && posterSwitch.value) {
    storage_account.updateConfiguration('poster', 'poster.config', value);
  }
}, {deep: true});

/**
 * 监听精通海报配置变化，写入本地存储
 **/
watch(() => masteryGenerateImageValue.value, (value) => {
  // 保存精通海报配置
  if (value && posterSwitch.value) {
    storage_account.updateConfiguration('poster', 'mastery.poster.config', value);
  }
}, {deep: true});

/**
 * 监听路由参数变化，重新获取配装详情
 **/
watch(() => route, () => {
  getAssemblyDetail();
});

/**
 * 监听海报配置变化，刷新两侧缩略图
 **/
watch(
    () => [masteryGenerateImageValue.value, generateImageValue.value],
    () => {
      scheduleAllPosterThumbnails(250)
    },
    {deep: true}
)

/**
 * 页面挂载：读取海报开关与配置、合并 URL 参数、拉取配装详情、注册滚动监听
 **/
onMounted(() => {
  path.value = webPath.value + router.resolve({name: 'AssemblyDetail'}).path;
  posterSwitch.value = storage_account.getConfigurationItem('poster', 'poster.switch');

  if (posterSwitch.value) {
    const storedPosterConfig = storage_account.getConfigurationItem('poster', 'poster.config', {defaultValue: null});
    if (storedPosterConfig && typeof storedPosterConfig === 'object') {
      generateImageValue.value = {...generateImageValue.value, ...storedPosterConfig};
    }
    const storedMasteryConfig = storage_account.getConfigurationItem('poster', 'mastery.poster.config', {defaultValue: null});
    if (storedMasteryConfig && typeof storedMasteryConfig === 'object') {
      masteryGenerateImageValue.value = {...masteryGenerateImageValue.value, ...storedMasteryConfig};
    }
  }

  generateImageValue.value = normalizePosterQueryConfig(route.query as Record<string, any>, generateImageValue.value);

  getAssemblyDetail();

  window.addEventListener('scroll', onScroll, { passive: true });
});

/**
 * 页面卸载：清理滚动监听和 blob URL
 **/
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);

  if (thumbRefreshTimer) {
    clearTimeout(thumbRefreshTimer);
    thumbRefreshTimer = null;
  }

  Object.values(posterThumbs).forEach(thumb => {
    if (thumb?.url && thumb.url.startsWith('blob:')) {
      URL.revokeObjectURL(thumb.url);
    }
  });
});

/**
 * 监听滚动高亮当前幻灯片
 **/
const onScroll = () => {
  const pages = posterPages.value;
  let activeIndex = 0;

  pages.forEach((page, index) => {
    const el = document.getElementById(page.anchor);
    if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.45) {
      activeIndex = index;
    }
  });

  currentSlideIndex.value = activeIndex;
};

/**
 * 点击左侧缩略图滚动到对应位置
 */
const scrollToSlide = (index: number) => {
  const page = posterPages.value[index];
  if (!page) return;

  currentSlideIndex.value = index;
  goto(`#${page.anchor}`, {
    duration: 500,
    offset: -80
  });
};

/**
 * 获取配装详情
 */
const getAssemblyDetail = async () => {
  try {
    const {uuid} = route.params;
    const {password} = route.query;

    assemblyLoading.value = true;
    assemblyDataReady.value = false;
    masteryDataReady.value = false;
    // 数据重新装载期间重置缩略图，保持加载图标
    resetPosterThumbnails();

    const result = await apis.assemblyApi().getAssemblyItem(<string>uuid, {password: <string>password}),
        d = result.data;

    assemblyDetailData.value = d.data;
    generateImageValue.value.filename = assemblyDetailData.value.name as string;

    await loadAssemblyData();
  } catch (e) {
    handleApiError(e, notice, t, { component: 'AssemblyShare' });
  } finally {
    assemblyLoading.value = false;
    await nextTick();
    if (assemblyDataReady.value) {
      scheduleAllPosterThumbnails(0);
    }
  }
};

/**
 * 装载配装与精通数据
 */
const loadAssemblyData = async () => {
  masteryDataReady.value = false;

  await nextTick();
  if (captureRef.value) {
    // @ts-ignore
    await captureRef.value.loadAssemblyData();
  }

  // 装载轮盘、船仓、信息模块海报数据
  await nextTick();
  await Promise.all([
    wheelCaptureRef.value?.loadModuleData?.(),
    warehouseCaptureRef.value?.loadModuleData?.(),
    infoCaptureRef.value?.loadModuleData?.(),
  ]);

  // 检查是否包含精通方案数据
  const rawMastery = assemblyDetailData.value.mastery?.data;
  if (rawMastery && (rawMastery.season || rawMastery.s || (rawMastery.nodes && rawMastery.nodes.length > 0) || (rawMastery.n && rawMastery.n.length > 0))) {
    hasMastery.value = true;
    try {
      const masteryDataProcessing = new MasteryDataProcessing();
      const normalized = masteryDataProcessing.import(rawMastery, assemblyDetailData.value.mastery?.attr?.masteryUseVersion);
      if (normalized?.season) {
        selectedSeasonId.value = normalized.season;
      }
      await nextTick();
      selectedNodeIds.value = new Set(normalized.nodes || []);
      const spMap: Record<string, string> = {};
      for (const spId of (normalized.perks || [])) {
        const spNode = Object.values(localNodes.value).find((nd: any) => nd.key === spId || nd.id === spId) as any;
        if (spNode) {
          const tier = spNode.group || String(spNode.cost);
          spMap[tier] = spNode.key || spNode.id;
        }
      }
      selectedSeasonalPerks.value = spMap;

      await nextTick();
      if (masteryCaptureRef.value?.loadMasteryData) {
        await masteryCaptureRef.value.loadMasteryData();
      }
      masteryDataReady.value = true;
    } catch (e) {
      console.warn('Failed to parse mastery data:', e);
    }
  } else {
    hasMastery.value = false;
  }

  // 数据装载完成后刷新左侧缩略图
  assemblyDataReady.value = true;
  await nextTick();
  scheduleAllPosterThumbnails(150);
};

/**
 * 确保所有图片已加载
 */
const ensureImagesLoaded = async (element: HTMLElement) => {
  const imgs = Array.from(element.querySelectorAll('img'));
  const backgrounds = Array.from(element.querySelectorAll('*')).filter(el => {
    const bg = window.getComputedStyle(el).backgroundImage;
    return bg && bg !== 'none' && bg.startsWith('url');
  });

  const loadImg = async (src: string) => {
    if (!src) return;
    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = setTimeout(finish, 5000);
      const img = new Image();
      img.onload = () => {
        clearTimeout(timer);
        img.decode().then(finish).catch(finish);
      };
      img.onerror = () => {
        clearTimeout(timer);
        finish();
      };
      img.src = src;
    });
  };

  // 等待 DOM 中图片元素自身加载完成
  const domImgTasks = imgs.map(img => new Promise<void>(resolve => {
    if (img.complete) {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    img.addEventListener('load', done, {once: true});
    img.addEventListener('error', done, {once: true});
    setTimeout(done, 5000);
  }));

  const tasks = [
    ...domImgTasks,
    ...imgs.map(img => loadImg(img.src)),
    ...backgrounds.map(el => {
      const bg = window.getComputedStyle(el).backgroundImage;
      const url = bg.match(/url\(["']?([^"']+)["']?\)/)?.[1];
      return url ? loadImg(url) : Promise.resolve();
    })
  ];

  await Promise.all(tasks);
  await document.fonts.ready;
};

/**
 * 创建海报截图快照（处理渲染沙盒、字体图标注入与 snapdom 渲染）
 * @param node 海报根节点
 * @param config 海报配置
 * @param scaleOverride 指定渲染倍率（用于合并导出时限制画布尺寸）
 */
const createPosterSnapshot = async (node: HTMLElement, config: any, scaleOverride?: number) => {
  // 构造渲染沙盒：强制所有父级容器可见，防止裁剪导致的图片不加载
  const sandboxElements: { el: HTMLElement, style: string }[] = [];
  let current: HTMLElement | null = node.parentElement;
  while (current) {
    sandboxElements.push({ el: current, style: current.style.cssText });
    current.style.setProperty('overflow', 'visible', 'important');
    current.style.setProperty('clip-path', 'none', 'important');
    current = current.parentElement;
  }

  // 临时设置样式以确保截图完整性
  const originalStyles = node.style.cssText;
  const width = config.width || 1400;
  node.style.cssText += `; position: fixed !important; left: -${width * 3}px !important; top: 0 !important; z-index: 99999 !important; width: ${width}px !important; min-width: ${width}px !important; opacity: 1 !important; visibility: visible !important; display: block !important; height: auto !important; max-height: none !important;`;

  await new Promise(r => setTimeout(r, 500));
  await ensureImagesLoaded(node);
  await document.fonts.ready;

  // 注入 MDI 样式
  const mdiStyle = document.createElement('style');
  mdiStyle.id = 'mdi-style-inject';
  let mdiCss = '';
  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const isMdi = sheet.href?.includes('materialdesignicons') ||
                      Array.from(sheet.cssRules).some(r => r.cssText.includes('Material Design Icons'));
        if (isMdi) {
          for (const rule of Array.from(sheet.cssRules)) {
            mdiCss += rule.cssText;
          }
        }
      } catch (e) {}
    }
  } catch (e) {}
  mdiStyle.innerHTML = mdiCss;
  node.appendChild(mdiStyle);

  // 修复 snapdom 截图中 tonal 背景变白问题
  const tonalFixStyle = document.createElement('style');
  tonalFixStyle.id = 'tonal-fix-inject';
  tonalFixStyle.innerHTML = `
    .v-card--variant-tonal > .v-card__underlay,
    .v-chip--variant-tonal > .v-chip__underlay,
    .v-chip > .v-chip__underlay,
    .v-card--variant-tonal .v-card__underlay {
      background: currentColor !important;
      opacity: 0.08 !important;
    }
    .v-card--variant-elevated > .v-card__underlay,
    .v-card--variant-outlined > .v-card__underlay {
      opacity: 0 !important;
    }
  `;
  node.appendChild(tonalFixStyle);

  node.classList.add('is-capturing');
  await new Promise(r => setTimeout(r, 350));
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  const snap = await snapdom(node, {
    width: config.width,
    scale: scaleOverride ?? (mobile ? window.devicePixelRatio * 2 : window.devicePixelRatio),
    embedFonts: true,
    iconFonts: ['Material Design Icons', 'MaterialDesignIcons', 'materialdesignicons', 'Material Icons'],
    quality: config.quality,
    filter: (n: any) => {
      if (n instanceof HTMLElement) {
        return !(n.tagName === 'IMG' && n.classList.contains('ProseMirror-separator'));
      }
      return true;
    },
    cacheBust: false
  } as any);

  // 移除标记并恢复原始样式
  const cleanup = () => {
    node.classList.remove('is-capturing');
    tonalFixStyle.remove();
    mdiStyle.remove();
    node.style.cssText = originalStyles;
    sandboxElements.forEach(({ el, style }) => el.style.cssText = style);
  };

  return { snap, cleanup };
};

/**
 * 截取并下载单个海报节点
 */
const capturePosterNode = async (node: HTMLElement, config: any, filename: string) => {
  const { snap, cleanup } = await createPosterSnapshot(node, config);
  try {
    await snap.download({
      quality: config.quality,
      format: config.format,
      filename: `${filename}.${config.format}`
    } as any);
  } finally {
    cleanup();
  }
};

/**
 * 截取单个海报节点并返回图片 Blob（用于合并生成）
 */
const capturePosterBlob = async (node: HTMLElement, config: any, scaleOverride?: number): Promise<Blob> => {
  const { snap, cleanup } = await createPosterSnapshot(node, config, scaleOverride);
  try {
    const format = config.format === 'png' ? 'png' : (config.format === 'webp' ? 'webp' : 'jpeg');
    return await snap.toBlob({
      type: `image/${format}`,
      quality: config.quality
    } as any);
  } finally {
    cleanup();
  }
};

/**
 * 将多张海报图片按顺序垂直合并为一张长图
 */
const mergePosterBlobs = async (blobs: Blob[], format: string, quality: number, background: string): Promise<Blob> => {
  const objectUrls: string[] = [];
  try {
    const images = await Promise.all(blobs.map(blob => new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      objectUrls.push(url);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('海报图片加载失败'));
      img.src = url;
    })));

    const gap = 30;
    const width = Math.max(...images.map(img => img.naturalWidth));
    const height = images.reduce((sum, img) => sum + img.naturalHeight, 0) + gap * (images.length - 1);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建海报合并画布');

    ctx.fillStyle = background || '#000';
    ctx.fillRect(0, 0, width, height);

    let offsetY = 0;
    for (const img of images) {
      ctx.drawImage(img, Math.round((width - img.naturalWidth) / 2), offsetY);
      offsetY += img.naturalHeight + gap;
    }

    const mime = format === 'png' ? 'image/png' : (format === 'webp' ? 'image/webp' : 'image/jpeg');
    const merged = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mime, quality));
    if (!merged) throw new Error('合并海报导出失败');
    return merged;
  } finally {
    objectUrls.forEach(url => URL.revokeObjectURL(url));
  }
};

/**
 * 触发浏览器下载 Blob 文件
 */
const downloadBlobFile = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
};

/**
 * 获取指定海报页的导出配置
 */
const getPosterExportConfig = (key: string): any => {
  if (key === 'mastery') return masteryPosterConfig.value;
  if (key === 'wheel') return wheelPosterConfig.value;
  if (key === 'warehouse') return warehousePosterConfig.value;
  if (key === 'info') return infoPosterConfig.value;
  return generateImageValue.value;
};

/**
 * 生成分享海报（按海报页列表依次导出配装、精通、轮盘、船仓、信息海报）
 * 开启「合并生成」时将多页海报合并为一张长图，否则逐张单独下载
 */
const onGeneratedShare = async () => {
  try {
    generatedLoading.value = true;
    const pages = posterPages.value;
    const common = generateImageValue.value;
    const baseFilename = common.filename || assemblyDetailData.value.name || 'assembly';
    const isMergeMode = !!common.isMergePoster && pages.length > 1;
    // 合并导出时限制渲染倍率，避免多页长图画布超出浏览器尺寸上限
    const mergeScale = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2);

    generatingStepText.value = pages.length > 1
        ? t('assembly.share.generatingPageProgress', { current: 1, total: pages.length })
        : t('assembly.share.generating');
    await nextTick();

    await goto('#share-footer');

    const mergedBlobs: Blob[] = [];

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const node = posterCaptureRefs[page.key]?.value?.posterEl;
      const config = getPosterExportConfig(page.key);

      if (!isMergeMode && i > 0) {
        // 间隔缓冲，防止多任务连续下载被浏览器阻断
        await new Promise(r => setTimeout(r, 800));
      }

      if (pages.length > 1) {
        generatingStepText.value = t('assembly.share.generatingPageProgress', { current: i + 1, total: pages.length });
      }

      if (!node) continue;

      if (page.key === 'assembly') {
        await goto(0, { duration: 1200 });
      }

      if (isMergeMode) {
        mergedBlobs.push(await capturePosterBlob(node, config, mergeScale));
        await new Promise(r => setTimeout(r, 300));
      } else if (page.key === 'assembly') {
        await capturePosterNode(node, config, baseFilename);
      } else {
        // 精通 / 轮盘 / 船仓 / 信息海报
        await capturePosterNode(node, config, `${baseFilename} - ${page.label}`);
      }
    }

    if (isMergeMode) {
      generatingStepText.value = t('assembly.share.mergingPoster');
      await nextTick();
      const merged = await mergePosterBlobs(mergedBlobs, common.format, common.quality, common.background);
      downloadBlobFile(merged, `${baseFilename}.${common.format}`);
    }

    notice.success(t('basic.tips.operateSuccess'));
  } catch (e) {
    handleApiError(e, notice, t, { component: 'AssemblySharePoster' });
    Object.values(posterCaptureRefs).forEach(ref => {
      ref.value?.posterEl?.classList?.remove('is-capturing');
    });
  } finally {
    setTimeout(() => {
      generatedLoading.value = false;
      generatingStepText.value = '';
    }, 500);
  }
};

/**
 * 返回
 */
const onBackDetail = () => {
  router.push({name: 'AssemblyDetail'});
};
</script>

<template>
  <v-card height="200px">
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
          <v-breadcrumbs-item :to="{name:'AssemblyDetail'}">{{ t('assembly.detail.title') }}</v-breadcrumbs-item>
          <v-breadcrumbs-divider></v-breadcrumbs-divider>
          <v-breadcrumbs-item>{{ t('assembly.share.title') }}</v-breadcrumbs-item>
        </v-container>
      </v-breadcrumbs>
      <v-divider opacity=".01"></v-divider>

      <v-container class="position-relative">
        <div class="position-absolute top-0 right-0 opacity-10 d-flex ga-2">
          <v-icon icon="mdi-presentation" size="120"></v-icon>
        </div>
      </v-container>
    </template>
  </v-card>
  <v-divider opacity=".06"></v-divider>

  <v-container class="my-5 position-relative">
    <AdsWidget class="my-5" id="none"></AdsWidget>

    <v-row>
      <!-- 左侧栏 -->
      <v-col cols="2" v-if="!mobile">
        <AffixContainerView>
          <VerticalScrollList :is-indicator="false" :btn-size="30">
            <div
                v-for="(page, index) in posterPages"
                :key="page.key"
                class="ppt-slide-thumb mb-4 cursor-pointer"
                :class="{ 'is-active': currentSlideIndex === index }"
                @click="scrollToSlide(index)">
              <div class="slide-card-box"
                   :style="`background:${generateImageValue.background}`">
                <Loading v-if="posterThumbs[page.key]?.loading || !posterThumbs[page.key]?.url" size="80"></Loading>
                <img
                    v-else
                    :src="posterThumbs[page.key]?.url"
                    class="slide-thumb-img"
                    :alt="page.label"
                />
              </div>
            </div>
          </VerticalScrollList>
        </AffixContainerView>
      </v-col>

      <!-- 海报主体展示区 -->
      <v-col cols="10" class="overflow-auto">
        <section id="poster-page-assembly" class="poster-section mb-12">
          <div class="position-relative" :class="{'opacity-20': mobile}">
            <HorizontalScrollList :is-indicator="false" :is-follow-screen-center="true" :follow-screen-safe-distance="300">
              <AssemblyPoster
                  ref="captureRef"
                  :assembly-detail-data="assemblyDetailData"
                  :generate-image-value="generateImageValue"
                  :path="path"
                  :web-path="webPath"
                  :assembly-loading="assemblyLoading"
                  :page-info="{ current: getPosterPageIndex('assembly'), total: totalPosterPages }"
              />
            </HorizontalScrollList>
          </div>
        </section>

        <section v-if="hasMastery" id="poster-page-mastery" class="poster-section mb-12 pt-6">
          <div class="position-relative" :class="{'opacity-20': mobile}">
            <HorizontalScrollList :is-indicator="false" :is-follow-screen-center="true" :follow-screen-safe-distance="300">
              <MasteryPoster
                  ref="masteryCaptureRef"
                  :season-id="selectedSeasonId"
                  :season-title="masterySeasonTitle"
                  :selected-node-ids="selectedNodeIds"
                  :active-tree="activeTree"
                  :local-nodes="localNodes"
                  :regular-points-spent="regularPointsSpent"
                  :max-points="maxPoints"
                  :active-seasonal-perks="activeSeasonalPerks"
                  :aggregated-effects="aggregatedEffects"
                  :generate-image-value="masteryPosterConfig"
                  :path="masterySharePath"
                  :web-path="webPath"
                  :loading="assemblyLoading"
                  :get-skill-name="getSkillName"
                  :get-skill-desc="getSkillDesc"
                  :getNodeIconUrl="getNodeIconUrl"
                  :get-category-color="getCategoryColor"
                  :is-node-active="isNodeActive"
                  :is-node-available="isNodeAvailable"
                  :page-info="{ current: getPosterPageIndex('mastery'), total: totalPosterPages }"
              />
            </HorizontalScrollList>
          </div>
        </section>

        <!-- 轮盘海报 -->
        <section v-if="isWheelPosterVisible" id="poster-page-wheel" class="poster-section mb-12 pt-6">
          <div class="position-relative" :class="{'opacity-20': mobile}">
            <HorizontalScrollList :is-indicator="false" :is-follow-screen-center="true" :follow-screen-safe-distance="300">
              <AssemblyModulePoster
                  ref="wheelCaptureRef"
                  module="wheel"
                  :assembly-detail-data="assemblyDetailData"
                  :generate-image-value="wheelPosterConfig"
                  :path="path"
                  :web-path="webPath"
                  :assembly-loading="assemblyLoading"
                  :page-info="{ current: getPosterPageIndex('wheel'), total: totalPosterPages }"
              />
            </HorizontalScrollList>
          </div>
        </section>

        <!-- 船仓海报 -->
        <section v-if="isWarehousePosterVisible" id="poster-page-warehouse" class="poster-section mb-12 pt-6">
          <div class="position-relative" :class="{'opacity-20': mobile}">
            <HorizontalScrollList :is-indicator="false" :is-follow-screen-center="true" :follow-screen-safe-distance="300">
              <AssemblyModulePoster
                  ref="warehouseCaptureRef"
                  module="warehouse"
                  :assembly-detail-data="assemblyDetailData"
                  :generate-image-value="warehousePosterConfig"
                  :path="path"
                  :web-path="webPath"
                  :assembly-loading="assemblyLoading"
                  :page-info="{ current: getPosterPageIndex('warehouse'), total: totalPosterPages }"
              />
            </HorizontalScrollList>
          </div>
        </section>

        <!-- 配装信息海报 -->
        <section v-if="isInfoPosterVisible" id="poster-page-info" class="poster-section mb-12 pt-6">
          <div class="position-relative" :class="{'opacity-20': mobile}">
            <HorizontalScrollList :is-indicator="false" :is-follow-screen-center="true" :follow-screen-safe-distance="300">
              <AssemblyModulePoster
                  ref="infoCaptureRef"
                  module="info"
                  :assembly-detail-data="assemblyDetailData"
                  :generate-image-value="infoPosterConfig"
                  :path="path"
                  :web-path="webPath"
                  :assembly-loading="assemblyLoading"
                  :page-info="{ current: getPosterPageIndex('info'), total: totalPosterPages }"
              />
            </HorizontalScrollList>
          </div>
        </section>
      </v-col>
    </v-row>
  </v-container>

  <!-- 生成海报加载遮罩 -->
  <v-overlay :model-value="generatedLoading" persistent
             :z-index="2000"
             class="blur-load d-flex align-center justify-center" opacity=".92">
    <v-card variant="text" class="text-center">
      <Loading size="120" class="mb-5"></Loading>
      <div class="text-h5 text-amber font-weight-bold" style="text-shadow: 0 2px 10px rgba(0,0,0,0.5)">
        {{ generatingStepText || t('assembly.share.generating') }}
      </div>
      <div class="text-caption text-grey-lighten-1 mt-2">
        {{ t('assembly.share.generatingHint') }}
      </div>
    </v-card>
  </v-overlay>

  <!-- 底部操作固定栏 -->
  <div class="position-fixed bottom-0 w-100 bg-black border-t" style="z-index: 120">
    <v-container>
      <v-alert v-if="mobile" type="error" variant="tonal" density="compact" class="mb-3">
        {{ t('assembly.share.notMobile') }}
      </v-alert>

      <v-row>
        <v-col>
          <v-btn height="50" @click="getAssemblyDetail" class="mr-3" :loading="assemblyLoading">
            <v-icon icon="mdi-refresh" size="20" :class="[assemblyLoading ? 'spin-icon-load' : '']"/>
          </v-btn>
        </v-col>
        <v-spacer></v-spacer>
        <v-col cols="auto">
          <v-btn height="50" @click="onBackDetail" class="mr-3">{{ t('basic.button.cancel') }}</v-btn>

          <v-btn-group>
            <v-btn height="50" class="bg-amber text-black" :loading="generatedLoading" :disabled="mobile || generatedLoading || assemblyDetailData.uuid == null" @click="onGeneratedShare">
              {{ totalPosterPages > 1 ? t('assembly.share.createPosterMultiple', { total: totalPosterPages }) : t('assembly.share.createPoster') }}
            </v-btn>
            <v-divider vertical></v-divider>
            <v-btn height="50" class="bg-amber text-black" icon :disabled="mobile" @click="settingsDialogOpen = true">
              <v-icon>mdi-cog</v-icon>
            </v-btn>
          </v-btn-group>
        </v-col>
      </v-row>
    </v-container>
  </div>

  <!-- 设置面板 S -->
  <StandardDialog
      v-model="settingsDialogOpen"
      :title="t('assembly.share.configHint')"
      icon="mdi-cog"
      width="580"
      max-height="75vh"
      scrollable
      content-class="pa-0">
    <template #item>
      <SharePosterSettingTabs
          v-model="settingsTab"
          type="both"
          :has-mastery="hasMastery"/>
    </template>
    <SharePosterSettingPanel
        type="both"
        :active-tab="settingsTab"
        :has-mastery="hasMastery"
        :has-wheel="hasWheelPoster"
        :has-warehouse="hasWarehousePoster"
        :has-info="hasInfoPoster"
        :assembly-model-value="generateImageValue"
        :mastery-model-value="masteryGenerateImageValue"
        :generate-image-config="generateImageConfig"
        @update:assembly-model-value="generateImageValue = $event"
        @update:mastery-model-value="masteryGenerateImageValue = $event"
    />
  </StandardDialog>
  <!-- 设置面板 E -->

  <div id="share-footer"></div>
</template>

<style scoped lang="less">
@import "@/assets/styles/icon";

.ppt-layout {
  position: relative;
  align-items: flex-start;
}

.ppt-sidebar {
  width: 220px;
  min-width: 220px;
  flex-shrink: 0;
}

.ppt-slide-thumb {
  position: relative;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 2px solid rgba(255, 255, 255, 0.08);
  transition: all 0.25s ease;
  user-select: none;

  &.is-active {
    border-color: #ffb300 !important;
    box-shadow: 0 0 16px rgba(255, 179, 0, 0.35);
    background: rgba(255, 179, 0, 0.06);
  }

  .slide-badge {
    position: absolute;
    top: -6px;
    left: -6px;
    width: 22px;
    height: 22px;
    background: #ffb300;
    color: #000;
    font-weight: bold;
    font-size: 11px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
    z-index: 2;
    transition: transform 0.2s ease;
  }

  .slide-card-box {
    width: 100%;
    height: 260px;
    overflow: hidden;
    position: relative;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.4);
    pointer-events: none;
    user-select: none;
    display: flex;
    align-items: center;
    justify-content: center;

    .slide-thumb-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
  }
}

.poster-section {
  scroll-margin-top: 90px;
}

.share {
  pointer-events: none;
  user-select: none;

  &:after {
    content: "";
    position: absolute;
    z-index: 1;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
  }
}
</style>
