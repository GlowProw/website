/**
 * 主程序入口
 */

// Node SSR 环境下为 Vuetify / JSDOM 补全缺失的全局浏览器对象
if (typeof globalThis !== 'undefined') {
    if (typeof (globalThis as any).ResizeObserver === 'undefined') {
        (globalThis as any).ResizeObserver = class {
            observe() {
            }

            unobserve() {
            }

            disconnect() {
            }
        };
    }
    if (typeof (globalThis as any).IntersectionObserver === 'undefined') {
        (globalThis as any).IntersectionObserver = class {
            observe() {
            }

            unobserve() {
            }

            disconnect() {
            }
        };
    }
    if (typeof (globalThis as any).matchMedia === 'undefined') {
        (globalThis as any).matchMedia = (query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {
            },
            removeListener: () => {
            },
            addEventListener: () => {
            },
            removeEventListener: () => {
            },
            dispatchEvent: () => false,
        });
    }
    if (typeof (globalThis as any).visualViewport === 'undefined') {
        (globalThis as any).visualViewport = {
            width: 1920,
            height: 1080,
            offsetLeft: 0,
            offsetTop: 0,
            pageLeft: 0,
            pageTop: 0,
            scale: 1,
            addEventListener: () => {
            },
            removeEventListener: () => {
            },
        };
    }
}

import App from './App.vue'
import {ViteSSG} from 'vite-ssg'
import {createPinia} from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import {createAppI18n} from './i18n'
import {createAppVuetify} from './vuetify'
import {routes, scrollBehavior, setupRouterGuards} from '~/router'
import {initGlobalErrorCapture} from './assets/sripts/error_logger'
import Storage from './assets/sripts/storage'
import {initConsoleSecurityNotice, setupExternalLinkInterceptor} from './assets/sripts/external_link_interceptor'
import {vHotkeys} from './directives/v-hotkeys'
import {vSafeHtml} from './directives/v-safe-html'
import Loading from '@/components/Loading.vue'

export const createApp = ViteSSG(
    App,
    {
        routes,
        base: '/',
        scrollBehavior,
    },
    async ({app, router}) => {
        // 客户端优先初始化 IndexedDB 存储并完成旧数据迁移，再启动应用
        await new Storage().ready();
        setupRouterGuards(router)
        const pinia = createPinia()

        // pinia-plugin-persistedstate 依赖 localStorage，仅在客户端使用
        if (!import.meta.env.SSR) {
            pinia.use(piniaPluginPersistedstate)
        }

        const i18n = createAppI18n()
        const vuetify = createAppVuetify()

        app.use(pinia)
        app.use(i18n)
        app.use(vuetify)

        // 全局注册通用组件与快捷键指令
        app.component('Loading', Loading)
        app.directive('hotkeys', vHotkeys)
        app.directive('hotkey', vHotkeys)
        app.directive('safe-html', vSafeHtml)

        // 客户端专属初始化：错误捕获、控制台安全告示与全局外链拦截
        if (!import.meta.env.SSR) {
            initGlobalErrorCapture(app)
            initConsoleSecurityNotice()
            setupExternalLinkInterceptor(router)
            import('./assets/sripts/version_updater').then(m => m.startVersionWatcher())
        }
    }
)
