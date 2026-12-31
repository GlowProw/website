import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRoute, useRouter} from 'vue-router'
import {useOS} from '@/assets/sripts/os'
import {useSearchWorkerService} from '@/assets/sripts/search_worker_service'
import {advanced_search} from '@/assets/sripts/advanced_search'
import {AdvancedQueryParser} from '@/assets/sripts/advanced_query_parser'
import {storage, storage_account} from '@/assets/sripts/index'
import {usePageHotkeys} from '@/assets/sripts/page_hotkeys'
import {ERROR_CODES, logError} from '@/assets/sripts/error_logger'
import {SEARCH_ALL_TYPES} from './searchMeta'
import type {SearchRouteEntry} from '@/assets/types/Ui'

/**
 * 搜索范围与数量配置
 */
export interface SearchConfig {
  /**
   * 每个类型最多返回的条数，0 表示不限制
   */
  limit: number
  /**
   * 参与搜索的实体类型集合
   */
  enabledTypes: string[]
}

/**
 * 全局搜索状态与行为组合式函数
 * 供抽屉与独立搜索页共用，页面只负责用子组件排列布局
 * @param options 页面生命周期钩子
 */
export function useGlobalSearch(options: {
  /**
   * 是否响应页面快捷键（抽屉可传入展开状态）
   */
  active?: () => boolean
  /**
   * 打开详情后关闭容器（抽屉收起）的回调
   */
  onClose?: () => void
} = {}) {
  const {t, messages, locale} = useI18n()
  const os = useOS()
  const router = useRouter()
  const route = useRoute()

  const {
    initWorker,
    performSearch: workerPerformSearch,
    isLoading,
    progress,
    searchResult
  } = useSearchWorkerService()

  const allTypes = [...SEARCH_ALL_TYPES]
  const selectedType = ref('all')

  /**
   * 构建全局搜索可检索的网页路由索引（地址、标题、keywords、description）
   */
  const getSearchRoutes = (): SearchRouteEntry[] => {
    const entries: SearchRouteEntry[] = []
    const seenPaths = new Set<string>()
    for (const record of router.getRoutes()) {
      if (!record.name) continue
      // 跳过战况默认重定向子路由，避免与 /stateOfWar 重复展示
      if (String(record.name) === 'StateOfWarDefaultView') continue
      const rawPath = String(record.path || '')
      const cleanPath = rawPath.replace(/^\/:lang\([^)]*\)/, '') || '/'
      if (cleanPath.includes(':') || cleanPath.includes('*')) continue
      if (cleanPath.startsWith('/widgets') || cleanPath === '/test' || cleanPath.startsWith('/oauth')) continue
      if (seenPaths.has(cleanPath)) continue
      let meta: any = record.meta || {}
      try {
        const resolved = router.resolve({ name: record.name as string, params: { lang: locale.value || 'zh-CN' } })
        if (resolved?.meta) meta = { ...meta, ...resolved.meta }
      } catch {
        // 忽略无法解析的路由
      }
      const titleKey = String(meta.title || '')
      const keywordsKey = String(meta.keywords || '')
      const descriptionKey = String(meta.description || '')
      if (!titleKey && !keywordsKey && !descriptionKey) continue
      seenPaths.add(cleanPath)
      entries.push({
        name: String(record.name),
        path: cleanPath,
        titleKey,
        keywordsKey,
        descriptionKey,
      })
    }
    return entries
  }

  const searchRoutes = getSearchRoutes()

  // 搜索配置项
  const searchConfig = ref<SearchConfig>({
    limit: 100,
    enabledTypes: [...allTypes]
  })

  // 搜索新窗口打开设置
  const searchOpenNewWindow = ref(true)

  // 当前输入文本（只参与搜索与监听，不直接放入模板绑定，避免每次击键重绘父组件）
  const searchValue = ref('')
  // 输入框初始/程序化模型值
  const searchInputPropValue = ref('')
  // 布尔值不变时不会触发父组件重渲染
  const hasSearchText = computed(() => searchValue.value.trim().length > 0)
  // 实际搜索的值
  const searchQuery = ref('')
  const searchSettingConfig = ref<any>({})

  const isShowHotKet = computed(() => route.name != 'Search' && searchSettingConfig.value.searchHotkey)

  const hotkey = computed(() => {
    let key: string[] = []
    if (os.isDesktop() && os.detectOS() == 'MacOS')
      key = ['fn', 's']
    else if (os.isDesktop() && os.detectOS() == 'Windows')
      key = ['ctrl', 's']
    return key
  })

  // 添加防抖定时器
  let searchTimer: ReturnType<typeof setTimeout> | null = null
  let reindexTimer: ReturnType<typeof setTimeout> | null = null

  const {searchKey, searchHistory, addToHistory} = advanced_search()

  // 当前已执行查询的解析结果（条件标签展示与移除都基于它）
  const parsedQuery = computed(() => AdvancedQueryParser.parse(searchQuery.value || ''))
  const hasConditions = computed(() => parsedQuery.value.conditions.length > 0)

  // 搜索框组件引用
  const searchInputRef = ref<any>(null)

  // 输入法组合中状态（组合期间暂停触发搜索）
  const isSearchComposing = ref(false)

  // 是否有搜索内容（输入文本、已执行查询或已有结果），有内容时隐藏历史与提示
  const hasSearchContent = computed(() => {
    return hasSearchText.value || !!searchQuery.value || Object.keys(searchResult.value || {}).length > 0
  })

  watch(() => searchQuery.value, (value) => {
    if (!value) {
      searchResult.value = {}
      return
    }
    performSearch(value)
  })

  /**
   * 调度防抖搜索（输入法组合期间不调度，Worker 按消息顺序执行不会乱序）
   * @param value 待搜索文本
   */
  const scheduleSearch = (value: string) => {
    if (searchTimer) {
      clearTimeout(searchTimer)
      searchTimer = null
    }

    if (isSearchComposing.value) return

    if (!value) {
      searchQuery.value = ''
      return
    }

    searchTimer = setTimeout(() => {
      searchQuery.value = searchValue.value
    }, 400)
  }

  // 监听 searchValue 实现防抖
  watch(() => searchValue.value, (value) => {
    scheduleSearch(value)
  })

  /**
   * 执行搜索请求并记录搜索历史
   * @param query 查询字符串
   */
  const performSearch = (query: string) => {
    try {
      const parsed = AdvancedQueryParser.parse(query)
      // 没有任何有效条件或关键词时（如仅输入 key:、非法字段或非法运算符）按空查询处理，跳过搜索
      if (parsed.keywords.length === 0 && parsed.conditions.length === 0) {
        searchResult.value = {}
        return
      }
      workerPerformSearch(query, {
        ...parsed,
        limit: searchConfig.value.limit,
        types: searchConfig.value.enabledTypes
      })

      if (searchSettingConfig.value.searchIsLogs) {
        addToHistory(query)
      }
    } catch (e) {
      logError(ERROR_CODES.GP_JS_UNCAUGHT, (e as Error)?.message || String(e), (e as Error)?.stack, 'useGlobalSearch', e)
    }
  }

  /**
   * 处理回车立即搜索
   */
  const handleEnter = () => {
    if (searchTimer) {
      clearTimeout(searchTimer)
      searchTimer = null
    }
    searchQuery.value = searchValue.value
  }

  /**
   * 输入法组合状态变化处理
   * @param composing 是否正在组合输入
   */
  const onSearchComposingChange = (composing: boolean) => {
    isSearchComposing.value = composing
    if (composing && searchTimer) {
      clearTimeout(searchTimer)
      searchTimer = null
    }
  }

  /**
   * 输入法组合结束立即按当前文本调度搜索
   */
  const onSearchCompositionEnd = () => {
    isSearchComposing.value = false
    scheduleSearch(searchValue.value)
  }

  /**
   * 子组件输入更新回调（只更新 ref，不触发父组件模板重渲染）
   * @param val 最新输入文本
   */
  const onSearchInputValueUpdate = (val: string) => {
    searchValue.value = val
  }

  /**
   * 通过字段名快速插入（供提示区点击字段标签复用）
   * @param fieldKey 字段名
   */
  const insertFieldByKey = (fieldKey: string) => {
    searchInputRef.value?.insertFieldByKey(fieldKey)
  }

  /**
   * 通过运算符快速插入（供提示区点击运算符复用）
   * @param operator 运算符
   */
  const insertOperatorByKey = (operator: string) => {
    searchInputRef.value?.insertOperatorByKey(operator)
  }

  /**
   * 获取搜索配置
   */
  const getConfig = () => {
    const headerSearchSwitch = storage_account.getConfigurationItem('search', 'header.switch', {defaultValue: true})
    const searchIsLogs = storage_account.getConfigurationItem('search', 'log.switch', {defaultValue: true})
    const searchHotkey = storage_account.getConfigurationItem('search', 'hotkey.switch', {defaultValue: true})
    const searchHint = storage_account.getConfigurationItem('search', 'hint.switch', {defaultValue: true})

    // 加载搜索配置
    const savedConfig = storage_account.getConfigurationItem('search', 'filter.config')
    if (savedConfig) {
      searchConfig.value = Object.assign(searchConfig.value, savedConfig)
      if (searchConfig.value.enabledTypes) {
        if (!searchConfig.value.enabledTypes.includes('set')) {
          searchConfig.value.enabledTypes.push('set')
        }
        if (!searchConfig.value.enabledTypes.includes('mastery')) {
          searchConfig.value.enabledTypes.push('mastery')
        }
        if (!searchConfig.value.enabledTypes.includes('route')) {
          searchConfig.value.enabledTypes.push('route')
        }
      }
    }

    searchOpenNewWindow.value = storage_account.getConfigurationItem('search', 'open.newWindow', {defaultValue: true})

    searchSettingConfig.value = {
      headerSearchSwitch,
      searchIsLogs,
      searchHotkey,
      searchHint
    }
  }

  /**
   * 保存搜索配置并重新执行当前搜索
   */
  const saveConfig = () => {
    storage_account.updateConfiguration('search', 'filter.config', searchConfig.value)
    storage_account.updateConfiguration('search', 'open.newWindow', searchOpenNewWindow.value)
    performSearch(searchValue.value)
  }

  /**
   * 关闭当前容器（抽屉）
   */
  const onCloseModel = () => {
    setTimeout(() => options.onClose?.(), 1200)
  }

  /**
   * 应用历史记录
   * @param query 历史查询文本
   */
  const applyHistory = (query: string) => {
    searchInputRef.value?.setValue(query)
    if (searchTimer) {
      clearTimeout(searchTimer)
      searchTimer = null
    }
    searchQuery.value = query
  }

  /**
   * 清空历史记录
   */
  const clearHistory = () => {
    searchHistory.value = []
    storage.local.rem(searchKey)
  }

  /**
   * 移除某个查询条件并把新查询同步回输入框
   * @param index 条件下标
   */
  const removeCondition = (index: number) => {
    const conditions = [...parsedQuery.value.conditions]
    conditions.splice(index, 1)
    const nextQuery = AdvancedQueryParser.build({
      keywords: parsedQuery.value.keywords,
      conditions,
      rawQuery: ''
    }).trim()
    searchInputRef.value?.setValue(nextQuery)
    if (searchTimer) {
      clearTimeout(searchTimer)
      searchTimer = null
    }
    searchQuery.value = nextQuery
  }

  /**
   * 获取前往地址
   * @param data 结果项
   * @param type 结果类型
   */
  const toPage = (data: any, type: string) => {
    switch (type) {
      case 'item':
        return `/codex/item/${data.id}`
      case 'ship':
        return `/codex/ship/${data.id}`
      case 'material':
        return `/codex/material/${data.id}`
      case 'modification':
        return `/codex/modification/${data.id}`
      case 'commodity':
      case 'commoditie':
        return `/codex/commoditie/${data.id}`
      case 'ultimate':
        return `/codex/ultimate/${data.id}`
      case 'cosmetic':
        return `/codex/cosmetic/${data.id}`
      case 'mapLocation':
        return `/codex/mapLocation/${data.id}`
      case 'set':
      case 'sets':
        return `/codex/set/${data.id}`
      case 'mastery':
      case 'masterys':
        return `/codex/mastery/${data.id}`
      case 'enemy':
        return `/codex/enemy/${data.id}`
      case 'route':
        return data.path || ''
      default:
        return ''
    }
  }

  /**
   * 打开详情页面
   * @param item 结果项
   * @param type 结果类型
   */
  const onPage = (item: any, type: string) => {
    const path = toPage(item, type)
    if (!path) return
    if (searchOpenNewWindow.value) {
      const targetPath = type === 'route'
          ? `/${locale.value}${path === '/' ? '' : path}`
          : path
      window.open(targetPath, '_blank')
    } else {
      router.push(path)
      onCloseModel()
    }
  }

  // 键盘导航当前选中的搜索结果下标
  const selectedResultIndex = ref(-1)

  /**
   * 分组内实际展示的列表项（全部标签下每组最多展示 30 条，避免上千条节点拖慢输入渲染）
   * @param items 当前分组结果
   */
  const getGroupDisplayItems = (items: any[]): any[] => {
    if (!Array.isArray(items)) return []
    return selectedType.value === 'all' ? items.slice(0, 30) : items
  }

  /**
   * 当前类型标签下可见的搜索结果扁平列表
   */
  const visibleResults = computed(() => {
    const results: { item: any, type: string }[] = []
    for (const [type, items] of Object.entries(searchResult.value as Record<string, any[]>)) {
      if (selectedType.value !== 'all' && selectedType.value !== String(type)) continue
      for (const item of getGroupDisplayItems(items)) {
        results.push({item, type: String(type)})
      }
    }
    return results
  })

  /**
   * 计算某个类型分组在扁平结果中的起始下标
   * @param type 结果类型
   */
  const resultIndexOffset = (type: string): number => {
    let offset = 0
    for (const [currentType, items] of Object.entries(searchResult.value as Record<string, any[]>)) {
      if (selectedType.value !== 'all' && selectedType.value !== String(currentType)) continue
      if (String(currentType) === type) return offset
      offset += getGroupDisplayItems(items).length
    }
    return offset
  }

  /**
   * 把选中项滚动到可视区域
   */
  const onScrollSelectedIntoView = () => {
    requestAnimationFrame(() => {
      document.querySelector('.global-search-results-item--selected')?.scrollIntoView({block: 'nearest'})
    })
  }

  /**
   * 上移选中的搜索结果
   */
  const onSelectPrevResult = () => {
    if (visibleResults.value.length <= 0) return
    const total = visibleResults.value.length
    selectedResultIndex.value = selectedResultIndex.value <= 0 ? total - 1 : selectedResultIndex.value - 1
    onScrollSelectedIntoView()
  }

  /**
   * 下移选中的搜索结果
   */
  const onSelectNextResult = () => {
    if (visibleResults.value.length <= 0) return
    const total = visibleResults.value.length
    selectedResultIndex.value = selectedResultIndex.value >= total - 1 ? 0 : selectedResultIndex.value + 1
    onScrollSelectedIntoView()
  }

  /**
   * 打开当前选中的搜索结果
   */
  const onOpenSelectedResult = () => {
    const result = visibleResults.value[selectedResultIndex.value]
    if (!result) return
    onPage(result.item, result.type)
  }

  /**
   * 切换到下一个有结果的搜索分类
   */
  const onSwitchNextCategory = () => {
    const types = ['all', ...Object.entries(searchResult.value as Record<string, any[]>)
      .filter(([, items]) => (items || []).length > 0)
      .map(([type]) => type)]
    if (types.length <= 1) return
    const currentIndex = types.indexOf(selectedType.value)
    selectedType.value = types[(currentIndex + 1) % types.length]
    selectedResultIndex.value = -1
  }

  // 结果集合或分类变化后重置选中项
  watch([() => searchResult.value, selectedType], () => {
    selectedResultIndex.value = -1
  })

  usePageHotkeys({
    searchPrev: onSelectPrevResult,
    searchNext: onSelectNextResult,
    searchOpen: onOpenSelectedResult,
    searchNextCategory: onSwitchNextCategory,
  }, {
    active: () => options.active ? options.active() : true,
  })

  onMounted(() => {
    getConfig()

    // 初始化 Worker 线程
    initWorker(messages.value[locale.value], locale.value, false, searchRoutes)?.then(() => {
      // 若存在查询内容，则执行初始搜索
      if (searchQuery.value) {
        performSearch(searchQuery.value)
      }
    })
  })

  // 语言或远程多语言包变化后，使用最新语言的文案重建搜索索引并刷新当前搜索
  watch([() => locale.value, () => messages.value[locale.value]], ([newLocale]) => {
    if (reindexTimer) clearTimeout(reindexTimer)
    reindexTimer = setTimeout(() => {
      initWorker(messages.value[newLocale], newLocale, true, searchRoutes).then(() => {
        if (searchQuery.value) {
          performSearch(searchQuery.value)
        }
      })
    }, 400)
  })

  onUnmounted(() => {
    // Worker 为单例模式，组件卸载时无需终止；清理组件内定时器即可
    if (searchTimer) clearTimeout(searchTimer)
    if (reindexTimer) clearTimeout(reindexTimer)
  })

  return {
    t,
    os,
    locale,
    isLoading,
    progress,
    searchResult,
    allTypes,
    selectedType,
    searchConfig,
    searchOpenNewWindow,
    searchValue,
    searchInputPropValue,
    hasSearchText,
    searchQuery,
    searchSettingConfig,
    isShowHotKet,
    hotkey,
    searchHistory,
    parsedQuery,
    hasConditions,
    hasSearchContent,
    searchInputRef,
    selectedResultIndex,
    handleEnter,
    onSearchComposingChange,
    onSearchCompositionEnd,
    onSearchInputValueUpdate,
    insertFieldByKey,
    insertOperatorByKey,
    saveConfig,
    onCloseModel,
    applyHistory,
    clearHistory,
    removeCondition,
    toPage,
    onPage,
    getGroupDisplayItems,
    resultIndexOffset,
  }
}
