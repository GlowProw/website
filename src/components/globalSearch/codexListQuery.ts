import {AdvancedQueryParser} from '@/assets/sripts/advanced_query_parser'
import type {SearchCondition} from '@/assets/types/AdvancedQuery'

/**
 * 判断条件运算符是否为正向匹配（模糊或精确）
 * @param operator 运算符
 */
const isPositiveOperator = (operator: string): boolean => operator === ':' || operator === '='

/**
 * 将全局搜索查询转换为 codex 列表页可识别的筛选参数
 * - type / category / tier 正向条件映射为列表筛选字段
 * - name / id 正向条件与关键词映射为搜索框内容
 * - name / id 排除条件转换为 -关键词 语法
 * - 其余条件保留为高级查询片段，由列表页解析并展示为条件标签
 * @param query 全局搜索查询文本
 */
export function buildCodexListQueryParams(query: string): Record<string, string> {
  const parsed = AdvancedQueryParser.parse(query || '')
  const keyParts: string[] = []
  const types: string[] = []
  const categorys: string[] = []
  const tiers: string[] = []
  const remainingConditions: SearchCondition[] = []

  parsed.keywords.forEach(keyword => {
    if (keyword) keyParts.push(keyword)
  })

  parsed.conditions.forEach(condition => {
    const values = (Array.isArray(condition.value) ? condition.value : [condition.value])
        .map(value => String(value).trim())
        .filter(Boolean)

    if (isPositiveOperator(condition.operator) && condition.field === 'type') {
      types.push(...values)
      return
    }

    if (isPositiveOperator(condition.operator) && condition.field === 'category') {
      categorys.push(...values)
      return
    }

    if (isPositiveOperator(condition.operator) && condition.field === 'tier') {
      tiers.push(...values)
      return
    }

    if ((condition.field === 'name' || condition.field === 'id') && values.length > 0) {
      if (isPositiveOperator(condition.operator) && values.length === 1) {
        keyParts.push(values[0])
        return
      }
      if (condition.operator === '!=') {
        values.forEach(value => keyParts.push(`-${value}`))
        return
      }
    }

    remainingConditions.push(condition)
  })

  const remainingQuery = AdvancedQueryParser.build({
    keywords: [],
    conditions: remainingConditions,
    rawQuery: '',
  })
  if (remainingQuery) keyParts.push(remainingQuery)

  const queryParams: Record<string, string> = {}
  if (keyParts.length > 0) queryParams.key = keyParts.join(' ')
  if (types.length > 0) queryParams.type = [...new Set(types)].join(',')
  if (categorys.length > 0) queryParams.category = [...new Set(categorys)].join(',')
  if (tiers.length > 0) queryParams.tier = [...new Set(tiers)].join(',')
  return queryParams
}
