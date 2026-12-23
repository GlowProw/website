<script setup lang="ts">
import AppMessageWidget from '@/components/AppMessageWidget.vue'
import GlobalConfirmDialog from '@/components/GlobalConfirmDialog.vue'
import GlobalSupportPrompt from '@/components/GlobalSupportPrompt.vue'
import GlobalPreloadOverlay from '@/components/GlobalPreloadOverlay.vue'
import MediaViewer from '@/components/MediaViewer.vue'
import ScrollUpBtn from '@/components/ScrollUpBtn.vue'
import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import {useI18n} from 'vue-i18n';
import {useRoute, useRouter} from "vue-router";
import {useHead} from "@unhead/vue";
import {getAppOrigin, getAppUrl, storage} from "@/assets/sripts";
import {DEFAULT_LANG, isSupportedLang, setCurrentLang, SUPPORTED_LANGS} from "@/config/languages";
import {useReminderStore} from "~/stores/reminderStore";
import {useMessagesUnreadStore} from "~/stores/messagesUnreadStore";
import {useAppStore} from "~/stores/appStore";
import {usePreloadStore} from "~/stores/preloadStore";
import {useWishlistStore} from "~/stores/wishlistStore";
import {useAuthStore} from "~/stores/userAccountStore";
import {loadRemoteLangMessages} from "@/assets/sripts/remote_i18n";
import {setupGlobalHotkeys} from "@/assets/sripts/global_hotkeys";

const isClient = ref(true);

const {t, locale} = useI18n();
const reminderStore = useReminderStore();
const messagesUnreadStore = useMessagesUnreadStore();
const appStore = useAppStore();
const preloadStore = usePreloadStore();
const wishlistStore = useWishlistStore();
const authStore = useAuthStore();

const route = useRoute();
const router = useRouter();

// 路由跳转过渡进度条激活状态
const isPageNavigating = ref(false);

/**
 * 监听路由开始跳转，激活顶部全局加载进度条
 */
router.beforeEach((to, from) => {
  if (to.path !== from.path) {
    isPageNavigating.value = true;
  }
});

/**
 * 监听路由跳转完成，隐藏顶部全局加载进度条
 */
router.afterEach(() => {
  isPageNavigating.value = false;
});

/**
 * 监听路由跳转异常，隐藏顶部全局加载进度条
 */
router.onError(() => {
  isPageNavigating.value = false;
});

const head = computed(() => {
  const siteName = t('name');
  const titleStr = route.meta.title ? t(route.meta.title as string) : '';
  const baseTitle = titleStr && titleStr !== siteName ? `${titleStr} | ${siteName}` : siteName;
  // 首页标题在站点名后补上游戏名，便于搜索引擎区分站点与游戏主题
  const fullTitle = route.name === 'PortalHome' ? `${baseTitle} - ${t('gameName')}` : baseTitle;
  const descStr = t('apps.meta.description');
  const keywordsStr = route.meta.keywords ? t(route.meta.keywords as string) : t('home.meta.keywords');
  const origin = getAppOrigin();

  const currentPath = route.path || '/';
  const langRegex = new RegExp('^/(' + SUPPORTED_LANGS.join('|') + ')');
  const rawPath = currentPath.replace(langRegex, '') || '/';
  const cleanRawPath = rawPath === '/' ? '' : rawPath;
  const currentLang = isSupportedLang(locale.value) ? locale.value : DEFAULT_LANG;
  const canonicalUrl = getAppUrl(`/${currentLang}${cleanRawPath}`);

  return {
    title: fullTitle,
    meta: [
      {name: 'description', content: descStr},
      {name: 'keywords', content: keywordsStr},
      {property: 'og:type', content: 'website'},
      {property: 'og:url', content: canonicalUrl},
      {property: 'og:title', content: fullTitle},
      {property: 'og:description', content: descStr},
      {property: 'og:image', content: `${origin}/favicon.svg`},
      {property: 'og:site_name', content: siteName},
      {name: 'twitter:card', content: 'summary_large_image'},
      {name: 'twitter:title', content: fullTitle},
      {name: 'twitter:description', content: descStr},
      {name: 'twitter:image', content: `${origin}/favicon.svg`}
    ],
    link: [
      {rel: 'canonical', href: canonicalUrl},
      ...SUPPORTED_LANGS.map(l => ({
        rel: 'alternate',
        hreflang: l,
        href: getAppUrl(`/${l}${cleanRawPath}`)
      })),
      {rel: 'alternate', hreflang: 'x-default', href: getAppUrl(`/${DEFAULT_LANG}${cleanRawPath}`)},
    ],
    htmlAttrs: {
      lang: currentLang
    }
  }
})

// 全局快捷键注销回调
let cleanupHotkeys: (() => void) | null = null;

useHead(head)

watch(
    () => route.path,
    (newPath) => {
      if (!newPath) return;
      const seg = newPath.split('/').filter(Boolean)[0];
      if (seg && isSupportedLang(seg)) {
        // 同步给模块级单例（appFuns/appApps 等）用于拼接 /:lang 链接
        setCurrentLang(seg);
        if (seg !== locale.value) {
          locale.value = seg;
          if (typeof window !== 'undefined') {
            storage.local.set('lang', {value: seg});
          }
        }
      } else {
        setCurrentLang(locale.value);
      }
    },
    {immediate: true}
);

/**
 * 等待站点资源加载完成
 * 依次等待页面 load、字体就绪与首屏图片加载，每段都带超时兜底，避免异常网络下遮罩一直不消失
 */
const waitForSiteAssets = async () => {
  if (typeof window === 'undefined') return;

  /**
   * 给等待过程加超时，超时后视为完成
   */
  const withTimeout = (task: Promise<unknown>, timeout: number) =>
      Promise.race([task, new Promise<void>(resolve => window.setTimeout(resolve, timeout))]);

  if (document.readyState !== 'complete') {
    await withTimeout(new Promise<void>(resolve => {
      window.addEventListener('load', () => resolve(), {once: true});
    }), 8000);
  }

  if (document.fonts?.ready) {
    await withTimeout(document.fonts.ready, 8000);
  }

  const pendingImages = Array.from(document.images).filter(img => !img.complete);
  if (pendingImages.length > 0) {
    await withTimeout(Promise.all(pendingImages.map(img => new Promise<void>(resolve => {
      img.addEventListener('load', () => resolve(), {once: true});
      img.addEventListener('error', () => resolve(), {once: true});
    }))), 8000);
  }
};

onMounted(async () => {
  isClient.value = true;

  // 同步检测页面文档就绪状态，进入 onMounted 时已经是 interactive/complete
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        preloadStore.pageReady = true;
      }, {once: true});
    } else {
      preloadStore.pageReady = true;
    }
  }
  cleanupHotkeys = setupGlobalHotkeys();
  document.addEventListener('visibilitychange', handleVisibilityChange);
  preloadStore.registerTask({
    id: 'site-assets',
    phase: t('basic.preload.siteAssets'),
    run: async () => {
      await waitForSiteAssets();
    }
  });
  preloadStore.registerTask({
    id: 'remote-i18n',
    phase: t('basic.preload.remoteI18n'),
    run: async () => {
      if (typeof window === 'undefined') return;
      await loadRemoteLangMessages(appStore.cdnLangSource, locale.value);
    }
  });
  // 若本地已有未过期的同步缓存则跳过该预加载阶段；过期或首次进入才检查同步（8 秒超时自动跳过）
  if (typeof window !== 'undefined' && wishlistStore.shouldSyncPresetWishlists(locale.value)) {
    preloadStore.registerTask({
      id: 'remote-wishlist',
      phase: t('basic.preload.remoteWishlist'),
      run: async () => {
        await wishlistStore.syncPresetWishlists(locale.value, {timeoutMs: 8000});
      }
    });
  }

  try {
    await preloadStore.runAll();
  } catch (err) {
    console.warn('[Preload] runAll 异常（不阻塞应用）:', err);
  }

  watch(
      () => locale.value,
      async (newLang, oldLang) => {
        if (newLang === oldLang) return;
        try {
          await loadRemoteLangMessages(appStore.cdnLangSource, newLang);
          await wishlistStore.syncPresetWishlists(newLang, {timeoutMs: 8000});
        } catch (err) {
          console.warn('[remote_i18n] 语言切换加载失败:', newLang, err);
        }
      }
  );

  watch(
      () => appStore.cdnLangSource,
      async (newSource, oldSource) => {
        if (newSource === oldSource) return;
        try {
          await loadRemoteLangMessages(newSource, locale.value, {forceRefresh: true});
          await wishlistStore.syncPresetWishlists(locale.value, {force: true, timeoutMs: 8000});
        } catch (err) {
          console.warn('[remote_i18n] CDN 源切换加载失败:', newSource, err);
        }
      }
  );

  document.dispatchEvent(new Event('render-event'));
  reminderStore.init();

  // 赞助者与特权身份全局禁用广告与追踪代码
  watch(
      () => authStore.user,
      (user) => {
        if (typeof window === 'undefined') return;
        const all = [...(user?.role || []), ...((user?.privilege || []) as string[])];
        const isDonor = all.some(r =>
            ['contributor', 'contributor1', 'contributor2', 'contributor3', 'contributor4', 'contributor5', 'root', 'admin', 'super', 'dev'].includes(r)
        );
        if (isDonor) {
          (window as any)['ga-disable-G-M7GHT4Z92C'] = true;
        }
      },
      {immediate: true}
  );
});

onUnmounted(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  if (cleanupHotkeys) {
    cleanupHotkeys();
    cleanupHotkeys = null;
  }
});

/**
 * 页面被切到后台时暂停活动提醒计时与未读私信轮询，回到前台立即恢复并拉一次未读
 */
const handleVisibilityChange = () => {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    reminderStore.pauseWorker();
    messagesUnreadStore.stop();
  } else {
    if (reminderStore.isReminderRoute()) {
      reminderStore.resumeWorker();
    }
    messagesUnreadStore.start();
  }
};
</script>

<template>
  <v-progress-linear
      :active="isPageNavigating"
      indeterminate
      color="amber"
      height="3"
      class="position-fixed top-0 left-0"
      style="z-index: var(--z-top-progress, 7000);"/>

  <GlobalPreloadOverlay/>
  <GlobalSupportPrompt/>
  <MediaViewer/>
  <ScrollUpBtn/>
  <AppMessageWidget/>
  <GlobalConfirmDialog/>

  <router-view></router-view>
</template>
