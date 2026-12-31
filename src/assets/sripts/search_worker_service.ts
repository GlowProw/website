import { shallowRef, ref } from 'vue';
import SearchWorker from "@/workers/search.worker.ts?worker";

// 单例状态（Worker 实例与结果集只做整体替换，不做深层响应式代理）
const searchWorker = shallowRef<Worker | null>(null);
const isLoading = ref(true);
const progress = ref(0);
const searchResult = shallowRef<any>({});
let initializationPromise: Promise<void> | null = null;
let initializedLocale: string | null = null;
let initSeq = 0;
let latestInitId = 0;
let pendingResolve: (() => void) | null = null;
let pendingReject: ((reason: any) => void) | null = null;

/**
 * 绑定 Worker 全局唯一消息处理器（避免重复 init 时覆盖 onmessage 导致结果丢失或 Promise 提前完成）
 * @param worker Worker 实例
 */
const bindWorkerMessage = (worker: Worker) => {
    worker.onmessage = (e) => {
        const { type, payload } = e.data;
        if (type === 'progress') {
            if (payload?.initId === undefined || payload.initId === latestInitId) {
                progress.value = typeof payload === 'number' ? payload : (payload?.value ?? 0);
            }
        } else if (type === 'ready') {
            // 过期 init 的完成通知直接忽略，以最新一次 init 为准
            if (payload?.initId !== latestInitId) return;
            isLoading.value = false;
            progress.value = 1;
            const resolve = pendingResolve;
            pendingResolve = null;
            pendingReject = null;
            resolve?.();
        } else if (type === 'results') {
            searchResult.value = payload || {};
        } else if (type === 'error') {
            console.error('Search worker error:', payload);
            isLoading.value = false;
            const reject = pendingReject;
            pendingResolve = null;
            pendingReject = null;
            reject?.(payload);
        }
    };
};

/**
 * 向 Worker 发送初始化消息并等待索引建立完成
 * @param worker Worker 实例
 * @param messages 当前语言的完整多语言消息
 * @param locale 当前语言标识
 */
const runInit = (worker: Worker, messages: any, locale: string, routes: any[] = []) => {
    const currentInitId = ++initSeq;
    latestInitId = currentInitId;
    isLoading.value = true;
    progress.value = 0;

    const promise = new Promise<void>((resolve, reject) => {
        pendingResolve = resolve;
        pendingReject = reject;
    });
    initializationPromise = promise;

    worker.postMessage({
        type: 'init',
        payload: {
            messages: JSON.parse(JSON.stringify(messages)),
            locale: locale,
            routes: routes || [],
            initId: currentInitId
        }
    });

    return promise.then(() => {
        initializedLocale = locale;
    });
};

/**
 * 搜索 Worker 服务 Hook（单例模式）
 */
export const useSearchWorkerService = () => {

    /**
     * 初始化搜索 Worker（语言变化时复用现有 Worker 重新建立当前语言索引）
     */
    const initWorker = (messages: any, locale: string, force = false, routes: any[] = []) => {
        if (searchWorker.value) {
            if (force) {
                return runInit(searchWorker.value, messages, locale, routes);
            }
            // 语言未变化且已有初始化流程时直接复用
            if (initializedLocale === locale || initializationPromise) {
                return initializationPromise || Promise.resolve();
            }
            return runInit(searchWorker.value, messages, locale, routes);
        }

        // 避免重复初始化的竞态条件
        if (initializationPromise) return initializationPromise;

        const worker = new SearchWorker();
        bindWorkerMessage(worker);
        searchWorker.value = worker;
        return runInit(worker, messages, locale, routes);
    };

    /**
     * 执行搜索请求（Worker 内部按消息顺序同步执行，最新请求的结果最后返回）
     */
    const performSearch = (query: string, parsedQuery: any) => {
        if (!searchWorker.value) return;

        const isAdvanced = parsedQuery && parsedQuery.conditions.length > 0;

        // types 可能来自响应式 ref，先转成原生数组再交给 structuredClone，避免 DataCloneError 被上游静默吞掉
        const plainTypes = Array.isArray(parsedQuery.types) ? Array.from(parsedQuery.types) : parsedQuery.types;
        const payload = {
            query,
            isAdvanced,
            parsedQuery: {
                keywords: Array.isArray(parsedQuery.keywords) ? Array.from(parsedQuery.keywords) : [],
                conditions: Array.isArray(parsedQuery.conditions) ? Array.from(parsedQuery.conditions) : [],
                rawQuery: parsedQuery.rawQuery,
            },
            limit: parsedQuery.limit,
            types: plainTypes
        };

        try {
            searchWorker.value.postMessage({
                type: 'search',
                payload
            });
        } catch (err) {
            console.error('Search worker postMessage failed:', err);
        }
    };

    /**
     * 终止 Worker 线程
     */
    const terminateWorker = () => {
        if (searchWorker.value) {
            searchWorker.value.terminate();
            searchWorker.value = null;
            isLoading.value = true;
            progress.value = 0;
            initializationPromise = null;
            initializedLocale = null;
            pendingResolve = null;
            pendingReject = null;
            searchResult.value = {};
        }
    }

    return {
        searchWorker,
        isLoading,
        progress,
        searchResult,
        initWorker,
        performSearch,
        terminateWorker
    };
};
