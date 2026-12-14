/**
 * Widget 挂件就绪事件通知模块
 *
 * 供浏览器自动化工具（渲染引擎）监听。
 * 挂件组件在完成数据加载、DOM 渲染和图片装载后主动发出就绪信号，
 * 避免在 SPA / SSG 客户端水合完成前提前截屏导致截取到预渲染首页。
 * 派发前还会等待全局预加载遮罩完全退出，避免截图中残留全屏 loading。
 */

import { usePreloadStore } from "~/stores/preloadStore";

export interface WidgetReadyDetail {
  ready: boolean;
  category?: string;
  id?: string;
  url?: string;
  timestamp: number;
  [key: string]: any;
}

// 全局预加载遮罩最长等待时间，异常情况下不永久阻塞就绪通知
const GLOBAL_PRELOAD_MAX_WAIT = 12000;

// 已派发就绪通知的页面路径，同一页面只通知一次
let notifiedPath: string | null = null;

/**
 * 等待全局预加载遮罩退出
 * 以预加载状态机为准，appLoading 为 false 且 pageReady 为 true 时视为完成，
 * 随后再等两帧渲染，确保遮罩 DOM 已从页面移除
 */
const waitForGlobalPreload = async (): Promise<void> => {
  let store: ReturnType<typeof usePreloadStore> | null = null;

  try {
    store = usePreloadStore();
  } catch (e) {
    // 无 pinia 上下文（独立渲染等场景）时不阻塞就绪通知
    return;
  }

  const deadline = Date.now() + GLOBAL_PRELOAD_MAX_WAIT;

  while (Date.now() < deadline) {
    if (!store.appLoading && store.pageReady) {
      await new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      await new Promise(resolve => setTimeout(resolve, 100));
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 100));
  }
};

/**
 * 全局预加载完成后派发就绪通知
 * 1. 设置 window 全局标记 window.__WIDGET_READY__ = true
 * 2. 派发 window 及 document 的 'widget:ready' / 'widget-ready' CustomEvent
 * 3. 调用 Playwright 等自动化工具注入的 window.onWidgetReady 回调
 */
const emitWidgetReady = async (meta?: Record<string, any>): Promise<void> => {
  await waitForGlobalPreload();

  if (typeof window === 'undefined') return;

  const detail: WidgetReadyDetail = {
    ready: true,
    timestamp: Date.now(),
    url: window.location.href,
    ...meta,
  };

  (window as any).__WIDGET_READY__ = true;
  (window as any).__WIDGET_META__ = detail;

  // 派发 DOM 自定义事件
  try {
    const event = new CustomEvent('widget:ready', { detail });
    window.dispatchEvent(event);
    document.dispatchEvent(event);

    const altEvent = new CustomEvent('widget-ready', { detail });
    window.dispatchEvent(altEvent);
    document.dispatchEvent(altEvent);
  } catch (e) {
    console.warn('[WidgetNotifier] 派发 widget:ready 事件异常:', e);
  }

  // 调用 Playwright 注入的 RPC 函数
  if (typeof (window as any).onWidgetReady === 'function') {
    try {
      (window as any).onWidgetReady(detail);
    } catch (err) {
      console.warn('[WidgetNotifier] onWidgetReady 宿主回调执行失败:', err);
    }
  }
};

/**
 * 触发 Widget 就绪通知
 * 内部先等待全局预加载遮罩退出，再派发就绪信号，调用方无需关心全局 loading 状态；
 * 同一页面路径只派发一次，组件挂载、容器 mounted、路由监听等多处重复触发会被忽略
 */
export function notifyWidgetReady(meta?: Record<string, any>): void {
  if (typeof window === 'undefined') return;

  const currentPath = window.location.pathname;
  if (notifiedPath === currentPath) return;
  notifiedPath = currentPath;

  void emitWidgetReady(meta);
}
