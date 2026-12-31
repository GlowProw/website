/**
 * 统一存储封装
 * 客户端默认使用浏览器 IndexedDB 持久化（local / session 分仓库存储）
 * IndexedDB 不可用或初始化失败时自动回退到 localStorage / sessionStorage
 */

/**
 * 获取本地存储环境前缀
 */
const getStorageEnv = (): string => {
    try {
        if (typeof import.meta !== 'undefined' && import.meta.env) {
            return import.meta.env.MODE || (import.meta.env.PROD ? 'production' : 'development');
        }
    } catch {}
    if (typeof process !== 'undefined' && process.env?.NODE_ENV) {
        return process.env.NODE_ENV;
    }
    return 'production';
};

type StorageScope = 'local' | 'session';
type StorageBackend = 'indexedDB' | 'legacy';

interface StoredEntry {
    value: any;
    time: number;
}

interface StorageResult {
    code: number;
    data?: any;
}

interface PendingOperation {
    scope: StorageScope;
    fullKey: string;
    entry: StoredEntry | null;
}

const STORAGE_PREFIX = `snb.${getStorageEnv()}:`;
const DB_NAME = `snb-storage-${getStorageEnv()}`;
const DB_VERSION = 1;
const STORE_NAMES: Record<StorageScope, string> = {
    local: 'local',
    session: 'session',
};
const SESSION_ID_KEY = '__snb_storage_session_id__';

const isClient = typeof window !== 'undefined';
const localCache = new Map<string, StoredEntry>();
const sessionCache = new Map<string, StoredEntry>();
const pendingOperations: PendingOperation[] = [];

let database: IDBDatabase | null = null;
let backend: StorageBackend = 'legacy';
let hydrated = false;
let readyPromise: Promise<void> | null = null;
let tabSessionId = '';
let broadcastChannel: BroadcastChannel | null = null;

/**
 * 获取或创建当前标签页的会话标识（用于 IndexedDB session 仓库按标签页隔离）
 */
const getOrCreateTabSessionId = (): string => {
    if (tabSessionId) return tabSessionId;
    try {
        if (typeof sessionStorage !== 'undefined') {
            const existing = sessionStorage.getItem(SESSION_ID_KEY);
            if (existing) {
                tabSessionId = existing;
                return tabSessionId;
            }
            const generated = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
            sessionStorage.setItem(SESSION_ID_KEY, generated);
            tabSessionId = generated;
            return tabSessionId;
        }
    } catch {
        // 忽略 sessionStorage 不可用异常
    }
    tabSessionId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    return tabSessionId;
};

/**
 * 拼接带环境前缀的完整键名
 */
const fullName = (name: string): string => {
    return name.startsWith(STORAGE_PREFIX) ? name : `${STORAGE_PREFIX}${name}`;
};

/**
 * 获取当前作用域缓存
 */
const getScopeCache = (scope: StorageScope): Map<string, StoredEntry> => {
    return scope === 'local' ? localCache : sessionCache;
};

/**
 * 计算 IndexedDB 中实际存储键名
 */
const getIndexedDBKey = (scope: StorageScope, fullKey: string): string => {
    if (scope === 'session') {
        return `${getOrCreateTabSessionId()}|${fullKey}`;
    }
    return fullKey;
};

/**
 * 获取原生 Storage 对象（localStorage / sessionStorage）
 */
const getLegacyStorage = (scope: StorageScope): globalThis.Storage | null => {
    if (!isClient) return null;
    try {
        return scope === 'local' ? window.localStorage : window.sessionStorage;
    } catch {
        return null;
    }
};

/**
 * 兼容读取旧版 localStorage / sessionStorage 数据
 */
const legacyGet = (scope: StorageScope, fullKey: string): StorageResult => {
    const storage = getLegacyStorage(scope);
    if (!storage) return {code: -1};
    try {
        const raw = storage.getItem(fullKey);
        if (raw === null || raw === '') return {code: -1};
        const data = JSON.parse(raw);
        if (data === null || data === undefined || data === '') return {code: -1};
        return {code: 0, data};
    } catch {
        return {code: -1};
    }
};

/**
 * 写入旧版 localStorage / sessionStorage 数据
 */
const legacySet = (scope: StorageScope, fullKey: string, entry: StoredEntry): void => {
    const storage = getLegacyStorage(scope);
    if (!storage) return;
    storage.setItem(fullKey, JSON.stringify(entry));
};

/**
 * 删除旧版 localStorage / sessionStorage 数据
 */
const legacyRemove = (scope: StorageScope, fullKey: string): void => {
    const storage = getLegacyStorage(scope);
    if (!storage) return;
    storage.removeItem(fullKey);
};

/**
 * 读取旧版存储的全部键名
 */
const legacyKeys = (scope: StorageScope): string[] => {
    const storage = getLegacyStorage(scope);
    if (!storage) return [];
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key !== SESSION_ID_KEY) keys.push(key);
    }
    return keys;
};

/**
 * 打开 IndexedDB 数据库，超时或失败时抛出异常以触发回退
 */
const openDatabase = (): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        let settled = false;
        const finish = (callback: () => void) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            callback();
        };
        const timer = window.setTimeout(() => {
            finish(() => reject(new Error('IndexedDB open timeout')));
        }, 3000);

        let request: IDBOpenDBRequest;
        try {
            request = indexedDB.open(DB_NAME, DB_VERSION);
        } catch (error) {
            finish(() => reject(error));
            return;
        }

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAMES.local)) {
                db.createObjectStore(STORE_NAMES.local);
            }
            if (!db.objectStoreNames.contains(STORE_NAMES.session)) {
                db.createObjectStore(STORE_NAMES.session);
            }
        };
        request.onsuccess = () => {
            finish(() => resolve(request.result));
        };
        request.onerror = () => {
            finish(() => reject(request.error || new Error('IndexedDB open failed')));
        };
        request.onblocked = () => {
            finish(() => reject(new Error('IndexedDB open blocked')));
        };
    });
};

/**
 * 读取指定对象仓库的全部键值对
 */
const idbGetAll = (scope: StorageScope): Promise<Array<[string, StoredEntry]>> => {
    return new Promise((resolve, reject) => {
        if (!database) {
            resolve([]);
            return;
        }
        try {
            const store = database.transaction(STORE_NAMES[scope], 'readonly').objectStore(STORE_NAMES[scope]);
            const keysRequest = store.getAllKeys();
            const valuesRequest = store.getAll();
            let keys: IDBValidKey[] = [];
            let values: StoredEntry[] = [];
            let done = 0;
            const checkDone = () => {
                done++;
                if (done < 2) return;
                const result: Array<[string, StoredEntry]> = [];
                keys.forEach((key, index) => {
                    const entry = values[index];
                    if (entry && typeof entry === 'object' && 'value' in entry) {
                        result.push([String(key), entry]);
                    }
                });
                resolve(result);
            };
            keysRequest.onsuccess = () => {
                keys = keysRequest.result || [];
                checkDone();
            };
            valuesRequest.onsuccess = () => {
                values = valuesRequest.result || [];
                checkDone();
            };
            keysRequest.onerror = () => reject(keysRequest.error);
            valuesRequest.onerror = () => reject(valuesRequest.error);
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 向 IndexedDB 写入一条记录
 */
const idbSet = (scope: StorageScope, fullKey: string, entry: StoredEntry): Promise<void> => {
    return new Promise((resolve, reject) => {
        if (!database) {
            resolve();
            return;
        }
        try {
            const store = database.transaction(STORE_NAMES[scope], 'readwrite').objectStore(STORE_NAMES[scope]);
            const request = store.put(entry, getIndexedDBKey(scope, fullKey));
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 从 IndexedDB 删除一条记录
 */
const idbDelete = (scope: StorageScope, fullKey: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        if (!database) {
            resolve();
            return;
        }
        try {
            const store = database.transaction(STORE_NAMES[scope], 'readwrite').objectStore(STORE_NAMES[scope]);
            const request = store.delete(getIndexedDBKey(scope, fullKey));
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 初始化跨标签页本地存储同步通道
 */
const setupBroadcastChannel = (): void => {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
        broadcastChannel = new BroadcastChannel(`snb-storage-${getStorageEnv()}`);
        broadcastChannel.onmessage = (event: MessageEvent) => {
            const message = event.data;
            if (!message || message.scope !== 'local' || !message.fullKey) return;
            if (message.type === 'set' && message.entry) {
                localCache.set(message.fullKey, message.entry);
                if (typeof window !== 'undefined' && typeof StorageEvent !== 'undefined') {
                    window.dispatchEvent(new StorageEvent('storage', {
                        key: message.fullKey,
                        newValue: JSON.stringify(message.entry),
                    }));
                }
            } else if (message.type === 'remove') {
                localCache.delete(message.fullKey);
                if (typeof window !== 'undefined' && typeof StorageEvent !== 'undefined') {
                    window.dispatchEvent(new StorageEvent('storage', {
                        key: message.fullKey,
                        newValue: null,
                    }));
                }
            }
        };
    } catch {
        broadcastChannel = null;
    }
};

/**
 * 将旧版 localStorage / sessionStorage 中带前缀的数据迁移到 IndexedDB
 */
const migrateLegacyStorage = async (scope: StorageScope): Promise<void> => {
    const storage = getLegacyStorage(scope);
    if (!storage) return;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    const cache = getScopeCache(scope);
    for (const key of keys) {
        const raw = storage.getItem(key);
        if (raw === null || raw === '') {
            storage.removeItem(key);
            continue;
        }
        let entry: StoredEntry;
        try {
            const parsed = JSON.parse(raw);
            entry = parsed && typeof parsed === 'object' && 'value' in parsed
                ? {value: parsed.value, time: typeof parsed.time === 'number' ? parsed.time : Date.now()}
                : {value: parsed, time: Date.now()};
        } catch {
            storage.removeItem(key);
            continue;
        }
        if (!cache.has(key)) {
            cache.set(key, entry);
            try {
                await idbSet(scope, key, entry);
            } catch (error) {
                console.warn(`[storage] 迁移旧数据到 IndexedDB 失败 (${scope}:${key}):`, error);
                continue;
            }
        }
        storage.removeItem(key);
    }
};

/**
 * 将初始化完成前暂存的操作写入当前后端
 */
const flushPendingOperations = async (): Promise<void> => {
    const operations = pendingOperations.splice(0);
    for (const operation of operations) {
        const cache = getScopeCache(operation.scope);
        if (operation.entry) {
            cache.set(operation.fullKey, operation.entry);
            if (backend === 'indexedDB') {
                try {
                    await idbSet(operation.scope, operation.fullKey, operation.entry);
                } catch (error) {
                    console.warn(`[storage] 写入 IndexedDB 失败 (${operation.scope}:${operation.fullKey}):`, error);
                }
            } else {
                try {
                    legacySet(operation.scope, operation.fullKey, operation.entry);
                } catch (error) {
                    console.warn(`[storage] 写入本地存储失败 (${operation.scope}:${operation.fullKey}):`, error);
                }
            }
        } else {
            cache.delete(operation.fullKey);
            if (backend === 'indexedDB') {
                try {
                    await idbDelete(operation.scope, operation.fullKey);
                } catch (error) {
                    console.warn(`[storage] 删除 IndexedDB 数据失败 (${operation.scope}:${operation.fullKey}):`, error);
                }
            } else {
                try {
                    legacyRemove(operation.scope, operation.fullKey);
                } catch (error) {
                    console.warn(`[storage] 删除本地存储失败 (${operation.scope}:${operation.fullKey}):`, error);
                }
            }
        }
    }
};

/**
 * 初始化存储后端：优先 IndexedDB，失败时回退 localStorage / sessionStorage
 */
const initStorage = async (): Promise<void> => {
    if (!isClient) {
        backend = 'legacy';
        hydrated = true;
        return;
    }
    try {
        const db = await openDatabase();
        database = db;
        backend = 'indexedDB';

        const [localEntries, sessionEntries] = await Promise.all([
            idbGetAll('local'),
            idbGetAll('session'),
        ]);
        localEntries.forEach(([key, entry]) => {
            localCache.set(key, entry);
        });
        const sessionPrefix = `${getOrCreateTabSessionId()}|`;
        sessionEntries.forEach(([key, entry]) => {
            if (key.startsWith(sessionPrefix)) {
                sessionCache.set(key.slice(sessionPrefix.length), entry);
            }
        });

        await migrateLegacyStorage('local');
        await migrateLegacyStorage('session');
        await flushPendingOperations();
        setupBroadcastChannel();
    } catch (error) {
        console.warn('[storage] IndexedDB 初始化失败，回退到本地存储方式:', error);
        database = null;
        backend = 'legacy';
        await flushPendingOperations();
    } finally {
        hydrated = true;
    }
};

/**
 * 持久化写入 IndexedDB 并广播跨标签页更新
 */
const persistSet = (scope: StorageScope, fullKey: string, entry: StoredEntry): void => {
    idbSet(scope, fullKey, entry).catch((error) => {
        console.warn(`[storage] 写入 IndexedDB 失败 (${scope}:${fullKey}):`, error);
    });
    if (scope === 'local' && broadcastChannel) {
        try {
            broadcastChannel.postMessage({type: 'set', scope, fullKey, entry});
        } catch {
            // 忽略广播异常
        }
    }
};

/**
 * 持久化删除 IndexedDB 并广播跨标签页更新
 */
const persistRemove = (scope: StorageScope, fullKey: string): void => {
    idbDelete(scope, fullKey).catch((error) => {
        console.warn(`[storage] 删除 IndexedDB 数据失败 (${scope}:${fullKey}):`, error);
    });
    if (scope === 'local' && broadcastChannel) {
        try {
            broadcastChannel.postMessage({type: 'remove', scope, fullKey});
        } catch {
            // 忽略广播异常
        }
    }
};

/**
 * 统一创建对外存储作用域方法（local / session 使用同一套接口）
 */
const createScopeApi = (scope: StorageScope) => {
    const cache = getScopeCache(scope);
    return {
        name: (name: string): string => fullName(name),
        set: (name: string, value: any): StorageResult => {
            const data: StoredEntry = {value, time: Date.now()};
            const key = fullName(name);
            if (!isClient) return {code: 0, data};
            if (hydrated) {
                cache.set(key, data);
                if (backend === 'indexedDB') {
                    persistSet(scope, key, data);
                } else {
                    try {
                        legacySet(scope, key, data);
                    } catch (error) {
                        console.warn(`[storage] 写入本地存储失败 (${scope}:${key}):`, error);
                    }
                }
            } else {
                cache.set(key, data);
                pendingOperations.push({scope, fullKey: key, entry: data});
            }
            return {code: 0, data};
        },
        get: (name: string): StorageResult => {
            if (!isClient) return {code: -1};
            const key = fullName(name);
            if (hydrated && backend === 'indexedDB') {
                const entry = cache.get(key);
                return entry ? {code: 0, data: entry} : {code: -1};
            }
            if (hydrated && backend === 'legacy') {
                return legacyGet(scope, key);
            }
            const pendingEntry = cache.get(key);
            if (pendingEntry) return {code: 0, data: pendingEntry};
            return legacyGet(scope, key);
        },
        rem: (name: string): void => {
            if (!isClient) return;
            const key = fullName(name);
            if (hydrated) {
                if (backend === 'indexedDB') {
                    cache.delete(key);
                    persistRemove(scope, key);
                } else {
                    try {
                        legacyRemove(scope, key);
                    } catch (error) {
                        console.warn(`[storage] 删除本地存储失败 (${scope}:${key}):`, error);
                    }
                }
            } else {
                cache.delete(key);
                pendingOperations.push({scope, fullKey: key, entry: null});
            }
        },
        keys: (): string[] => {
            if (!isClient) return [];
            if (hydrated && backend === 'indexedDB') {
                return Array.from(cache.keys());
            }
            if (hydrated && backend === 'legacy') {
                return legacyKeys(scope);
            }
            const keys = new Set<string>(legacyKeys(scope));
            cache.forEach((_, key) => keys.add(key));
            return Array.from(keys);
        },
    };
};

export default class Storage {
    STORAGENAME = STORAGE_PREFIX;

    constructor() {
        return this;
    }

    /**
     * 等待存储后端初始化完成（IndexedDB 数据加载与旧数据迁移）
     */
    ready(): Promise<void> {
        if (!readyPromise) {
            readyPromise = initStorage();
        }
        return readyPromise;
    }

    /**
     * 获取指定作用域的全部存储条目（兼容 IndexedDB 与旧版 localStorage/sessionStorage）
     */
    async getEntries(scope: StorageScope): Promise<Array<{key: string; raw: string; source: 'indexedDB' | 'legacy'}>> {
        await this.ready();
        const result = new Map<string, {key: string; raw: string; source: 'indexedDB' | 'legacy'}>();
        const legacy = getLegacyStorage(scope);
        if (legacy) {
            for (let i = 0; i < legacy.length; i++) {
                const key = legacy.key(i);
                if (!key || key === SESSION_ID_KEY) continue;
                const raw = legacy.getItem(key);
                if (raw !== null) {
                    result.set(key, {key, raw, source: 'legacy'});
                }
            }
        }
        if (backend === 'indexedDB') {
            const cache = getScopeCache(scope);
            cache.forEach((entry, key) => {
                result.set(key, {key, raw: JSON.stringify(entry), source: 'indexedDB'});
            });
        }
        return Array.from(result.values());
    }

    /**
     * 会话存储 (session)
     */
    get session() {
        return createScopeApi('session');
    }

    /**
     * 本地存储 (local)
     */
    get local() {
        return createScopeApi('local');
    }
}
