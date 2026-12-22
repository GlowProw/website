import {computed, ref, onMounted} from 'vue'
import {defineStore} from 'pinia'
import {storage_account} from "@/assets/sripts/index";
import { useRegisterSW } from 'virtual:pwa-register/vue'

const CONFIG_KEYS = {
    OPEN_NEW_WINDOW: 'openNewWindow',
    ICON_SIZE: 'iconSize',
    THEME: 'theme',
    LANGUAGE: 'language',
    SIDEBAR_COLLAPSED: 'sidebarCollapsed',
    DEBUG: 'debug',
    CAPTCHA_TYPE: 'captchaType',
    CDN_LANG_SOURCE: 'cdnLangSource',
    HTTP_RETRY_COUNT: 'httpRetryCount'
} as const

// 全局预捕获 PWA 安装事件
let deferredInstallPrompt: any = null
if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault()
        deferredInstallPrompt = e
    })
}

export const useAppStore = defineStore('app', () => {
    // 开发者调试模式
    const isDebug = ref(false)

    const headerDrawer = ref(false)
    // 全局搜索抽屉状态
    const globalSearchDrawer = ref(false)

    // 人机验证服务类型 ('turnstile' | 'svg')
    const captchaType = ref<'turnstile' | 'svg'>('turnstile')

    // CDN 远程翻译文本源（'glow-prow' | 'local-test'）
    const cdnLangSource = ref<string>('glow-prow')

    // 请求底层重连次数（0=不重连，默认3次，可选 0/2/3/4/5）
    const httpRetryCount = ref<number>(3)

    // 是否在新窗口打开项目
    const itemOpenNewWindow = ref(false)

    // 图标大小
    const iconSize = ref({
        size: 99,
        box: {
            margin: 1,
            padding: 1,
        },
        icon: {
            margin: 0,
            padding: 0,
        },
    })

    // 应用主题
    const theme = ref('light')

    // 当前语言
    const language = ref('zh-CN')

    // 侧边栏是否折叠
    const sidebarCollapsed = ref(false)

    // PWA 状态
    const {
        offlineReady: pwaOfflineReady,
        needRefresh: pwaNeedRefresh,
        updateServiceWorker: pwaUpdateServiceWorker,
    } = useRegisterSW({
        immediate: true,
    })

    const pwaInstallPrompt = ref<any>(null)
    const isPwaInstalled = ref(false)

    // 是否是深色主题
    const isDarkTheme = computed(() => theme.value === 'dark')

    // 是否是新窗口打开的配置状态
    const isOpenInNewWindow = computed(() => itemOpenNewWindow.value)

    // 侧边栏状态
    const isSidebarCollapsed = computed(() => sidebarCollapsed.value)

    /**
     * 初始化应用配置
     */
    const initializeAppConfig = () => {
        // 从存储中加载所有配置
        itemOpenNewWindow.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.OPEN_NEW_WINDOW,
            {defaultValue: false}
        )

        iconSize.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.ICON_SIZE,
            {
                defaultValue: {
                    size: 99,
                    box: { margin: 1, padding: 1 },
                    icon: { margin: 0, padding: 0 },
                }
            }
        )

        theme.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.THEME,
            {defaultValue: 'light'}
        )

        language.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.LANGUAGE,
            {defaultValue: 'zh-CN'}
        )

        sidebarCollapsed.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.SIDEBAR_COLLAPSED,
            {defaultValue: false}
        )

        isDebug.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.DEBUG,
            {defaultValue: false}
        )

        captchaType.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.CAPTCHA_TYPE,
            {defaultValue: 'turnstile'}
        )

        cdnLangSource.value = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.CDN_LANG_SOURCE,
            {defaultValue: 'glow-prow'}
        )

        const storedRetry = storage_account.getConfigurationItem(
            'app',
            CONFIG_KEYS.HTTP_RETRY_COUNT,
            {defaultValue: 3}
        )
        httpRetryCount.value = [0, 2, 3, 4, 5].includes(Number(storedRetry)) ? Number(storedRetry) : 3
        if (typeof window !== 'undefined' && window.localStorage) {
            try {
                window.localStorage.setItem('app_http_retry_count', String(httpRetryCount.value))
            } catch {
                // ignore
            }
        }

        // 应用主题
        applyTheme(theme.value)
    }

    /**
     * 设置开发者调试模式
     * @param value - true/false
     */
    const setDebug = (value: boolean) => {
        isDebug.value = value
        storage_account.updateConfiguration('app', CONFIG_KEYS.DEBUG, value)
        return value
    }

    /**
     * 设置人机验证服务提供商
     * @param type - 'turnstile' | 'svg'
     */
    const setCaptchaType = (type: 'turnstile' | 'svg') => {
        captchaType.value = type
        storage_account.updateConfiguration('app', CONFIG_KEYS.CAPTCHA_TYPE, type)
        return type
    }

    /**
     * 设置 CDN 远程翻译源
     * @param source - 'glow-prow' | 'local-test'
     */
    const setCdnLangSource = (source: string) => {
        cdnLangSource.value = source
        storage_account.updateConfiguration('app', CONFIG_KEYS.CDN_LANG_SOURCE, source)
        return source
    }

    /**
     * 设置请求底层重连次数
     * @param count - 0（不重连）或 2~5 次
     */
    const setHttpRetryCount = (count: number) => {
        const normalized = [0, 2, 3, 4, 5].includes(Number(count)) ? Number(count) : 3
        httpRetryCount.value = normalized
        storage_account.updateConfiguration('app', CONFIG_KEYS.HTTP_RETRY_COUNT, normalized)
        if (typeof window !== 'undefined' && window.localStorage) {
            try {
                window.localStorage.setItem('app_http_retry_count', String(normalized))
            } catch {
                // ignore
            }
        }
        return normalized
    }

    /**
     * 切换是否在新窗口打开项目
     * @param value - true/false 或 undefined 表示切换
     */
    const toggleItemOpenNewWindow = (value?: boolean) => {
        const newValue = value !== undefined ? value : !itemOpenNewWindow.value
        itemOpenNewWindow.value = newValue

        // 保存到本地存储
        storage_account.updateConfiguration('app', CONFIG_KEYS.OPEN_NEW_WINDOW, newValue)

        return newValue
    }

    const setIconSize = (newValue: any) => {
        iconSize.value = newValue

        // 保存到本地存储
        storage_account.updateConfiguration('app', CONFIG_KEYS.ICON_SIZE, newValue)

        return newValue
    }

    /**
     * 设置应用主题
     * @param themeName - 主题名称: 'light' | 'dark' | 'auto'
     */
    const setTheme = (themeName: 'light' | 'dark' | 'auto') => {
        theme.value = themeName

        // 保存到本地存储
        storage_account.updateConfiguration('app', CONFIG_KEYS.THEME, themeName)

        // 应用主题
        applyTheme(themeName)

        return themeName
    }

    /**
     * 切换主题
     */
    const toggleTheme = () => {
        const newTheme = theme.value === 'light' ? 'dark' : 'light'
        return setTheme(newTheme)
    }

    /**
     * 设置语言
     * @param lang - 语言代码
     */
    const setLanguage = (lang: string) => {
        language.value = lang

        // 保存到本地存储
        storage_account.updateConfiguration('app', CONFIG_KEYS.LANGUAGE, lang)

        if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.lang = lang
        }

        return lang
    }

    /**
     * 切换侧边栏状态
     * @param collapsed - true/false 或 undefined 表示切换
     */
    const toggleSidebar = (collapsed?: boolean) => {
        const newValue = collapsed !== undefined ? collapsed : !sidebarCollapsed.value
        sidebarCollapsed.value = newValue

        // 保存到本地存储
        storage_account.updateConfiguration('app', CONFIG_KEYS.SIDEBAR_COLLAPSED, newValue)

        return newValue
    }

    /**
     * 重置所有设置为默认值
     */
    const resetToDefaults = () => {
        itemOpenNewWindow.value = false
        iconSize.value = {
            size: 99,
            box: {
                margin: 1,
                padding: 1,
            },
            icon: {
                margin: 0,
                padding: 0,
            }
        }
        theme.value = 'light'
        language.value = 'zh-CN'
        sidebarCollapsed.value = false
        captchaType.value = 'turnstile'
        cdnLangSource.value = 'glow-prow'

        // 保存到本地存储
        storage_account.updateConfiguration('app', CONFIG_KEYS.OPEN_NEW_WINDOW, false)
        storage_account.updateConfiguration('app', CONFIG_KEYS.ICON_SIZE, {
            icon: 99,
            margin: 1,
            padding: 1,
        })
        storage_account.updateConfiguration('app', CONFIG_KEYS.THEME, 'light')
        storage_account.updateConfiguration('app', CONFIG_KEYS.LANGUAGE, 'zh-CN')
        storage_account.updateConfiguration('app', CONFIG_KEYS.SIDEBAR_COLLAPSED, false)
        storage_account.updateConfiguration('app', CONFIG_KEYS.CAPTCHA_TYPE, 'turnstile')
        storage_account.updateConfiguration('app', CONFIG_KEYS.CDN_LANG_SOURCE, 'glow-prow')

        // 应用默认主题
        applyTheme('light')

        console.log('App config reset to defaults')
    }

    /**
     * 获取当前所有配置
     */
    const getCurrentConfig = () => {
        return {
            openNewWindow: itemOpenNewWindow.value,
            iconSize: iconSize.value,
            theme: theme.value,
            language: language.value,
            sidebarCollapsed: sidebarCollapsed.value,
            isDarkTheme: isDarkTheme.value
        }
    }

    /**
     * 应用主题到文档
     * @private
     */
    const applyTheme = (themeName: string) => {
        if (typeof document === 'undefined') return
        const html = document.documentElement
        if (!html) return

        // 移除现有主题类
        html.classList.remove('theme-light', 'theme-dark')

        if (themeName === 'auto') {
            // 自动模式：根据系统偏好设置
            const prefersDark = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
            html.classList.add(prefersDark ? 'theme-dark' : 'theme-light')
        } else {
            html.classList.add(`theme-${themeName}`)
        }

        // 设置 data-theme 属性
        html.setAttribute('data-theme', themeName)
    }

    const initializePwa = () => {
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
            return
        }

        // 如果在 Setup 之前就已经预捕获到了事件，自动同步
        if (deferredInstallPrompt) {
            pwaInstallPrompt.value = deferredInstallPrompt
        }

        // 捕获 PWA 安装提示
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault()
            deferredInstallPrompt = e
            pwaInstallPrompt.value = e
        })

        // 监听安装完成事件
        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null
            pwaInstallPrompt.value = null
            console.log('PWA was installed')
        })

        // 定时更新 PWA 安装状态
        const updateInstallStatus = () => {
            if (typeof window !== 'undefined' && window.matchMedia) {
                isPwaInstalled.value = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any)?.standalone === true
            }
        }
        updateInstallStatus()
        window.addEventListener('resize', updateInstallStatus)
    }

    initializeAppConfig()
    initializePwa()

    return {
        // 状态 (State)
        isDebug,
        headerDrawer,
        globalSearchDrawer,
        captchaType,
        cdnLangSource,
        httpRetryCount,
        itemOpenNewWindow,
        iconSize,
        theme,
        language,
        sidebarCollapsed,
        pwaOfflineReady,
        pwaInstallPrompt,
        pwaNeedRefresh,
        isPwaInstalled,
        pwaUpdateServiceWorker,

        // 计算属性 (Getters)
        isDarkTheme,
        isOpenInNewWindow,
        isSidebarCollapsed,

        // 操作方法 (Actions)
        initializeAppConfig,
        initializePwa,
        setDebug,
        setCaptchaType,
        setCdnLangSource,
        setHttpRetryCount,
        toggleItemOpenNewWindow,
        setIconSize,
        setTheme,
        toggleTheme,
        setLanguage,
        toggleSidebar,
        resetToDefaults,
        getCurrentConfig
    }
})
