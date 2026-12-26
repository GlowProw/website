import {ParsedQuery, SearchCondition} from "@/assets/types/AdvancedQuery";

/**
 * 高级查询支持的字段白名单（字段名按此规范化为标准大小写）
 */
export const ADVANCED_FIELD_KEYS = [
    'name',
    'id',
    'category',
    'type',
    'description',
    'tier',
    'grade',
    'gearScore',
    'value',
    'weight',
] as const

/**
 * 高级查询支持的运算符，按最长匹配优先排列
 */
export const ADVANCED_OPERATORS = ['>=', '<=', '!=', '=', '>', '<', ':'] as const

/**
 * 预选菜单展示的运算符顺序，默认的冒号排在第一项
 */
export const ADVANCED_OPERATOR_PRESETS = [':', '=', '!=', '>', '>=', '<', '<='] as const

/**
 * 单个 token 的条件解析分类
 * condition 为有效条件，incomplete/invalid 为无效条件（搜索时跳过），keyword 为普通关键词
 */
export type ConditionTokenKind = 'condition' | 'incomplete' | 'invalid' | 'keyword'

/**
 * 单个 token 的条件解析结果
 */
export interface ConditionTokenInfo {
    /**
     * 解析分类
     */
    kind: ConditionTokenKind
    /**
     * 规范化后的字段名
     */
    field?: string
    /**
     * 原始字段名
     */
    rawField?: string
    /**
     * 运算符
     */
    operator?: string
    /**
     * 原始值文本
     */
    value?: string
}

const FIELD_KEY_MAP = new Map<string, string>(ADVANCED_FIELD_KEYS.map(key => [key.toLowerCase(), key]))

// 非合法运算符但形似条件符号的字符，用于识别 key&value 这类无效条件写法
const CONDITION_SYMBOL_RE = /^[:=<>!&|~^]/

/**
 * 解析单个 token 的字段、运算符与值
 * @param token 查询文本按空白拆分后的单个片段
 */
export function parseConditionToken(token: string): ConditionTokenInfo {
    const match = token.match(/^([a-zA-Z_]\w*)(.*)$/)
    if (!match) return {kind: 'keyword'}

    const rawField = match[1]
    const rest = match[2]
    const field = FIELD_KEY_MAP.get(rawField.toLowerCase())

    // 只有字段名：合法字段视为等待选择符号的未完成条件，其余按关键词处理
    if (!rest) {
        return field ? {kind: 'incomplete', field, rawField} : {kind: 'keyword'}
    }

    const operator = ADVANCED_OPERATORS.find(op => rest.startsWith(op))
    if (operator) {
        const value = rest.slice(operator.length)
        if (field && value) {
            return {kind: 'condition', field, rawField, operator, value}
        }
        // 缺少值或字段不在白名单内，属于无效条件，搜索时跳过
        return {kind: 'incomplete', field, rawField, operator, value}
    }

    // 字段后出现非合法运算符符号（如 key&value）时判定为无效条件并跳过
    if (CONDITION_SYMBOL_RE.test(rest)) {
        return {kind: 'invalid', field, rawField}
    }

    return {kind: 'keyword'}
}

/**
 * 判断 token 是否为有效查询条件
 * @param token 查询文本按空白拆分后的单个片段
 */
export function isConditionToken(token: string): boolean {
    return parseConditionToken(token).kind === 'condition'
}

/**
 * 判断字段名是否在高级查询支持的字段白名单内
 * @param field 字段名
 */
export function isValidConditionField(field: string): boolean {
    return FIELD_KEY_MAP.has(String(field || '').toLowerCase())
}

/**
 * 判断运算符是否受支持
 * @param operator 运算符
 */
export function isValidConditionOperator(operator: string): boolean {
    return (ADVANCED_OPERATORS as readonly string[]).includes(operator)
}

export class AdvancedQueryParser {
    /**
     * 解析查询字符串为结构化的查询条件
     */
    static parse(query: string): ParsedQuery {
        if (!query.trim()) {
            return {keywords: [], conditions: [], rawQuery: query};
        }

        const conditions: SearchCondition[] = [];
        const keywords: string[] = [];

        query.trim().split(/\s+/).forEach(token => {
            if (!token) return
            const info = parseConditionToken(token)

            if (info.kind === 'condition' && info.field && info.operator && info.value !== undefined) {
                const processedValue = this.processValue(info.value)
                conditions.push({
                    field: info.field,
                    operator: info.operator,
                    value: processedValue,
                    isStrict: this.shouldUseStrictMatch(info.field, info.operator)
                })
                return
            }

            // 未完成、字段非法或运算符非法的条件直接跳过，不参与搜索也不作为关键词
            if (info.kind === 'incomplete' || info.kind === 'invalid') return

            keywords.push(token)
        })

        return {
            keywords,
            conditions,
            rawQuery: query
        };
    }

    /**
     * 处理值，支持多值情况
     */
    static processValue(value: string): string | string[] {
        if (value.includes(',')) {
            return value.split(',').map(v => v.trim()).filter(v => v)
        }
        return value;
    }

    /**
     * 确定是否使用严格匹配
     */
    private static shouldUseStrictMatch(field: string, operator: string): boolean {
        // ID 字段总是严格匹配
        if (field === 'id') {
            return true;
        }

        // 使用比较操作符时严格匹配
        if (['>', '<', '>=', '<=', '!=', '='].includes(operator)) {
            return true;
        }

        // 其他字段使用模糊匹配
        return false;
    }

    /**
     * 构建查询字符串
     */
    static build(parsedQuery: ParsedQuery): string {
        const conditionParts = parsedQuery.conditions.map(condition => {
            const field = FIELD_KEY_MAP.get(String(condition.field || '').toLowerCase()) || condition.field
            const value = Array.isArray(condition.value)
                ? condition.value.join(',')
                : condition.value;
            return `${field}${condition.operator}${value}`;
        })

        const keywordPart = parsedQuery.keywords.join(' ')

        return [...conditionParts, keywordPart].filter(part => part).join(' ');
    }

    /**
     * 验证查询条件是否有效
     */
    static validate(condition: SearchCondition): boolean {
        const {field, operator, value} = condition;

        // 检查字段名是否在支持的白名单内
        if (!field || !isValidConditionField(field)) {
            return false;
        }

        // 检查操作符是否受支持
        if (!operator || !isValidConditionOperator(operator)) {
            return false;
        }

        // 检查值非空
        if (Array.isArray(value)) {
            return value.length > 0 && value.every(item => String(item).trim().length > 0)
        }
        return Boolean(value && String(value).trim().length > 0);
    }
}
