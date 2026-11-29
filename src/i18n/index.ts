import language, { normalizeLang, SUPPORTED_LANGS, DEFAULT_LANG, FALLBACK_LANG, isSupportedLang } from '@/config/languages'
import { createI18n, type MessageContext } from 'vue-i18n';

// 网站翻译（本地兜底 — 运行时将从 CDN 远程加载完整翻译覆盖）
import zh_CN_local from '@/lang/zh_CN/data.json';
import zh_CN_meta from '@/lang/zh_CN/meta.json';

import zh_TW_local from '@/lang/zh_TW/data.json';
import zh_TW_meta from '@/lang/zh_TW/meta.json';

import en_US_local from '@/lang/en_US/data.json';
import en_US_meta from '@/lang/en_US/meta.json';

import Storage from "@/assets/sripts/storage";

const storage = new Storage();

export const messageCompiler = (message: any) => {
    return (ctx: MessageContext) => {
        const raw = message?.toString?.() ?? String(message ?? '');

        try {
            // 兼容 <i18n-t> 组件插槽模式（vue-i18n 要求返回经 ctx.normalize 处理的 VNode 数组）
            if (ctx.type === 'vnode') {
                const parts: any[] = [];
                const values = (ctx.values || {}) as Record<string, any>;

                if (Array.isArray(values.__)) {
                    const regex = /%s/g;
                    let lastIndex = 0;
                    let argIndex = 0;
                    let match: RegExpExecArray | null;
                    while ((match = regex.exec(raw)) !== null) {
                        if (match.index > lastIndex) {
                            parts.push(raw.slice(lastIndex, match.index));
                        }
                        const arg = values.__[argIndex++];
                        if (Array.isArray(arg)) {
                            parts.push(...arg);
                        } else if (arg !== undefined && arg !== null) {
                            parts.push(arg);
                        }
                        lastIndex = regex.lastIndex;
                    }
                    if (lastIndex < raw.length) {
                        parts.push(raw.slice(lastIndex));
                    }
                } else {
                    const regex = /\{\{?(\w+)\}?\}/g;
                    let lastIndex = 0;
                    let match: RegExpExecArray | null;
                    while ((match = regex.exec(raw)) !== null) {
                        if (match.index > lastIndex) {
                            parts.push(raw.slice(lastIndex, match.index));
                        }
                        const key = match[1];
                        const namedVal = typeof ctx.named === 'function' ? ctx.named(key) : undefined;
                        const val = namedVal !== undefined
                            ? namedVal
                            : (/^\d+$/.test(key) && typeof ctx.list === 'function' ? ctx.list(Number(key)) : values[key]);

                        if (val !== undefined) {
                            if (Array.isArray(val)) {
                                parts.push(...val);
                            } else {
                                parts.push(val);
                            }
                        } else {
                            parts.push(match[0]);
                        }
                        lastIndex = regex.lastIndex;
                    }
                    if (lastIndex < raw.length) {
                        parts.push(raw.slice(lastIndex));
                    }
                }

                const normalize = (ctx as any).normalize;
                return typeof normalize === 'function' ? normalize(parts) : parts;
            }

            if (!ctx.values) {
                return message;
            }

            let result = raw;

            const stringifyVal = (val: any): string => {
                if (val === undefined || val === null) return '';
                if (typeof val === 'string') return val;
                if (val instanceof Error) return val.message || val.name;
                if (typeof val === 'object') {
                    try { return val.message || val.code || JSON.stringify(val); } catch { return String(val); }
                }
                return String(val);
            };

            // 检查是否存在 __ 属性（Vue I18n 数组参数的约定）
            if (ctx.values.__) {
                // 处理数组参数（%s 占位符）
                let argIndex = 0;
                result = result.replace(/%s/g, () => {
                    // @ts-ignore
                    const arg = ctx.values.__[argIndex++];
                    return stringifyVal(arg);
                })
            } else {
                // 处理对象参数
                // 支持 {named} 和 {{named}} 两种格式
                result = result.replace(/\{\{?(\w+)\}?\}/g, (match: any, placeholder: any) => {
                    if (ctx.values[placeholder] !== undefined) {
                        return stringifyVal(ctx.values[placeholder]);
                    }
                    return match; // 保持原样而不是返回空字符串
                })
            }

            return result;
        } catch (err) {
            if (ctx.type === 'vnode') {
                const normalize = (ctx as any).normalize;
                return typeof normalize === 'function' ? normalize([raw]) : [raw];
            }
            return message;
        }
    };
};

const isObject = (item: any) => {
    return (item && typeof item === 'object' && !Array.isArray(item));
}

const deepMerge = (target: any, ...sources: any[]): any => {
    if (!sources.length) return target;
    const source = sources.shift();

    if (isObject(target) && isObject(source)) {
        for (const key in source) {
            if (isObject(source[key])) {
                if (!target[key]) Object.assign(target, { [key]: {} });
                deepMerge(target[key], source[key]);
            } else {
                Object.assign(target, { [key]: source[key] });
            }
        }
    }

    return deepMerge(target, ...sources);
}

/**
 * 从语言配置的回退语言字段中寻找回退语言
 */
export const getFallbackLocale = (): string => {
    return FALLBACK_LANG;
};

/**
 * 获取浏览器语言并匹配支持的语言
 */
const getBrowserLocale = (): string => {
    const fallbackLocale = getFallbackLocale();
    const browserLang = typeof navigator !== 'undefined' ? (navigator.language || (navigator as any).userLanguage) : null;
    const matched = normalizeLang(browserLang);
    return matched || fallbackLocale;
};

/**
 * 获取最终使用的语言
 */
const getInitialLocale = (): string => {
    const fallbackLocale = getFallbackLocale();

    if (typeof window !== 'undefined' && window.location) {
        // 优先读取 URL 路径前缀中的语言（如 /zh-CN/..., /en-US/...）
        const pathSeg = window.location.pathname.split('/').filter(Boolean)[0];
        if (pathSeg && isSupportedLang(pathSeg)) {
            storage.local.set('lang', { value: pathSeg });
            return pathSeg;
        }

        // 兼容 URL query 参数中的 lang
        if (window.location.search) {
            const urlParams = new URLSearchParams(window.location.search);
            const urlLangParam = urlParams.get('lang');
            const normalizedUrlLang = normalizeLang(urlLangParam);
            if (normalizedUrlLang) {
                storage.local.set('lang', { value: normalizedUrlLang });
                return normalizedUrlLang;
            }
        }
    }

    // 其次使用本地存储的语言
    const rawStored = storage.local.get('lang')?.data?.value;
    const storedLang = (typeof rawStored === 'object' && rawStored !== null && rawStored.value) ? rawStored.value : rawStored;
    if (typeof storedLang === 'string' && isSupportedLang(storedLang)) {
        return storedLang;
    }

    // 使用浏览器语言
    const browserLocale = getBrowserLocale();

    // 目标语言缺失，从回退语言字段中找
    return browserLocale || fallbackLocale;
};

const en_US_bundle = deepMerge({}, en_US_local, en_US_meta, { 'snb': {} });
const zh_CN_bundle = deepMerge({}, en_US_bundle, zh_CN_local, zh_CN_meta, { 'snb': {} });
const zh_TW_bundle = deepMerge({}, en_US_bundle, zh_TW_local, zh_TW_meta, { 'snb': {} });

const mergedI18nMessages = {
    'en-US': en_US_bundle,
    'zh-CN': zh_CN_bundle,
    'zh-TW': zh_TW_bundle,
};

let globalI18nInstance: any = null;

export const createAppI18n = (locale?: string) => {
    const instance = createI18n({
        legacy: false,
        messageCompiler,
        locale: locale || getInitialLocale(),
        fallbackLocale: getFallbackLocale(),
        fallbackRoot: true,
        missingWarn: false,
        fallbackWarn: false,
        messages: mergedI18nMessages,
        globalInjection: false,
    });
    globalI18nInstance = instance;
    return instance;
};

export const getAppI18n = () => {
    if (!globalI18nInstance) {
        globalI18nInstance = createAppI18n();
    }
    return globalI18nInstance;
};


