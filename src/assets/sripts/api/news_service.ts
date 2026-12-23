import { useHttpToken } from "@/assets/sripts/http_util";
import { createApiBase } from "@/assets/sripts/api/api-util";
import { getCurrentLang } from "@/config/languages";

export interface NewsItem {
    id: string;
    content: string;
    mediaUrl?: string[];
    author?: string | null;
    platform: string;
    createdTime: string;
}

export interface NewsQueryParams {
    page?: number;
    limit?: number;
    platform?: string;
    lang?: string;
}

export interface NewsResponseData {
    list: NewsItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    platform?: string;
}

// 列表缓存有效期（毫秒，5 分钟）
const NEWS_LIST_CACHE_TTL = 5 * 60 * 1000;

// 详情缓存有效期（毫秒，5 分钟）
const NEWS_ITEM_CACHE_TTL = 5 * 60 * 1000;

// 按语言分别缓存的新闻列表（key: lang|platform|page|limit）
const newsListCache = new Map<string, { data: any; ts: number }>();

// 按语言分别缓存的新闻详情（key: lang|id）
const newsItemCache = new Map<string, { data: any; ts: number }>();

/**
 * 清理新闻本地缓存（可按语言定向清理）
 * @param lang 目标语言，缺省时清理全部语言缓存
 */
export const clearNewsLocalCache = (lang?: string) => {
    if (!lang) {
        newsListCache.clear();
        newsItemCache.clear();
        return;
    }
    for (const key of Array.from(newsListCache.keys())) {
        if (key.startsWith(`${lang}|`)) newsListCache.delete(key);
    }
    for (const key of Array.from(newsItemCache.keys())) {
        if (key.startsWith(`${lang}|`)) newsItemCache.delete(key);
    }
};

/**
 * 新闻资讯 API 模块
 */
export function useNewsApi() {
    const http = useHttpToken();
    const { handleError, handleResponse } = createApiBase();

    /**
     * 获取新闻列表（支持分页、平台筛选与按语言独立缓存）
     * @param params 查询参数
     * @param options 请求选项，force 为 true 时跳过本地缓存强制刷新
     */
    const getNews = async (params?: NewsQueryParams, options?: { force?: boolean }) => {
        const lang = params?.lang || getCurrentLang();
        const cacheKey = [
            lang || 'default',
            params?.platform || 'all',
            params?.page || 1,
            params?.limit || 10,
        ].join('|');

        if (!options?.force) {
            const cached = newsListCache.get(cacheKey);
            if (cached && Date.now() - cached.ts < NEWS_LIST_CACHE_TTL) {
                return cached.data;
            }
        }

        try {
            const queryParams: Record<string, any> = {};
            if (params?.page) queryParams.page = params.page;
            if (params?.limit) queryParams.limit = params.limit;
            if (params?.platform && params.platform !== 'all') queryParams.platform = params.platform;

            if (lang) {
                queryParams.lang = lang;
            }

            const res = await http.get('news', {
                params: queryParams,
                headers: lang ? { 'x-lang': lang } : undefined,
            });
            const data = handleResponse(res);
            newsListCache.set(cacheKey, { data, ts: Date.now() });
            return data;
        } catch (error) {
            return handleError(error);
        }
    };

    /**
     * 根据 ID 获取单条新闻详情（按语言独立缓存）
     * @param id 新闻标识
     * @param lang 目标语言，缺省时使用当前全局语言
     * @param options 请求选项，force 为 true 时跳过本地缓存强制刷新
     */
    const getNewsItem = async (id: string, lang?: string, options?: { force?: boolean }) => {
        const targetLang = lang || getCurrentLang();
        const cacheKey = `${targetLang || 'default'}|${id}`;

        if (!options?.force) {
            const cached = newsItemCache.get(cacheKey);
            if (cached && Date.now() - cached.ts < NEWS_ITEM_CACHE_TTL) {
                return cached.data;
            }
        }

        try {
            const res = await http.get(`news/${id}`, {
                params: targetLang ? { lang: targetLang } : undefined,
                headers: targetLang ? { 'x-lang': targetLang } : undefined,
            });
            const data = handleResponse(res);
            newsItemCache.set(cacheKey, { data, ts: Date.now() });
            return data;
        } catch (error) {
            return handleError(error);
        }
    };

    return {
        getNews,
        getNewsItem,
    };
}

