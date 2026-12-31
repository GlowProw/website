import {
    Commodities,
    Enemies,
    Sets,
    Cosmetics,
    Items,
    MapLocations,
    Materials,
    Modifications,
    Ships,
    Ultimates,
    Masterys,
    Quests,
} from "glow-prow-data";
import NumberUtil from "@/assets/sripts/number";

const numberUtil = new NumberUtil();

let allItems: any[] = [];
let itemMap: Map<string, any> = new Map();
let searchRoutes: any[] = [];
let messages: any = {};
let locale: string = "zh-CN";

/**
 * 字符串清洗辅助方法（剔除数字）
 * @param input
 */
const sanitizeString = (input: string) => {
    try {
        const removedNumbers: string[] = [];
        if (!input) return { original: input, cleaned: input, removedNumbers };

        const cleaned = input.replace(/\d+/g, (match) => {
            removedNumbers.push(match);
            return "";
        });

        return { original: input, cleaned, removedNumbers };
    } catch (e) {
        console.error(e);
        return { original: input, cleaned: input, removedNumbers: [] };
    }
};

/**
 * 从 messages 国际化对象中提取翻译字符串的辅助方法
 * @param key
 */
const getTranslation = (key: string) => {
    if (!messages || !key) return null;

    // 处理类似 "snb.items.1.name" 的嵌套键名
    const keys = key.split(".");
    let current = messages;

    for (const k of keys) {
        if (current && typeof current === "object" && k in current) {
            current = current[k];
        } else {
            return null;
        }
    }

    if (Array.isArray(current)) {
        return current.filter(Boolean).join(" ");
    }

    return typeof current === "string" ? current : null;
};

const asString = (keys: string[]) => {
    let result = "";
    for (const key of keys) {
        const content = getTranslation(key);
        if (content) {
            result = content;
            break;
        }
    }
    return result; // Return empty string if not found, logic in component might handle fallback
};

/**
 * 按点路径读取多语言原始节点（支持字符串、数组以及 {general} / 数字档位对象）
 */
const getTranslationNode = (key: string): any => {
    if (!messages || !key) return null;
    let current: any = messages;
    for (const k of key.split(".")) {
        if (current && typeof current === "object" && k in current) {
            current = current[k];
        } else {
            return null;
        }
    }
    return current;
};

/**
 * 清洗可检索文本：去除 HTML 标签、压缩空白、剔除原始 key
 */
const cleanSearchText = (value: string): string => {
    return String(value || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
};

/**
 * 递归收集多语言节点中的所有字符串（兼容 general、数字档位对象与数组），去重后写入 out
 */
const collectNodeStrings = (node: any, out: Set<string>): void => {
    if (typeof node === "string") {
        const cleaned = cleanSearchText(node);
        if (cleaned && !cleaned.startsWith("snb.")) out.add(cleaned);
        return;
    }
    if (Array.isArray(node)) {
        for (const item of node) collectNodeStrings(item, out);
        return;
    }
    if (node && typeof node === "object") {
        for (const v of Object.values(node)) collectNodeStrings(v, out);
    }
};

/**
 * 汇总一组多语言键对应的所有文本（含未列出的嵌套字段），并按首次出现顺序拼接
 */
const collectKeysText = (keys: string[], out: Set<string>): void => {
    for (const key of keys) {
        collectNodeStrings(getTranslationNode(key), out);
    }
};

/**
 * 构建实体可检索描述：本地化描述 + 原始字符串描述（如有）+ 词条名称与词条描述
 * @param entity 原始数据实体
 * @param descKeys 描述多语言键
 */
const buildDescriptionText = (entity: any, descKeys: string[]): string => {
    const out = new Set<string>();
    collectKeysText(descKeys, out);

    const rawDesc = entity?.description;
    if (typeof rawDesc === "string" && rawDesc.trim() && !rawDesc.startsWith("snb.")) {
        out.add(cleanSearchText(rawDesc));
    }

    // 词条（perks）：同时纳入词条名称与各档位/通用描述
    const perks = Array.isArray(entity?.perks) ? entity.perks : [];
    for (const perkKey of perks) {
        if (!perkKey) continue;
        const perkId = String(perkKey);
        const cleanedId = sanitizeString(perkId).cleaned;
        collectKeysText([
            `snb.perks.${perkId}.name`,
            `snb.perks.${cleanedId}.name`,
        ], out);
        collectKeysText([
            `snb.perks.${perkId}.description`,
            `snb.perks.${cleanedId}.description`,
        ], out);
    }

    return Array.from(out).join(" ");
};

/**
 * 复用 i18n_read_name.ts 中针对 Commodities（商品）的名称解析逻辑
 * @param id
 * @param tier
 */
const getCommodityName = (id: string, tier: number) => {
    const sanitized = sanitizeString(id);
    const keys = [
        `snb.commodities.${id}.name`,
        `snb.commodities.${sanitized.cleaned}.name`,
    ];

    const translatedName = asString(keys);
    const tierRoman = numberUtil.intToRoman(tier) || "";

    // 若存在翻译名称，则追加罗马数字阶级
    if (translatedName) {
        return `${translatedName} ${tierRoman}`.trim();
    }

    return id; // Fallback to ID
};

self.onmessage = async (e: MessageEvent) => {
    const { type, payload } = e.data;

    if (type === "init") {
        try {
            messages = payload.messages;
            locale = payload.locale || "zh-CN";
            searchRoutes = Array.isArray(payload.routes) ? payload.routes : [];

            allItems = [];
            itemMap = new Map();

            // 准备专精技能去重列表
            const masteryMap = new Map();
            Object.values(Masterys).forEach((tree: any) => {
                if (tree && tree.nodes) {
                    Object.values(tree.nodes).forEach((node: any) => {
                        if (!masteryMap.has(node.id)) {
                            masteryMap.set(node.id, {
                                ...node,
                                _typeStringName: 'Mastery',
                                seasons: [node.season],
                            });
                        } else {
                            const existing = masteryMap.get(node.id);
                            if (existing && !existing.seasons.includes(node.season)) {
                                existing.seasons.push(node.season);
                            }
                        }
                    });
                }
            });
            const masteryList = Array.from(masteryMap.values());

            let totalItems =
                Object.keys(Items).length +
                Object.keys(Ships).length +
                Object.keys(Commodities).length +
                Object.keys(Materials).length +
                Object.keys(Modifications).length +
                Object.keys(Cosmetics).length +
                Object.keys(Ultimates).length +
                Object.keys(MapLocations).length +
                Object.keys(Enemies).length +
                Object.keys(Sets).length +
                Object.keys(Quests).length +
                masteryList.length;

            // 处理网页路由 (Routes)
            searchRoutes.forEach((route: any) => {
                const rawTitle = getTranslation(route.titleKey) || "";
                const rawKeywords = getTranslation(route.keywordsKey) || "";
                const rawDescription = getTranslation(route.descriptionKey) || "";
                const path = String(route.path || "");
                const routeName = String(route.name || path);
                const name = rawTitle || path || routeName;
                const metaText = cleanSearchText([
                    rawTitle,
                    rawKeywords,
                    rawDescription,
                    path,
                    routeName,
                    route.titleKey,
                    route.keywordsKey,
                    route.descriptionKey,
                ].filter(Boolean).join(" "));
                const itemData = {
                    id: routeName,
                    name,
                    path,
                    sourceType: "route",
                    searchableFields: {
                        name,
                        id: routeName,
                        path,
                        description: metaText,
                        keywords: rawKeywords,
                        meta: metaText,
                    },
                };
                allItems.push(itemData);
                addToIndex(itemData);
            });

            let processedCount = 0;
            const reportProgress = () => {
                processedCount++;
                if (processedCount % 100 === 0 || processedCount === totalItems) {
                    self.postMessage({ type: "progress", payload: { value: processedCount / totalItems, initId: payload.initId } });
                }
            };

            // 处理物品 (Items)
            Object.values(Items).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const sanitized = sanitizeString(id as string);
                const name = asString([
                    `snb.items.${i.id}.name`,
                    `snb.items.${sanitized.cleaned}.name`,
                ]) || id;

                const fullDescription = buildDescriptionText(i, [
                    `snb.items.${i.id}.description`,
                    `snb.items.${sanitized.cleaned}.description`,
                    `snb.items.${i.id}.description.general`,
                ]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName),
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理舰船 (Ships)
            Object.values(Ships).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const sanitized = sanitizeString(id as string);
                const name = asString([
                    `snb.ships.${i.id}.name`,
                    `snb.ships.${sanitized.cleaned}.name`,
                ]) || id;

                const fullDescription = buildDescriptionText(i, [
                    `snb.ships.${i.id}.description`,
                    `snb.ships.${i.id}.description.general`,
                ]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "ship",
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理商品 (Commodities)
            Object.values(Commodities).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const name = getCommodityName(id, i.tier);

                const fullDescription = buildDescriptionText(i, [
                    `snb.commodities.${i.id}.description`,
                    `snb.commodities.${sanitizeString(i.id).cleaned}.description`,
                    `snb.commodities.${i.id}.description.general`,
                ]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "commoditie",
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理材料 (Materials)
            Object.values(Materials).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const name = asString([`snb.materials.${i.id}.name`]) || id;

                const fullDescription = buildDescriptionText(i, [`snb.materials.${i.id}.description`]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "material",
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理改装件 (Modifications)
            Object.values(Modifications).forEach((i: any) => {
                const { id, type, description = "", category = "", grade = "" } = i;
                const name = asString([`snb.modifications.${i.id}.name`]) || id;

                const fullDescription = buildDescriptionText(i, [
                    `snb.modifications.${i.id}.description`,
                    `snb.modifications.${sanitizeString(i.id).cleaned}.description`,
                ]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "modification",
                    searchableFields: { name, id, description: fullDescription, category, type, grade },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理外观饰品 (Cosmetics)
            Object.values(Cosmetics).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const name = asString([`snb.cosmetics.${i.id}.name`]) || id;

                const fullDescription = buildDescriptionText(i, [
                    `snb.cosmetics.${i.id}.description.general`,
                    `snb.cosmetics.${i.id}.description`,
                ]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "cosmetic",
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理终极技能 (Ultimates)
            Object.values(Ultimates).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const name = asString([`snb.ultimates.${i.id}.name`]) || id;

                const fullDescription = buildDescriptionText(i, [`snb.ultimates.${i.id}.description`]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "ultimate",
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理地图点位 (MapLocations)
            Object.values(MapLocations).forEach((i: any) => {
                const { id, type, description = "", category = "" } = i;
                const name = asString([`snb.mapLocations.${i.id}.name`]) || id;

                const fullDescription = buildDescriptionText(i, [`snb.mapLocations.${i.id}.description`]);

                const itemData = {
                    ...i,
                    name,
                    description: fullDescription,
                    sourceType: toCamelCase(i._typeStringName) || "mapLocation",
                    searchableFields: { name, id, description: fullDescription, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理敌人 (Enemies)
            Object.values(Enemies).forEach((i: any) => {
                const {id, type = "", category = ""} = i;
                const name = asString([
                    `snb.enemies.${id}.name`,
                ]) || id;

                // 主描述 + 各航线状态的描述，便于按状态文案检索
                const routeVariants = (Array.isArray(i.routes) ? i.routes : [])
                    .flatMap((route: any) => Array.isArray(route?.variants) ? route.variants : []);
                const variantDescriptions = routeVariants
                    .map((variant: any) => asString([`snb.enemies.${id}.variants.${variant.id}.description`]))
                    .filter(Boolean);
                const description = [
                    asString([`snb.enemies.${id}.description`]),
                    ...variantDescriptions,
                ].filter(Boolean).join(" ");

                const itemData = {
                    ...i,
                    name,
                    sourceType: toCamelCase(i._typeStringName) || "enemy",
                    searchableFields: {name, id, description, category, type},
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理集合/套装 (Sets)
            Object.values(Sets).forEach((i: any) => {
                const { id, type, description: desc = "", category = "" } = i;
                const name = asString([
                    `snb.sets.${id}`,
                    `snb.sets.${id}.name`,
                ]) || id;
                const description = asString([
                    `snb.sets.${id}.description.general`,
                    `snb.sets.${id}.description`,
                ]) || desc;

                const fullDescription = buildDescriptionText(i, [
                    `snb.sets.${id}.description`,
                    `snb.sets.${id}.description.general`,
                ]);
                const mergedDesc = Array.from(new Set([description, fullDescription].filter(Boolean))).join(" ");

                const itemData = {
                    ...i,
                    name,
                    description: mergedDesc,
                    sourceType: toCamelCase(i._typeStringName) || "set",
                    searchableFields: { name, id, description: mergedDesc, category, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理剧情/任务 (Quests)
            Object.values(Quests).forEach((i: any) => {
                const { id, category = "", introduction = [] } = i;
                const name = asString([
                    `snb.quest.${id}`,
                    `snb.quests.${id}`,
                ]) || id;
                const description = asString([
                    `snb.quest.${id}.description`,
                    `snb.quests.${id}.description`,
                ]) || "";

                const itemData = {
                    ...i,
                    name,
                    description,
                    sourceType: "quest",
                    searchableFields: { name, id, description, category },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            // 处理专精技能 (Masterys)
            masteryList.forEach((i: any) => {
                const { id, key, type = "", category = "", role = "" } = i;
                const name = asString([
                    `snb.masterys.${id}.name`,
                    `snb.masterys.${key}.name`,
                ]) || id;

                let description = asString([
                    `snb.masterys.${id}.description`,
                    `snb.masterys.${key}.description`,
                ]);

                const masteryDescSet = new Set<string>();
                if (description) collectNodeStrings(description, masteryDescSet);
                if (i.effects && Array.isArray(i.effects)) {
                    for (const eff of i.effects) {
                        collectKeysText([`snb.masterys.${eff.id}.description`], masteryDescSet);
                        const effDesc = asString([`snb.masterys.${eff.id}.description`]);
                        if (effDesc) {
                            let replacedDesc = effDesc;
                            for (const [k, v] of Object.entries(eff)) {
                                if (k !== 'id') {
                                    replacedDesc = replacedDesc.replace(new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`, 'g'), String(v));
                                }
                            }
                            masteryDescSet.add(cleanSearchText(replacedDesc));
                        }
                    }
                }
                description = Array.from(masteryDescSet).join(' ') || description || "";

                const itemData = {
                    ...i,
                    name,
                    sourceType: toCamelCase(i._typeStringName) || "mastery",
                    searchableFields: { name, id, key: key || "", description: description || "", category, role, type },
                };

                itemMap.set(`${itemData.sourceType}:${itemData.id}`, itemData);
                allItems.push(itemData);
                addToIndex(itemData);
                reportProgress();
            });

            self.postMessage({ type: "ready", payload: { count: allItems.length, initId: payload.initId } });

        } catch (err) {
            console.error("Worker initialization error:", err);
            self.postMessage({ type: "error", payload: err });
        }
    } else if (type === "search") {
        try {
            const { query, isAdvanced, parsedQuery, limit, types } = payload;
            let resultItems: any[] = [];

            if (isAdvanced && parsedQuery) {
                // 高级搜索
                resultItems = allItems.filter(item => matchesAdvancedQuery(item, parsedQuery));
            } else {
                // 简单关键字搜索：基于预计算小写检索文本做子串包含（多词空格分隔取交集），长描述也能毫秒级命中
                const terms = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
                resultItems = terms.length === 0 ? [] : allItems.filter(item => {
                    const text = item._searchText || "";
                    return terms.every(term => text.includes(term));
                });
            }

            // 若指定了类型，则按请求类型过滤
            if (types && types.length > 0) {
                resultItems = resultItems.filter(item => {
                    if (types.includes(item.sourceType)) return true;
                    if (item.sourceType === 'set' && types.includes('sets')) return true;
                    if (item.sourceType === 'mastery' && types.includes('masterys')) return true;
                    if (item.sourceType === 'commoditie' && (types.includes('commodity') || types.includes('commodities'))) return true;
                    return false;
                });
            }

            // 按类型分组并限制每组结果数量
            const groupedResults = groupResultsByType(resultItems, limit !== undefined ? limit : 20);

            // 仅回传列表渲染与跳转所需的最小扁平字段，避免深对象与循环引用造成克隆和主线程响应式开销
            const slimResults: Record<string, any[]> = {};
            for (const [groupKey, items] of Object.entries(groupedResults)) {
                slimResults[groupKey] = items.map((item: any) => ({
                    id: item.id,
                    name: item.name,
                    key: item.key || item.searchableFields?.key || "",
                    grade: item.grade ?? item.searchableFields?.grade ?? "",
                    type: item.type || "",
                    tier: item.tier ?? "",
                    path: item.path || "",
                    sourceType: item.sourceType,
                }));
            }

            self.postMessage({ type: "results", payload: slimResults });
        } catch (err) {
            console.error("Worker search error:", err);
            self.postMessage({ type: "results", payload: {} });
        }
    }
};

/**
 * 高级搜索匹配逻辑
 * @param item
 * @param parsedQuery
 */
const matchesAdvancedQuery = (item: any, parsedQuery: any): boolean => {
    const { keywords, conditions } = parsedQuery;

    // 检查关键词匹配（模糊包含，复用预计算小写检索文本）
    const keywordMatch = keywords.length === 0 || keywords.some((keyword: string) => {
        const searchContent = item._searchText || ""
        return searchContent.includes(String(keyword).toLowerCase())
    })

    // 检查条件匹配
    const conditionMatch = conditions.length === 0 || conditions.every((condition: any) => {
        const { field, operator, value, isStrict } = condition;
        const fieldLower = String(field || "").toLowerCase();
        const itemValue = item.searchableFields?.[field]
            ?? item.searchableFields?.[fieldLower]
            ?? item[field]
            ?? item[fieldLower];

        if (itemValue === undefined || itemValue === null || itemValue === "") return false;

        const itemValueStr = String(itemValue).toLowerCase()
        const conditionValues = Array.isArray(value) ? value.map((v: any) => String(v).toLowerCase()) : [String(value).toLowerCase()];

        // 根据严格模式采用不同的匹配策略
        if (isStrict) {
            // 严格匹配：精确比对
            return matchesStrictCondition(itemValue, itemValueStr, conditionValues, operator)
        } else {
            // 模糊匹配：包含匹配
            return matchesFuzzyCondition(itemValueStr, conditionValues, operator)
        }
    })

    return keywordMatch && conditionMatch;
};

/**
 * 严格条件匹配
 * @param itemValue
 * @param itemValueStr
 * @param conditionValues
 * @param operator
 */
const matchesStrictCondition = (itemValue: any, itemValueStr: string, conditionValues: string[], operator: string): boolean => {
    switch (operator) {
        case ':':
        case '=':
            // 严格匹配：全等比对或多值包含
            return conditionValues.some(conditionValue =>
                itemValueStr === conditionValue ||
                (Array.isArray(itemValue) && itemValue.includes(conditionValue)))


        case '!=':
            // 严格不全等
            return !conditionValues.some(conditionValue =>
                itemValueStr === conditionValue)


        case '>':
            return Number(itemValue) > Number(conditionValues[0])

        case '<':
            return Number(itemValue) < Number(conditionValues[0])

        case '>=':
            return Number(itemValue) >= Number(conditionValues[0])

        case '<=':
            return Number(itemValue) <= Number(conditionValues[0])

        default:
            return itemValueStr === conditionValues[0];
    }
};

/**
 * 将字符串转换为驼峰命名法（首字母小写）
 * @param {string} str - 输入字符串
 * @returns {string} - 驼峰命名字符串
 */
const toCamelCase = (str: string): string => {
    // 处理空值或非字符串类型
    if (!str || typeof str !== 'string') {
        return '';
    }

    // 匹配所有可能的分隔符后的单词
    return str.replace(/[-_\s]+(.)?/g, function (match, char) {
        // 如果匹配到了字符，将其转换为大写
        if (char) {
            return char.toUpperCase();
        }
        // 如果没有捕获到字符，返回空字符串
        return '';
    }).replace(/^[A-Z]/, function (firstChar) {
        // 确保首字母小写
        return firstChar.toLowerCase();
    });
}

/**
 * 模糊条件匹配
 * @param itemValueStr
 * @param conditionValues
 * @param operator
 */
const matchesFuzzyCondition = (itemValueStr: string, conditionValues: string[], operator: string): boolean => {
    switch (operator) {
        case ':':
        case '=':
            // 模糊匹配：包含
            return conditionValues.some(conditionValue =>
                itemValueStr.includes(conditionValue))


        case '!=':
            // 模糊不匹配：不包含
            return !conditionValues.some(conditionValue =>
                itemValueStr.includes(conditionValue))


        default:
            // 其他操作符退回严格匹配
            return conditionValues.some(conditionValue =>
                itemValueStr.includes(conditionValue))

    }
};

/**
 * 按类型对搜索结果分组，并限制每类返回条数
 * @param results
 * @param limitPerType
 */
const groupResultsByType = (results: any[], limitPerType: number = 20) => {
    const grouped: Record<string, any[]> = {};

    results.forEach(item => {
        const type = item.sourceType || 'unknown';
        if (!grouped[type]) {
            grouped[type] = [];
        }

        // 仅在未达到上限或上限为 0（无限制）时添加
        if (limitPerType <= 0 || grouped[type].length < limitPerType) {
            grouped[type].push(item)
        }
    })

    return grouped;
};

function addToIndex(itemData: any) {
    // 预计算小写检索文本（非枚举属性，避免随结果序列化回传主线程）
    const searchText = Object.values(itemData.searchableFields || {})
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
    Object.defineProperty(itemData, "_searchText", { value: searchText, enumerable: false });
}
