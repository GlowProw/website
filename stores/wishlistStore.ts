/**
 * 愿望清单 Pinia Store
 */
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type {
    WishlistFile,
    WishlistMatch,
    WishlistMeta,
} from '@/assets/types/Wishlist';
import {
    parseWishlistText,
    buildWishlistLookup,
    buildWishlistModLookup,
    exportWishlistToText,
    checkItemInWishlist,
    checkModInWishlist,
    validateWishlist,
    toWishlistMeta,
} from '@/assets/sripts/wishlist_data_processing';
import Storage from '@/assets/sripts/storage';
import { PRESET_WISHLISTS, type PresetWishlistConfig } from '@/config/presetWishlists';

const storage = new Storage();
const INDEX_KEY = 'wishlist.index';
const DATA_KEY_PREFIX = 'wishlist.data.';
const PRESET_SYNC_STATE_KEY = 'wishlist.presetSyncState';
// 预设愿望清单同步缓存有效期：6 小时内直接复用本地数据，不再触发远程检查
const PRESET_SYNC_TTL_MS = 6 * 60 * 60 * 1000;
// 预设愿望清单同步默认总超时：8 秒，超时直接跳过
const PRESET_SYNC_TIMEOUT_MS = 8000;

interface PresetSyncState {
    syncedAt: number;
    lang: string;
}

function loadPresetSyncState(): PresetSyncState | null {
    const d = storage.local.get(PRESET_SYNC_STATE_KEY);
    if (d.code < 0 || !d.data?.value || typeof d.data.value !== 'object') return null;
    const val = d.data.value as Partial<PresetSyncState>;
    if (typeof val.syncedAt !== 'number' || typeof val.lang !== 'string') return null;
    return { syncedAt: val.syncedAt, lang: val.lang };
}

function savePresetSyncState(state: PresetSyncState) {
    storage.local.set(PRESET_SYNC_STATE_KEY, state);
}

function resolveLangKey(currentLang?: string): 'zh_CN' | 'en_US' | 'zh_TW' {
    const lang = (currentLang || 'zh_CN').replace('-', '_');
    return lang === 'zh_TW' ? 'zh_TW' : (lang.startsWith('zh') ? 'zh_CN' : 'en_US');
}

/**
 * 带超时中止的文本拉取，防止单个慢源无限阻塞启动预加载
 */
async function fetchTextWithTimeout(url: string, timeoutMs: number): Promise<string | null> {
    if (timeoutMs <= 0) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) return null;
        return await response.text();
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

function loadIndex(): WishlistMeta[] {
    const d = storage.local.get(INDEX_KEY);
    if (d.code < 0 || !d.data?.value) return [];
    return Array.isArray(d.data.value) ? d.data.value : [];
}

function saveIndex(metas: WishlistMeta[]) {
    storage.local.set(INDEX_KEY, metas);
}

function loadWishlistData(id: string): WishlistFile | null {
    const d = storage.local.get(DATA_KEY_PREFIX + id);
    if (d.code < 0 || !d.data?.value) return null;
    return d.data.value as WishlistFile;
}

function saveWishlistData(wl: WishlistFile) {
    storage.local.set(DATA_KEY_PREFIX + wl.id, wl);
}

function removeWishlistData(id: string) {
    storage.local.rem(DATA_KEY_PREFIX + id);
}

export const useWishlistStore = defineStore('wishlist', () => {
    // 状态 (State)
    /**
     * 索引列表（不含 rules 数据）
     */
    const metaList = ref<WishlistMeta[]>([]);
    /**
     * 已加载的完整清单缓存
     */
    const loadedWishlists = ref<Map<string, WishlistFile>>(new Map());
    /**
     * 更新中的清单 ID 集合
     */
    const updatingIds = ref<Set<string>>(new Set());

    // 初始化
    function init() {
        metaList.value = loadIndex();
        // 预加载所有清单数据到缓存
        for (const meta of metaList.value) {
            const data = loadWishlistData(meta.id);
            if (data) {
                loadedWishlists.value.set(meta.id, data);
            }
        }
    }

    // 立即初始化
    init();

    const wishlists = computed<WishlistFile[]>(() => {
        return metaList.value
            .map(m => loadedWishlists.value.get(m.id))
            .filter((w): w is WishlistFile => !!w);
    });

    const enabledWishlists = computed(() =>
        wishlists.value.filter(w => w.enabled)
    );

    const totalRules = computed(() =>
        metaList.value.reduce((sum, m) => sum + m.rulesCount, 0)
    );

    const enabledRules = computed(() =>
        wishlists.value
            .filter(w => w.enabled)
            .reduce((sum, w) => sum + w.rules.length, 0)
    );

    const presetMetas = computed(() =>
        metaList.value.filter(m => m.isPreset)
    );

    const userMetas = computed(() =>
        metaList.value.filter(m => !m.isPreset)
    );

    /**
     * 合并所有启用清单的 lookup Map
     */
    const lookupMap = computed(() =>
        buildWishlistLookup(enabledWishlists.value)
    );

    /**
     * 合并所有启用清单的模组 lookup Map
     */
    const modLookupMap = computed(() =>
        buildWishlistModLookup(enabledWishlists.value)
    );

    // 持久化辅助

    function persistWishlist(wl: WishlistFile) {
        saveWishlistData(wl);
        loadedWishlists.value.set(wl.id, wl);
        // 更新索引
        const meta = toWishlistMeta(wl);
        const idx = metaList.value.findIndex(m => m.id === wl.id);
        if (idx >= 0) {
            metaList.value[idx] = meta;
        } else {
            metaList.value.push(meta);
        }
        saveIndex(metaList.value);
    }

    function unpersistWishlist(id: string) {
        removeWishlistData(id);
        loadedWishlists.value.delete(id);
        metaList.value = metaList.value.filter(m => m.id !== id);
        saveIndex(metaList.value);
    }

    /**
     * 根据物品 ID 检查是否在愿望清单中（含来源信息）
     */
    function getMatchForItem(itemId: string): WishlistMatch | null {
        return checkItemInWishlist(itemId, lookupMap.value);
    }

    /**
     * 根据模组 ID 检查是否在愿望清单中（含来源信息）
     */
    function getMatchForMod(modId: string): WishlistMatch | null {
        return checkModInWishlist(modId, modLookupMap.value);
    }

    /**
     * 简单布尔判断
     */
    function isItemWishlisted(itemId: string): boolean {
        if (!itemId) return false;
        return lookupMap.value.has(itemId);
    }

    /**
     * 添加愿望清单（需先通过验证）
     */
    function addWishlist(wl: WishlistFile): { success: boolean; errors?: string[] } {
        const userCustomCount = metaList.value.filter(m => !m.isPreset).length;
        if (!wl.isPreset && !loadedWishlists.value.has(wl.id) && userCustomCount >= 10) {
            return { success: false, errors: ['max_limit'] };
        }
        const validation = validateWishlist(wl);
        if (!validation.valid) {
            return { success: false, errors: validation.errors };
        }
        persistWishlist(wl);
        return { success: true };
    }

    /**
     * 从文本导入
     */
    function importFromText(
        text: string,
        source: string = 'paste'
    ): { success: boolean; wishlist?: WishlistFile; errors?: string[] } {
        const wl = parseWishlistText(text, source);
        const result = addWishlist(wl);
        return result.success
            ? { success: true, wishlist: wl }
            : { success: false, errors: result.errors };
    }

    /**
     * 从 URL 导入
     */
    async function importFromUrl(
        url: string
    ): Promise<{ success: boolean; wishlist?: WishlistFile; errors?: string[] }> {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to fetch: ${response.status} ${response.statusText}`);
        }
        const text = await response.text();
        const wl = parseWishlistText(text, url);
        // 如果没有 updateUrls，将导入 URL 作为默认更新源
        if (!wl.updateUrls || wl.updateUrls.length === 0) {
            wl.updateUrls = [url];
        }
        const result = addWishlist(wl);
        return result.success
            ? { success: true, wishlist: wl }
            : { success: false, errors: result.errors };
    }

    /**
     * 从 updateUrls 更新清单内容
     */
    async function updateFromUrls(id: string): Promise<{ success: boolean; error?: string }> {
        const existing = loadedWishlists.value.get(id);
        if (!existing) return { success: false, error: 'not_found' };
        if (!existing.updateUrls || existing.updateUrls.length === 0) {
            return { success: false, error: 'no_update_urls' };
        }

        updatingIds.value.add(id);
        try {
            let lastError = '';
            for (const url of existing.updateUrls) {
                try {
                    const response = await fetch(url);
                    if (!response.ok) {
                        lastError = `${response.status} ${response.statusText}`;
                        continue;
                    }
                    const text = await response.text();
                    const parsed = parseWishlistText(text, url);

                    // 验证
                    const validation = validateWishlist(parsed);
                    if (!validation.valid) {
                        lastError = 'validation_failed';
                        continue;
                    }

                    // 保留原有 ID、启用状态
                    parsed.id = existing.id;
                    parsed.enabled = existing.enabled;
                    parsed.importedAt = existing.importedAt;
                    parsed.lastUpdatedAt = Date.now();
                    // 保留原有 updateUrls 如果新版中没有
                    if (!parsed.updateUrls || parsed.updateUrls.length === 0) {
                        parsed.updateUrls = existing.updateUrls;
                    }

                    persistWishlist(parsed);
                    return { success: true };
                } catch (e: any) {
                    lastError = e.message || 'fetch_error';
                    continue;
                }
            }
            return { success: false, error: lastError };
        } finally {
            updatingIds.value.delete(id);
        }
    }

    /**
     * 删除愿望清单
     */
    function removeWishlist(id: string) {
        unpersistWishlist(id);
    }

    /**
     * 切换启用/禁用
     */
    function toggleWishlist(id: string) {
        const wl = loadedWishlists.value.get(id);
        if (wl) {
            wl.enabled = !wl.enabled;
            persistWishlist(wl);
        }
    }

    /**
     * 全部启用
     */
    function enableAll() {
        for (const wl of loadedWishlists.value.values()) {
            wl.enabled = true;
            saveWishlistData(wl);
        }
        metaList.value.forEach(m => m.enabled = true);
        saveIndex(metaList.value);
    }

    /**
     * 全部禁用
     */
    function disableAll() {
        for (const wl of loadedWishlists.value.values()) {
            wl.enabled = false;
            saveWishlistData(wl);
        }
        metaList.value.forEach(m => m.enabled = false);
        saveIndex(metaList.value);
    }

    /**
     * 清空所有自定义愿望清单（保留预设订阅）
     */
    function removeAll() {
        for (const meta of metaList.value) {
            if (!meta.isPreset) {
                removeWishlistData(meta.id);
                loadedWishlists.value.delete(meta.id);
            }
        }
        const preserved = metaList.value.filter(m => m.isPreset);
        metaList.value = preserved;
        saveIndex(preserved);
    }

    /**
     * 判断当前是否需要执行预设愿望清单远程同步
     * 若之前已成功同步、本地数据完整、语言未变更且未超过缓存有效期，则直接跳过使用本地缓存
     */
    function shouldSyncPresetWishlists(currentLang?: string): boolean {
        const langKey = resolveLangKey(currentLang);
        const syncState = loadPresetSyncState();
        if (!syncState || syncState.lang !== langKey) return true;

        // 超过缓存有效期需要重新检查同步
        if (Date.now() - syncState.syncedAt >= PRESET_SYNC_TTL_MS) return true;

        // 校验所有预设清单在本地均已缓存完整
        for (const preset of PRESET_WISHLISTS) {
            const presetId = 'preset_' + preset.id;
            const existing = loadedWishlists.value.get(presetId) ||
                wishlists.value.find(w => w.presetId === preset.id || w.id === presetId);
            if (!existing) return true;
        }
        return false;
    }

    /**
     * 同步所有预设愿望清单
     * - 缓存期内且之前已同步成功时直接跳过，复用本地数据
     * - 需要远程检查时并发拉取，受 8 秒总超时约束，超时自动跳过不阻塞启动
     */
    async function syncPresetWishlists(
        currentLang?: string,
        options: { force?: boolean; timeoutMs?: number } = {}
    ): Promise<void> {
        const { force = false, timeoutMs = PRESET_SYNC_TIMEOUT_MS } = options;
        const langKey = resolveLangKey(currentLang);

        if (!force && !shouldSyncPresetWishlists(langKey)) {
            return;
        }

        const deadline = Date.now() + timeoutMs;

        const syncSinglePreset = async (preset: PresetWishlistConfig): Promise<boolean> => {
            const presetId = 'preset_' + preset.id;
            updatingIds.value.add(presetId);
            try {
                const candidateUrls = [
                    preset.urls[langKey],
                    ...(preset.fallbackUrls[langKey] || []),
                ];

                let fetchedText = '';
                let successfulUrl = '';

                for (let idx = 0; idx < candidateUrls.length; idx++) {
                    const remaining = deadline - Date.now();
                    if (remaining <= 0) break;

                    // 有备用镜像源时，给每个候选源均分剩余时间（至少保留尝试备用源的窗口）
                    const leftSources = candidateUrls.length - idx;
                    const perAttemptTimeout = leftSources > 1
                        ? Math.max(1500, Math.floor(remaining / leftSources))
                        : remaining;

                    const text = await fetchTextWithTimeout(candidateUrls[idx], Math.min(remaining, perAttemptTimeout));
                    if (text) {
                        fetchedText = text;
                        successfulUrl = candidateUrls[idx];
                        break;
                    }
                }

                if (!fetchedText) return false;

                const parsed = parseWishlistText(fetchedText, successfulUrl);
                const validation = validateWishlist(parsed);
                if (!validation.valid) return false;

                const existing = loadedWishlists.value.get(presetId) ||
                    wishlists.value.find(w => w.presetId === preset.id || w.id === presetId);

                if (!existing) {
                    parsed.id = presetId;
                    parsed.isPreset = true;
                    parsed.presetId = preset.id;
                    parsed.enabled = preset.defaultEnabled;
                    parsed.importedAt = Date.now();
                    parsed.lastUpdatedAt = Date.now();
                    parsed.updateUrls = candidateUrls;
                    persistWishlist(parsed);
                } else {
                    const isNewVersion = parsed.version !== existing.version;
                    const isLangChanged = existing.title !== parsed.title && Boolean(parsed.title);

                    if (isNewVersion || isLangChanged) {
                        parsed.id = existing.id;
                        parsed.isPreset = true;
                        parsed.presetId = preset.id;
                        parsed.enabled = existing.enabled;
                        parsed.importedAt = existing.importedAt;
                        parsed.lastUpdatedAt = Date.now();
                        parsed.updateUrls = candidateUrls;
                        persistWishlist(parsed);
                    }
                }
                return true;
            } catch (err) {
                console.warn(`[wishlistStore] 预设愿望清单 ${preset.id} 同步失败:`, err);
                return false;
            } finally {
                updatingIds.value.delete(presetId);
            }
        };

        let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
        const timeoutPromise = new Promise<'timeout'>(resolve => {
            timeoutHandle = setTimeout(() => resolve('timeout'), timeoutMs);
        });

        try {
            const raceResult = await Promise.race([
                Promise.all(PRESET_WISHLISTS.map(syncSinglePreset)),
                timeoutPromise,
            ]);

            if (raceResult === 'timeout') {
                console.warn(`[wishlistStore] 预设愿望清单同步超过 ${timeoutMs}ms，已跳过`);
                return;
            }

            // 全部预设同步成功时记录成功时间与语言，后续缓存期内直接跳过
            if (Array.isArray(raceResult) && raceResult.length > 0 && raceResult.every(Boolean)) {
                savePresetSyncState({ syncedAt: Date.now(), lang: langKey });
            }
        } finally {
            if (timeoutHandle) {
                clearTimeout(timeoutHandle);
            }
        }
    }

    /**
     * 检查单个预设清单的远程更新状态
     */
    async function checkPresetUpdate(presetId: string, currentLang?: string): Promise<{
        hasUpdate: boolean;
        localVersion?: string;
        remoteVersion?: string;
        error?: string;
    }> {
        const preset = PRESET_WISHLISTS.find(p => p.id === presetId);
        if (!preset) return { hasUpdate: false, error: 'preset_not_found' };

        const fullId = 'preset_' + preset.id;
        const existing = loadedWishlists.value.get(fullId) ||
            wishlists.value.find(w => w.presetId === preset.id || w.id === fullId);

        const lang = (currentLang || 'zh_CN').replace('-', '_');
        const langKey: 'zh_CN' | 'en_US' | 'zh_TW' = lang === 'zh_TW' ? 'zh_TW' : (lang.startsWith('zh') ? 'zh_CN' : 'en_US');
        const candidateUrls = [preset.urls[langKey], ...(preset.fallbackUrls[langKey] || [])];

        for (const url of candidateUrls) {
            try {
                const text = await fetchTextWithTimeout(url, PRESET_SYNC_TIMEOUT_MS);
                if (!text) continue;
                const parsed = parseWishlistText(text, url);
                const localVer = existing?.version || '';
                const remoteVer = parsed.version || '';
                const hasUpdate = Boolean(remoteVer && remoteVer !== localVer);
                return {
                    hasUpdate,
                    localVersion: localVer,
                    remoteVersion: remoteVer,
                };
            } catch {
                continue;
            }
        }
        return { hasUpdate: false, error: 'fetch_failed' };
    }

    /**
     * 立即拉取并更新指定预设愿望清单
     */
    async function updatePreset(presetId: string, currentLang?: string): Promise<{ success: boolean; error?: string }> {
        const preset = PRESET_WISHLISTS.find(p => p.id === presetId);
        if (!preset) return { success: false, error: 'preset_not_found' };

        const fullId = 'preset_' + preset.id;
        updatingIds.value.add(fullId);
        try {
            const lang = (currentLang || 'zh_CN').replace('-', '_');
            const langKey: 'zh_CN' | 'en_US' | 'zh_TW' = lang === 'zh_TW' ? 'zh_TW' : (lang.startsWith('zh') ? 'zh_CN' : 'en_US');
            const candidateUrls = [preset.urls[langKey], ...(preset.fallbackUrls[langKey] || [])];

            let fetchedText = '';
            let successfulUrl = '';

            for (const url of candidateUrls) {
                const text = await fetchTextWithTimeout(url, PRESET_SYNC_TIMEOUT_MS);
                if (text) {
                    fetchedText = text;
                    successfulUrl = url;
                    break;
                }
            }

            if (!fetchedText) return { success: false, error: 'network_failed' };

            const parsed = parseWishlistText(fetchedText, successfulUrl);
            const validation = validateWishlist(parsed);
            if (!validation.valid) return { success: false, error: 'invalid_data' };

            const existing = loadedWishlists.value.get(fullId) ||
                wishlists.value.find(w => w.presetId === preset.id || w.id === fullId);

            parsed.id = fullId;
            parsed.isPreset = true;
            parsed.presetId = preset.id;
            parsed.enabled = existing ? existing.enabled : preset.defaultEnabled;
            parsed.importedAt = existing ? existing.importedAt : Date.now();
            parsed.lastUpdatedAt = Date.now();
            parsed.updateUrls = candidateUrls;
            persistWishlist(parsed);
            return { success: true };
        } finally {
            updatingIds.value.delete(fullId);
        }
    }

    /**
     * 导出指定愿望清单为文本
     */
    function exportAsText(id: string): string {
        const wl = loadedWishlists.value.get(id);
        if (!wl) return '';
        return exportWishlistToText(wl);
    }

    /**
     * 检查清单是否正在更新
     */
    function isUpdating(id: string): boolean {
        return updatingIds.value.has(id);
    }

    return {
        // 状态 (State)
        metaList,
        wishlists,
        updatingIds,

        // 计算属性 (Getters)
        enabledWishlists,
        totalRules,
        enabledRules,
        presetMetas,
        userMetas,
        lookupMap,
        modLookupMap,

        // 操作方法 (Actions)
        init,
        getMatchForItem,
        getMatchForMod,
        isItemWishlisted,
        addWishlist,
        importFromText,
        importFromUrl,
        updateFromUrls,
        syncPresetWishlists,
        shouldSyncPresetWishlists,
        checkPresetUpdate,
        updatePreset,
        removeWishlist,
        toggleWishlist,
        enableAll,
        disableAll,
        removeAll,
        exportAsText,
        isUpdating,
    };
});
