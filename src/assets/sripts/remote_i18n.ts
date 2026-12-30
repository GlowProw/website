/**
 * 远程 CDN 游戏数据翻译加载器
 */
import { storage } from "./index";
import { getAppI18n } from "@/i18n/index";
import { clearI18nNameCache } from "./i18n_read_name";
import { SUPPORTED_LANGS, isSupportedLang, toCDNLang } from "@/config/languages";
import type { CategoryFetch, CDNLangSource } from "@/assets/types/I18n";

export const CDN_LANG_SOURCES: CDNLangSource[] = [
    {
        key: 'local-test',
        label: 'local-test',
        baseUrl: '/lang-local',
        isDev: true
    },
    {
        key: 'glow-prow',
        label: 'glow-prow',
        baseUrl: 'https://lang.glow-prow.top/src/data'
    }
];

export const DEFAULT_CDN_SOURCE = 'glow-prow';

export function getCDNSource(key?: string | null): CDNLangSource {
    const found = CDN_LANG_SOURCES.find(s => s.key === key);
    return found || CDN_LANG_SOURCES.find(s => s.key === DEFAULT_CDN_SOURCE)!;
}

/**
 * 会话缓存版本号：分类列表有增减时递增，避免旧会话缓存挡住新分类的翻译
 */
const LANG_CACHE_VERSION = 3;

const CATEGORIES: CategoryFetch[] = [
    { file: 'ships', bundleKey: 'ships' },
    { file: 'items', bundleKey: 'items' },
    { file: 'items_ammunition', bundleKey: 'items', mergeWith: 'items' },
    { file: 'commodities', bundleKey: 'commodities' },
    { file: 'calendar', bundleKey: 'calendar' },
    { file: 'materials', bundleKey: 'materials' },
    { file: 'factions', bundleKey: 'factions' },
    { file: 'modifications', bundleKey: 'modifications' },
    { file: 'perks', bundleKey: 'perks' },
    { file: 'seasons', bundleKey: 'seasons' },
    { file: 'locations', bundleKey: 'locations' },
    { file: 'ultimates', bundleKey: 'ultimates' },
    { file: 'ranks', bundleKey: 'ranks' },
    { file: 'cosmetics', bundleKey: 'cosmetics' },
    { file: 'events', bundleKey: 'events' },
    { file: 'worldEvents', bundleKey: 'worldEvents' },
    { file: 'empireSkills', bundleKey: 'empireSkills' },
    { file: 'mapLocations', bundleKey: 'mapLocations' },
    { file: 'sets', bundleKey: 'sets' },
    { file: 'regions', bundleKey: 'regions' },
    { file: 'territories', bundleKey: 'territories' },
    { file: 'npcs', bundleKey: 'npcs' },
    { file: 'enemies', bundleKey: 'enemies' },
    { file: 'treasureMaps', bundleKey: 'treasureMaps' },
    { file: 'zones', bundleKey: 'zones' },
    { file: 'masterys', bundleKey: 'masterys' },
    { file: 'quest', bundleKey: 'quests' },
];

const cacheKey = (sourceKey: string, lang: string) => `i18n_cache_${sourceKey}_${lang}_v${LANG_CACHE_VERSION}`;

/**
 * 读取会话缓存（sessionStorage：同一标签页会话内刷新页面依然保留）
 */
function readSessionCache(sourceKey: string, lang: string): Record<string, any> | null {
    const cached = storage.session.get(cacheKey(sourceKey, lang));
    if (cached?.code === 0 && cached.data?.value && typeof cached.data.value === 'object') {
        return cached.data.value;
    }
    return null;
}

/**
 * 写入会话缓存；容量超限时静默失败（不影响本次内存合并结果）
 */
function writeSessionCache(sourceKey: string, lang: string, value: Record<string, any>): void {
    try {
        storage.session.set(cacheKey(sourceKey, lang), value);
    } catch {
        // sessionStorage 配额不足等情况忽略
    }
}

/**
 * 请求单个远程分类翻译 JSON 数据，超时或非 JSON 响应时返回 null
 *
 * @param url 远程分类 JSON 地址
 * @param timeoutMs 超时毫秒数
 */
async function fetchCategory(url: string, timeoutMs: number): Promise<Record<string, any> | null> {
    try {
        const resp = await fetch(url, {
            method: 'GET',
            cache: 'no-store',
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout(timeoutMs)
        });
        if (!resp.ok) return null;
        const contentType = resp.headers.get('content-type') || '';
        if (contentType && !contentType.includes('application/json') && !contentType.includes('text/plain')) {
            return null;
        }
        const json = await resp.json();
        return (json && typeof json === 'object') ? json : null;
    } catch {
        return null;
    }
}

/**
 * 开发环境兜底目录，由 vite 中间件直接读取本地语言包
 */
const DEV_LANG_FALLBACK_BASE = import.meta.env.DEV ? '/snb-lang-data' : '';

/**
 * 开发环境优先读取本地语言包，未命中时再回退到远程 CDN
 */
async function fetchCategoryWithDevFallback(url: string, devUrl: string, timeoutMs: number) {
    if (DEV_LANG_FALLBACK_BASE) {
        const local = await fetchCategory(devUrl, timeoutMs);
        if (local) return local;
    }
    return fetchCategory(url, timeoutMs);
}

export async function loadRemoteLangMessages(
    sourceKey: string,
    lang: string,
    opts: { forceRefresh?: boolean; timeoutMs?: number } = {}
): Promise<{ ok: boolean; fromCache: boolean; fetchedCategories: number }> {
    if (!isSupportedLang(lang)) return { ok: false, fromCache: false, fetchedCategories: 0 };

    const source = getCDNSource(sourceKey);
    const base = source.baseUrl.replace(/\/+$/, '');
    const cdnLang = toCDNLang(lang);
    const perCatTimeout = (opts.timeoutMs ?? 10000);

    const i18n = getAppI18n();
    if (!i18n || !i18n.global || typeof i18n.global.setLocaleMessage !== 'function') {
        return { ok: false, fromCache: false, fetchedCategories: 0 };
    }

    // 会话缓存优先：同一标签页会话内刷新页面直接复用上次下载内容，不再重复请求
    // forceRefresh（如手动切换 CDN 源后强制刷新）、本地测试源（isDev）或开发环境不读缓存，保证本地语言包改完刷新即生效
    if (!opts.forceRefresh && !source.isDev && !import.meta.env.DEV) {
        const cachedBundle = readSessionCache(source.key, lang);
        if (cachedBundle) {
            mergeIntoI18n(i18n.global, lang, cachedBundle);
            return { ok: true, fromCache: true, fetchedCategories: 0 };
        }
    }

    // 缓存缺失（首次访问/新开会话）、本地测试源或强制刷新：并行 fetch 所有 category
    const results = await Promise.allSettled(CATEGORIES.map(c => {
        const remoteUrl = `${base}/${cdnLang}/${c.file}.json`;
        if (source.isDev) {
            return fetchCategory(remoteUrl, perCatTimeout);
        }
        const devUrl = `${DEV_LANG_FALLBACK_BASE}/${cdnLang}/${c.file}.json`;
        return fetchCategoryWithDevFallback(remoteUrl, devUrl, perCatTimeout);
    }));

    const bundle: Record<string, any> = {};
    let fetchedCount = 0;

    CATEGORIES.forEach((cat, idx) => {
        const res = results[idx];
        if (res.status === 'fulfilled' && res.value) {
            fetchedCount++;
            const data = res.value;
            if (cat.mergeWith && bundle[cat.bundleKey]) {
                bundle[cat.bundleKey] = { ...bundle[cat.bundleKey], ...data };
            } else {
                bundle[cat.bundleKey] = data;
            }
        }
    });

    if (fetchedCount > 0) {
        const wrapped = { snb: bundle };
        if (!source.isDev && !import.meta.env.DEV) {
            writeSessionCache(source.key, lang, wrapped);
        }
        mergeIntoI18n(i18n.global, lang, wrapped);
        return { ok: true, fromCache: false, fetchedCategories: fetchedCount };
    }

    // 网络全部失败：强制刷新或在线请求失败时，仍尝试用会话内旧缓存兜底
    const fallbackBundle = readSessionCache(source.key, lang);
    if (fallbackBundle) {
        mergeIntoI18n(i18n.global, lang, fallbackBundle);
        return { ok: true, fromCache: true, fetchedCategories: 0 };
    }

    return { ok: false, fromCache: false, fetchedCategories: 0 };
}

export async function loadAllRemoteLangMessages(
    sourceKey: string,
    opts: { forceRefresh?: boolean; timeoutMs?: number } = {}
): Promise<{ succeeded: string[]; failed: string[]; categoryStats: Record<string, number> }> {
    const results = await Promise.allSettled(
        SUPPORTED_LANGS.map(lang => loadRemoteLangMessages(sourceKey, lang, opts))
    );

    const succeeded: string[] = [];
    const failed: string[] = [];
    const categoryStats: Record<string, number> = {};

    results.forEach((res, idx) => {
        const lang = SUPPORTED_LANGS[idx];
        if (res.status === 'fulfilled' && res.value.ok) {
            succeeded.push(lang);
            categoryStats[lang] = res.value.fetchedCategories;
        } else {
            failed.push(lang);
            categoryStats[lang] = 0;
        }
    });

    return { succeeded, failed, categoryStats };
}

function isPlainObject(v: any): boolean {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function deepMergeSafe(target: any, ...sources: any[]): any {
    let result = { ...(isPlainObject(target) ? target : {}) };
    for (const src of sources) {
        if (!isPlainObject(src)) continue;
        for (const key in src) {
            const sv = src[key];
            if (isPlainObject(sv)) {
                if (!isPlainObject(result[key])) result[key] = {};
                result[key] = deepMergeSafe(result[key], sv);
            } else {
                result[key] = sv;
            }
        }
    }
    return result;
}

function mergeIntoI18n(i18nGlobal: any, locale: string, remoteMessages: Record<string, any>) {
    try {
        const existing = i18nGlobal.getLocaleMessage(locale) || {};
        const merged = deepMergeSafe(existing, remoteMessages);
        i18nGlobal.setLocaleMessage(locale, merged);
        // 远程翻译数据注入后，清理名称缓存以强制更新为最新翻译
        clearI18nNameCache();
        // 画布等非响应式渲染方依靠该事件重绘，否则会停留在 key 文本
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('glow-prow:i18n-updated', {detail: {locale}}));
        }
    } catch (err) {
        console.warn('[remote_i18n] merge 失败:', err);
    }
}

export function clearRemoteLangCache(sourceKey: string) {
    for (const lang of SUPPORTED_LANGS) {
        storage.session.rem(cacheKey(sourceKey, lang));
    }
    clearI18nNameCache();
}
