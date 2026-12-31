<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'

import {
  ADVANCED_OPERATOR_PRESETS,
  isConditionToken,
  parseConditionToken,
} from '@/assets/sripts/advanced_query_parser'
import {isImeComposing} from '@/assets/sripts/ime'
import {useOS} from '@/assets/sripts/os'

const props = withDefaults(defineProps<{
  modelValue?: string
  placeholder?: string
  disabled?: boolean
  autofocus?: boolean
}>(), {
  modelValue: '',
  placeholder: '',
  disabled: false,
  autofocus: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'search'): void
  (e: 'update:composing', composing: boolean): void
  (e: 'composition-end'): void
}>()

interface AdvancedFieldOption {
  /**
   * 字段名
   */
  key: string
  /**
   * 字段别名前缀
   */
  aliases: string[]
  /**
   * 示例值
   */
  example: string
}

interface AdvancedOperatorOption {
  /**
   * 运算符
   */
  operator: string
  /**
   * 运算符名称
   */
  title: string
  /**
   * 作用描述
   */
  description: string
  /**
   * 示例
   */
  example: string
}

interface CursorToken {
  /**
   * token 起始下标
   */
  start: number
  /**
   * token 结束下标
   */
  end: number
  /**
   * token 文本
   */
  text: string
}

const advancedFieldOptions: Omit<AdvancedFieldOption, 'example'>[] = [
  {key: 'name', aliases: ['nm']},
  {key: 'id', aliases: ['uuid']},
  {key: 'category', aliases: ['cat']},
  {key: 'type', aliases: ['tp']},
  {key: 'description', aliases: ['desc', 'ds']},
  {key: 'tier', aliases: ['tr']},
  {key: 'gearScore', aliases: ['gs', 'gear']},
]

const advancedOperatorOptions: string[] = [...ADVANCED_OPERATOR_PRESETS]

// 运算符与多语言描述键后缀的对应关系
const OPERATOR_I18N_KEYS: Record<string, string> = {
  ':': 'fuzzy',
  '=': 'exact',
  '!=': 'notEqual',
  '>': 'gt',
  '>=': 'gte',
  '<': 'lt',
  '<=': 'lte',
}

const ASCII_PREFIX_RE = /^[a-zA-Z]{0,24}$/

const {t} = useI18n()
const {os} = useOS()

const fieldElRef = ref<HTMLElement | null>(null)
const inputElRef = ref<HTMLInputElement | null>(null)
const backdropInnerRef = ref<HTMLElement | null>(null)

// 输入框实时文本（输入法组合期间也即时更新，用于高亮层显示）
const displayValue = ref(props.modelValue || '')
const cursorPosition = ref(0)
const isFocused = ref(false)
const isComposing = ref(false)

// 右侧按钮手动展开预选菜单状态与菜单抑制状态
const manualMenuOpen = ref(false)
const menuSuppressed = ref(false)
// 刚从字段预选插入字段后等待继续选择符号
const pendingOperatorStage = ref(false)
const activeSuggestionIndex = ref(0)
const menuRef = ref<any>(null)
const menuCardRef = ref<any>(null)
const menuWidth = ref(400)

// 高亮层排版样式（挂载后与字体加载完成时从原生 input 同步）
const backdropTypography = ref<Record<string, string>>({})

let resizeObserver: ResizeObserver | null = null
let blurTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 同步原生 input 的字体、间距与内边距到高亮衬底层，保证文字位置一比一重合
 */
const syncBackdropTypography = () => {
  const input = inputElRef.value
  if (!input) return
  const cs = window.getComputedStyle(input)
  backdropTypography.value = {
    fontFamily: cs.fontFamily,
    fontSize: cs.fontSize,
    fontWeight: cs.fontWeight,
    fontStyle: cs.fontStyle,
    letterSpacing: cs.letterSpacing,
    lineHeight: cs.lineHeight,
    paddingTop: cs.paddingTop,
    paddingBottom: cs.paddingBottom,
    paddingLeft: cs.paddingLeft,
    paddingRight: cs.paddingRight,
  }
  syncBackdropScroll()
}

/**
 * 同步 input 横向滚动偏移到高亮衬底层
 */
const syncBackdropScroll = () => {
  const input = inputElRef.value
  const inner = backdropInnerRef.value
  if (!input || !inner) return
  inner.style.transform = `translate3d(${-input.scrollLeft}px, 0, 0)`
}

/**
 * 把当前文本拆成保留原始空白与顺序的片段，仅有效查询条件片段交由模板用 <u class="u"> 包裹
 */
const highlightSegments = computed(() => {
  const value = displayValue.value
  if (!value) return []
  return value.split(/(\s+)/)
      .filter(part => part.length > 0)
      .map(text => ({
        text,
        isCondition: isConditionToken(text),
      }))
})

/**
 * 找出光标所在的非空白 token，光标处于空白处时返回零长度 token
 * @param text 当前完整文本
 * @param cursor 光标位置
 */
const getTokenAtCursor = (text: string, cursor: number): CursorToken => {
  const pos = Math.max(0, Math.min(text.length, cursor))
  const re = /\S+/g
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    const start = match.index
    const end = start + match[0].length
    if (pos >= start && pos <= end) {
      return {start, end, text: match[0]}
    }
    if (pos < start) break
  }
  return {start: pos, end: pos, text: ''}
}

// 光标处 token 信息
const cursorToken = computed(() => getTokenAtCursor(displayValue.value, cursorPosition.value))

// 光标处 token 的条件解析信息
const tokenConditionInfo = computed(() => parseConditionToken(cursorToken.value.text))

// 是否处于符号预选阶段：已确定合法字段，等待选择或修改运算符
const isOperatorStage = computed(() => {
  const info = tokenConditionInfo.value
  if (!info.field) return false
  return info.kind === 'condition' || info.kind === 'incomplete' || info.kind === 'invalid'
})

// 符号预选阶段对应的字段名
const activeFieldKey = computed(() => isOperatorStage.value ? tokenConditionInfo.value.field || '' : '')

// 当前 token 已输入的运算符，用于符号预选的默认高亮
const currentOperator = computed(() => {
  if (!isOperatorStage.value) return ''
  return tokenConditionInfo.value.operator || ''
})

/**
 * 是否自动弹出符号预选：仅输入了完整字段名（如 id），或刚从字段预选插入字段后等待选择符号
 */
const shouldAutoShowOperators = computed(() => {
  if (!isOperatorStage.value) return false
  const info = tokenConditionInfo.value
  if (info.kind === 'condition') return false
  if (info.kind === 'incomplete') {
    if (!info.operator) return true
    return pendingOperatorStage.value && !info.value
  }
  return false
})

/**
 * 当前候选高级字段列表：仅在字段预选阶段展示，空输入展示全部字段，ASCII 字母前缀过滤匹配
 */
const fieldSuggestions = computed<AdvancedFieldOption[]>(() => {
  const buildOption = (option: Omit<AdvancedFieldOption, 'example'>): AdvancedFieldOption => ({
    ...option,
    example: t(`search.fieldExamples.${option.key}`),
  })

  if (!isFocused.value || isComposing.value) return []
  if (!manualMenuOpen.value && menuSuppressed.value) return []
  // 已进入符号预选阶段时不再展示字段候选
  if (isOperatorStage.value) return []

  const text = displayValue.value
  const tokenText = cursorToken.value.text
  const isAsciiToken = ASCII_PREFIX_RE.test(tokenText)

  // 手动打开预选下拉时：有 ASCII 前缀则过滤，否则展示全部字段
  if (manualMenuOpen.value) {
    const manualPrefix = isAsciiToken ? tokenText.toLowerCase() : ''
    return advancedFieldOptions
        .filter(option => !manualPrefix || option.key.toLowerCase().startsWith(manualPrefix) || option.aliases.some(a => a.startsWith(manualPrefix)))
        .map(buildOption)
  }

  // 自动弹出仅在输入框为空（展示全部字段）或光标处为 ASCII 字母前缀时触发，避免中文输入或空格后误抢回车
  if (text.trim() === '') {
    return advancedFieldOptions.map(buildOption)
  }
  if (!isAsciiToken || tokenText.length === 0) return []

  const prefix = tokenText.toLowerCase()
  return advancedFieldOptions
      .filter(option => option.key.toLowerCase().startsWith(prefix) || option.aliases.some(a => a.startsWith(prefix)))
      .map(buildOption)
})

/**
 * 当前候选运算符列表：仅在符号预选阶段展示，默认冒号排在第一项并高亮
 */
const operatorSuggestions = computed<AdvancedOperatorOption[]>(() => {
  if (!isFocused.value || isComposing.value) return []
  if (!manualMenuOpen.value && menuSuppressed.value) return []
  if (!isOperatorStage.value) return []
  if (!manualMenuOpen.value && !shouldAutoShowOperators.value) return []

  return advancedOperatorOptions.map(operator => {
    const key = OPERATOR_I18N_KEYS[operator]
    return {
      operator,
      title: t(`search.operatorLabels.${key}`),
      description: t(`search.operatorDescriptions.${key}`),
      example: t(`search.operatorExamples.${key}`),
    }
  })
})

// 候选预设总数量（字段与运算符分阶段展示，同一时刻只会有一类候选）
const suggestionCount = computed(() => fieldSuggestions.value.length + operatorSuggestions.value.length)

// 下拉菜单是否打开
const isMenuOpen = computed(() => isFocused.value && !isComposing.value && (manualMenuOpen.value || suggestionCount.value > 0))

// 当前下拉是否处于符号预选阶段
const isOperatorMenu = computed(() => isMenuOpen.value && isOperatorStage.value)

// 是否为移动设备（Android / iOS）
const isMobilePlatform = computed(() => os.value === 'Android' || os.value === 'iOS')

/**
 * 桌面端预选菜单底部快捷键提示项（按系统显示对应按键名称）
 */
const desktopHintItems = computed(() => {
  const isMac = os.value === 'MacOS'
  const enterKey = isMac ? '↩' : 'Enter'
  const tabKey = isMac ? '⇥' : 'Tab'
  const escKey = isMac ? 'esc' : 'Esc'
  return [
    {
      id: 'navigate',
      keys: ['↑', '↓'],
      label: isOperatorMenu.value ? t('search.menuHints.navigateOperator') : t('search.menuHints.navigateField'),
    },
    {
      id: 'confirm',
      keys: [enterKey, tabKey],
      label: isOperatorMenu.value ? t('search.menuHints.confirmOperator') : t('search.menuHints.confirmField'),
    },
    {
      id: 'close',
      keys: [escKey],
      label: t('search.menuHints.close'),
    },
  ]
})

watch([() => cursorToken.value.text, manualMenuOpen, pendingOperatorStage], () => {
  if (isOperatorStage.value) {
    const index = advancedOperatorOptions.indexOf(currentOperator.value)
    activeSuggestionIndex.value = index >= 0 ? index : 0
    return
  }
  activeSuggestionIndex.value = 0
})

watch(isMenuOpen, (open) => {
  if (!open) {
    activeSuggestionIndex.value = 0
    return
  }
  nextTick(syncMenuLocation)
  // 抽屉滑入动画结束后再校准一次菜单位置，避免按动画中途坐标定位到右侧偏移处
  setTimeout(syncMenuLocation, 420)
})

/**
 * 同步预选菜单宽度并刷新锚点定位
 */
const syncMenuLocation = () => {
  if (!isMenuOpen.value) return
  const field = fieldElRef.value
  if (field) menuWidth.value = field.offsetWidth
  menuRef.value?.updateLocation?.()
}

/**
 * 将输入框横向滚动复位并同步到高亮层
 */
const syncCursorPosition = () => {
  const input = inputElRef.value
  if (input && typeof input.selectionStart === 'number') {
    cursorPosition.value = input.selectionStart
  }
  syncBackdropScroll()
}

/**
 * 同步提交显示文本与 v-model 值
 * @param value 新文本
 */
const commitValue = (value: string) => {
  displayValue.value = value
  emit('update:modelValue', value)
}

watch(() => props.modelValue, (value) => {
  const next = value || ''
  if (next !== displayValue.value) {
    displayValue.value = next
    nextTick(() => {
      syncCursorPosition()
    })
  }
})

/**
 * 原生 input 输入事件
 * @param event 输入事件
 */
const onInput = (event: Event) => {
  const input = event.target as HTMLInputElement
  const composing = isComposing.value || Boolean((event as InputEvent).isComposing)
  displayValue.value = input.value
  pendingOperatorStage.value = false
  if (composing) {
    // 输入法组合过程中仅更新显示层，不触发搜索与菜单开关，避免拼音中间态卡顿
    return
  }
  emit('update:modelValue', input.value)
  cursorPosition.value = input.selectionStart ?? input.value.length
  menuSuppressed.value = false
  nextTick(syncBackdropScroll)
}

/**
 * 输入法组合开始
 */
const onCompositionStart = () => {
  isComposing.value = true
  manualMenuOpen.value = false
  pendingOperatorStage.value = false
  emit('update:composing', true)
}

/**
 * 输入法组合结束并提交文本
 */
const onCompositionEnd = () => {
  isComposing.value = false
  emit('update:composing', false)
  const input = inputElRef.value
  if (input) {
    commitValue(input.value)
    cursorPosition.value = input.selectionStart ?? input.value.length
  }
  pendingOperatorStage.value = false
  menuSuppressed.value = false
  emit('composition-end')
  nextTick(syncBackdropScroll)
}

/**
 * 输入框聚焦
 */
const onFocus = () => {
  isFocused.value = true
  menuSuppressed.value = false
  syncCursorPosition()
  nextTick(syncBackdropTypography)
}

/**
 * 输入框失焦（延迟以允许菜单点击事件先执行）
 */
const onBlur = () => {
  if (blurTimer) clearTimeout(blurTimer)
  blurTimer = setTimeout(() => {
    const active = document.activeElement
    if (inputElRef.value && active === inputElRef.value) return
    isFocused.value = false
    manualMenuOpen.value = false
    pendingOperatorStage.value = false
  }, 120)
}

/**
 * 键盘导航与回车处理（输入法组合中完全交给输入法）
 * @param e 键盘事件
 */
const onKeydown = (e: KeyboardEvent) => {
  if (isComposing.value || isImeComposing(e)) return

  if (isMenuOpen.value && suggestionCount.value > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      activeSuggestionIndex.value = (activeSuggestionIndex.value + 1) % suggestionCount.value
      scrollActiveItemIntoView()
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      e.stopPropagation()
      activeSuggestionIndex.value = (activeSuggestionIndex.value - 1 + suggestionCount.value) % suggestionCount.value
      scrollActiveItemIntoView()
      return
    }
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault()
      e.stopPropagation()
      applySuggestionAtIndex(activeSuggestionIndex.value)
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      closeMenu(true)
      return
    }
  }

  // 下拉未打开时按方向下键可主动呼出预选列表（字段阶段展示字段，符号阶段展示运算符）
  if (e.key === 'ArrowDown' && isFocused.value) {
    e.preventDefault()
    e.stopPropagation()
    menuSuppressed.value = false
    manualMenuOpen.value = true
    return
  }

  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    emit('search')
  }
}

/**
 * 把当前高亮选中的菜单项滚动到可视区域
 */
const scrollActiveItemIntoView = () => {
  nextTick(() => {
    const root = menuCardRef.value?.$el as HTMLElement | undefined
    const items = root?.querySelectorAll('.v-list-item')
    items?.[activeSuggestionIndex.value]?.scrollIntoView({block: 'nearest'})
  })
}

/**
 * 应用字段候选：插入 field: 并把光标放在冒号后，随后自动进入符号预选阶段
 * @param field 选中的高级字段
 */
const applyFieldSuggestion = (field: AdvancedFieldOption) => {
  const text = inputElRef.value?.value ?? displayValue.value
  const cursor = inputElRef.value?.selectionStart ?? cursorPosition.value
  const token = getTokenAtCursor(text, cursor)
  const insertText = `${field.key}:`

  let nextValue: string
  let nextCursor: number

  if (token.text === '' || ASCII_PREFIX_RE.test(token.text)) {
    const before = text.slice(0, token.start)
    const after = text.slice(token.end)
    const leadingSpace = token.text === '' && before.length > 0 && !/\s$/.test(before) ? ' ' : ''
    const trailingSpace = token.text === '' && after.length > 0 && !/^\s/.test(after) ? ' ' : ''
    nextValue = before + leadingSpace + insertText + trailingSpace + after
    nextCursor = (before + leadingSpace + insertText).length
  } else {
    // 非字段前缀 token（如中文关键词）直接在光标或选区处插入，避免覆盖已有内容
    const selectionStart = inputElRef.value?.selectionStart ?? cursor
    const selectionEnd = inputElRef.value?.selectionEnd ?? selectionStart
    nextValue = text.slice(0, selectionStart) + insertText + text.slice(selectionEnd)
    nextCursor = selectionStart + insertText.length
  }

  manualMenuOpen.value = false
  menuSuppressed.value = false
  pendingOperatorStage.value = true
  activeSuggestionIndex.value = 0
  commitValue(nextValue)

  nextTick(() => {
    const input = inputElRef.value
    if (!input) return
    input.focus()
    input.setSelectionRange(nextCursor, nextCursor)
    cursorPosition.value = nextCursor
    requestAnimationFrame(syncBackdropScroll)
  })
}

/**
 * 应用指定下标的候选预设
 * @param index 候选下标
 */
const applySuggestionAtIndex = (index: number) => {
  const fields = fieldSuggestions.value
  if (index < fields.length) {
    applyFieldSuggestion(fields[index] || fields[0])
    return
  }
  const operator = operatorSuggestions.value[index - fields.length]
  if (operator) applyOperatorSuggestion(operator)
}

/**
 * 应用运算符候选：替换或补全光标处条件的运算符，并把光标放到运算符后
 * @param option 选中的运算符
 */
const applyOperatorSuggestion = (option: AdvancedOperatorOption) => {
  const text = inputElRef.value?.value ?? displayValue.value
  const cursor = inputElRef.value?.selectionStart ?? cursorPosition.value
  const token = getTokenAtCursor(text, cursor)

  let nextValue: string
  let nextCursor: number

  // 光标处为字段条件 token 时替换/补全运算符并保留已有值（同时兼容 name&foo 这类非法符号替换）
  const fieldMatch = token.text.match(/^([a-zA-Z_]\w*)([^\w\s]+)?(.*)$/)
  if (fieldMatch) {
    const [, field, , value] = fieldMatch
    const nextToken = `${field}${option.operator}${value}`
    const before = text.slice(0, token.start)
    const after = text.slice(token.end)
    nextValue = before + nextToken + after
    // 已有值时光标停在 token 末尾，没有值时光标停在运算符后等待输入
    nextCursor = before.length + (value ? nextToken.length : field.length + option.operator.length)
  } else {
    // 其余情况直接在光标或选区处插入运算符
    const selectionStart = inputElRef.value?.selectionStart ?? cursor
    const selectionEnd = inputElRef.value?.selectionEnd ?? selectionStart
    nextValue = text.slice(0, selectionStart) + option.operator + text.slice(selectionEnd)
    nextCursor = selectionStart + option.operator.length
  }

  manualMenuOpen.value = false
  menuSuppressed.value = true
  pendingOperatorStage.value = false
  activeSuggestionIndex.value = 0
  commitValue(nextValue)

  nextTick(() => {
    const input = inputElRef.value
    if (!input) return
    input.focus()
    input.setSelectionRange(nextCursor, nextCursor)
    cursorPosition.value = nextCursor
    requestAnimationFrame(syncBackdropScroll)
  })
}

/**
 * 通过字段名快速插入字段（供外部提示区点击调用）
 * @param fieldKey 字段名
 */
const insertFieldByKey = (fieldKey: string) => {
  const field = advancedFieldOptions.find(option => option.key === fieldKey)
  if (!field) return
  const example = t(`search.fieldExamples.${field.key}`)
  applyFieldSuggestion({...field, example})
}

/**
 * 通过运算符快速插入（供外部提示区点击调用）
 * @param operator 运算符
 */
const insertOperatorByKey = (operator: string) => {
  if (!advancedOperatorOptions.includes(operator)) return
  const key = OPERATOR_I18N_KEYS[operator]
  applyOperatorSuggestion({
    operator,
    title: t(`search.operatorLabels.${key}`),
    description: t(`search.operatorDescriptions.${key}`),
    example: t(`search.operatorExamples.${key}`),
  })
}

/**
 * 清空输入内容并保持焦点
 */
const clearValue = () => {
  isComposing.value = false
  emit('update:composing', false)
  commitValue('')
  cursorPosition.value = 0
  menuSuppressed.value = false
  pendingOperatorStage.value = false
  nextTick(() => {
    setTimeout(() => {
      const input = inputElRef.value
      input?.focus()
      input?.setSelectionRange(0, 0)
      syncBackdropScroll()
    }, 0)
  })
}

/**
 * 右侧下拉按钮切换预选菜单显隐
 */
const toggleManualMenu = () => {
  const nextOpen = !isMenuOpen.value
  menuSuppressed.value = !nextOpen
  manualMenuOpen.value = nextOpen
  if (!nextOpen) pendingOperatorStage.value = false
  if (nextOpen) {
    inputElRef.value?.focus()
  }
}

/**
 * 关闭菜单，suppress 为 true 时抑制当前 token 的自动弹出
 * @param suppress 是否抑制自动弹出
 */
const closeMenu = (suppress: boolean) => {
  manualMenuOpen.value = false
  menuSuppressed.value = suppress
  pendingOperatorStage.value = false
}

/**
 * 下拉打开或鼠标交互导致焦点进入菜单内部时，立即把焦点交还给输入框，保证连续输入不中断
 */
const onMenuCardFocusIn = () => {
  if (!inputElRef.value || !isMenuOpen.value) return
  if (document.activeElement !== inputElRef.value) {
    inputElRef.value.focus({preventScroll: true})
    syncCursorPosition()
  }
}

/**
 * v-menu 模型值变化回调（处理点击外部关闭）
 * @param open 目标打开状态
 */
const onMenuModelUpdate = (open: boolean) => {
  if (!open) closeMenu(true)
}

/**
 * 点击输入框容器空白区域时聚焦输入框
 * @param event 点击事件
 */
const onFieldClick = (event: MouseEvent) => {
  if (event.target === inputElRef.value) return
  inputElRef.value?.focus()
}

onMounted(() => {
  syncBackdropTypography()
  if (typeof ResizeObserver !== 'undefined' && inputElRef.value) {
    resizeObserver = new ResizeObserver(() => syncBackdropTypography())
    resizeObserver.observe(inputElRef.value)
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => syncBackdropTypography()).catch(() => {})
  }
  if (props.autofocus) {
    nextTick(() => {
      inputElRef.value?.focus()
      syncCursorPosition()
    })
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (blurTimer) clearTimeout(blurTimer)
})

/**
 * 从外部直接设置输入内容并聚焦到末尾
 * @param value 目标文本
 */
const setValue = (value: string) => {
  isComposing.value = false
  pendingOperatorStage.value = false
  commitValue(value)
  nextTick(() => {
    const input = inputElRef.value
    if (!input) return
    input.focus()
    const end = value.length
    input.setSelectionRange(end, end)
    cursorPosition.value = end
    syncBackdropScroll()
  })
}

const focusInput = () => inputElRef.value?.focus()
const blurInput = () => inputElRef.value?.blur()

defineExpose({
  focus: focusInput,
  blur: blurInput,
  insertFieldByKey,
  insertOperatorByKey,
  setValue,
})
</script>

<template>
  <div
      class="v-input v-input--horizontal v-input--center-affix v-input--glow v-input--hide-spin-buttons v-input--density-default v-text-field advanced-search-input-field"
      :class="{
        'v-input--focused': isFocused,
        'v-input--dirty': !!displayValue,
        'v-input--disabled': disabled,
        'advanced-search-input-field--composing': isComposing,
      }">
    <div class="v-input__control">
      <div
          ref="fieldElRef"
          class="v-field v-field--center-affix v-field--glow v-field--prepended v-field--appended v-field--no-label v-field--variant-filled v-theme--dark v-locale--is-ltr"
          :class="{
            'v-field--focused': isFocused,
            'v-field--dirty': !!displayValue,
            'v-field--disabled': disabled,
          }"
          @click="onFieldClick">
        <div class="v-field__overlay"></div>
        <div class="v-field__prepend-inner">
          <v-icon icon="mdi-magnify"/>
        </div>
        <div class="v-field__field" data-no-activator="">
          <!-- 输入框高亮衬底层 S -->
          <div class="advanced-search-input-backdrop" aria-hidden="true">
            <div
                ref="backdropInnerRef"
                class="advanced-search-input-backdrop-inner"
                :style="backdropTypography">
              <template v-for="(seg, index) in highlightSegments" :key="index">
                <u v-if="seg.isCondition" class="u">{{ seg.text }}</u>
                <span v-else>{{ seg.text }}</span>
              </template>
            </div>
          </div>
          <!-- 输入框高亮衬底层 E -->
          <input
              ref="inputElRef"
              class="v-field__input"
              type="text"
              size="1"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              spellcheck="false"
              :value="displayValue"
              :placeholder="placeholder"
              :disabled="disabled"
              @input="onInput"
              @focus="onFocus"
              @blur="onBlur"
              @keydown="onKeydown"
              @keyup="syncCursorPosition"
              @click="syncCursorPosition"
              @select="syncCursorPosition"
              @scroll.passive="syncBackdropScroll"
              @compositionstart="onCompositionStart"
              @compositionend="onCompositionEnd">
        </div>
        <div
            v-show="!!displayValue"
            class="v-field__clearable"
            @click.stop="clearValue">
          <v-icon icon="mdi-close-circle"/>
        </div>
        <div class="v-field__append-inner">
          <v-icon
              icon="mdi-menu-down"
              class="advanced-search-input-menu-toggle cursor-pointer"
              :class="{'advanced-search-input-menu-toggle--open': isMenuOpen}"
              :title="t('search.conditions')"
              @mousedown.prevent
              @click.stop="toggleManualMenu"/>
        </div>
        <div class="v-field__outline"></div>
      </div>
    </div>

    <!-- 高级查询字段 / 运算符分步预选下拉 S -->
    <v-menu
        ref="menuRef"
        class="drawer-overlay-menu"
        :model-value="isMenuOpen"
        :activator="fieldElRef"
        location="bottom start"
        :offset="4"
        :close-on-content-click="false"
        :open-on-focus="false"
        :open-on-hover="false"
        :open-on-click="false"
        :z-index="2480"
        :width="menuWidth"
        :min-width="Math.min(menuWidth, 300)"
        transition="fade-transition"
        @update:model-value="onMenuModelUpdate">
      <v-card ref="menuCardRef" bg-surface border rounded="lg" elevation="8" class="advanced-search-input-suggestion-card overflow-hidden" @mousedown.prevent @focusin="onMenuCardFocusIn">
        <div class="px-4 pt-2 pb-1 d-flex align-center justify-space-between text-caption text-medium-emphasis">
          <span class="d-flex align-center ga-2">
            <span>{{ isOperatorMenu ? t('search.menuTitles.operator') : t('search.menuTitles.field') }}</span>
            <v-chip
                v-if="isOperatorMenu && activeFieldKey"
                size="x-small"
                color="amber"
                variant="tonal"
                density="compact">{{ activeFieldKey }}</v-chip>
          </span>
          <v-icon size="14" :icon="isOperatorMenu ? 'mdi-calculator-variant-outline' : 'mdi-code-brackets'"/>
        </div>
        <div class="advanced-search-input-suggestion-list">
          <!-- 字段预选 S -->
          <v-list v-if="!isOperatorMenu" density="compact" class="py-1 bg-transparent">
            <v-list-item
                v-for="(field, idx) in fieldSuggestions"
                :key="field.key"
                :active="idx === activeSuggestionIndex"
                color="amber"
                rounded="lg"
                class="advanced-search-input-option-item mx-1"
                @mousedown.prevent
                @mouseenter="activeSuggestionIndex = idx"
                @click="applyFieldSuggestion(field)">
              <div class="d-flex align-center justify-space-between ga-4">
                <span class="font-weight-bold text-amber text-subtitle-1">{{ field.key }}</span>
                <span class="text-caption opacity-70">{{ t('search.filters.' + field.key) }}</span>
              </div>
              <div class="d-flex align-center justify-space-between ga-4 text-caption mt-1">
                <span class="text-medium-emphasis advanced-search-input-option-desc">{{ t('search.fieldDescriptions.' + field.key) }}</span>
                <u class="u advanced-search-input-option-example text-body-2 flex-shrink-0">{{ field.key }}:{{ field.example }}</u>
              </div>
            </v-list-item>
          </v-list>
          <!-- 字段预选 E -->

          <!-- 符号预选 S -->
          <v-list v-else density="compact" class="py-1 bg-transparent">
            <v-list-item
                v-for="(option, idx) in operatorSuggestions"
                :key="option.operator"
                :active="idx === activeSuggestionIndex"
                color="amber"
                rounded="lg"
                class="advanced-search-input-option-item mx-1"
                @mousedown.prevent
                @mouseenter="activeSuggestionIndex = idx"
                @click="applyOperatorSuggestion(option)">
              <div class="d-flex align-center justify-space-between ga-4">
                <div class="d-flex align-center ga-2">
                  <span class="font-weight-bold text-amber text-subtitle-1">{{ option.operator }}</span>
                  <v-chip
                      v-if="option.operator === ':'"
                      size="x-small"
                      color="amber"
                      variant="tonal"
                      density="compact">{{ t('search.menuTitles.defaultBadge') }}</v-chip>
                </div>
                <span class="text-caption opacity-70">{{ option.title }}</span>
              </div>
              <div class="d-flex align-center justify-space-between ga-4 text-caption mt-1">
                <span class="text-medium-emphasis advanced-search-input-option-desc">{{ option.description }}</span>
                <u class="u advanced-search-input-option-example text-body-2 flex-shrink-0">{{ option.example }}</u>
              </div>
            </v-list-item>
          </v-list>
          <!-- 符号预选 E -->

          <div v-if="suggestionCount === 0" class="px-4 py-3 text-caption text-medium-emphasis text-center">
            {{ t('search.menuNoMatch') }}
          </div>
        </div>
        <v-divider></v-divider>
        <div class="px-4 py-2 text-caption text-medium-emphasis advanced-search-input-menu-hint">
          <template v-if="isMobilePlatform">
            <span class="advanced-search-input-menu-hint-item">
              <v-icon size="14">mdi-gesture-tap</v-icon>
              {{ isOperatorMenu ? t('search.menuHints.tapOperator') : t('search.menuHints.tapField') }}
            </span>
          </template>
          <template v-else>
            <template v-for="(hint, idx) in desktopHintItems" :key="hint.id">
              <span v-if="idx > 0" class="advanced-search-input-menu-hint-sep">·</span>
              <span class="advanced-search-input-menu-hint-item">
                <kbd v-for="key in hint.keys" :key="key" class="advanced-search-input-menu-key">{{ key }}</kbd>
                <span>{{ hint.label }}</span>
              </span>
            </template>
          </template>
        </div>
      </v-card>
    </v-menu>
    <!-- 高级查询字段 / 运算符分步预选下拉 E -->
  </div>
</template>

<style scoped lang="less">
.advanced-search-input {
  &-field {
    input.v-field__input {
      position: relative;
      z-index: 1;
      color: transparent;
      caret-color: rgb(var(--v-theme-on-surface));
      background-color: transparent;
      opacity: 1;
    }

    input.v-field__input::placeholder {
      color: rgb(var(--v-theme-on-surface));
      opacity: var(--v-disabled-opacity, 0.38);
    }

    input.v-field__input::selection {
      background-color: rgba(var(--v-theme-primary), 0.35);
      color: transparent;
    }

    &--composing {
      input.v-field__input {
        color: rgb(var(--v-theme-on-surface));
      }

      .advanced-search-input-backdrop-inner {
        opacity: 0;
      }
    }
  }

  &-backdrop {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    user-select: none;

    &-inner {
      white-space: pre;
      width: max-content;
      min-width: 100%;
      box-sizing: border-box;
      color: rgb(var(--v-theme-on-surface));
      opacity: var(--v-high-emphasis-opacity, 0.87);

      u.u {
        color: inherit;
      }
    }
  }

  &-menu-toggle {
    transition: transform 0.2s ease;

    &--open {
      transform: rotate(180deg);
      opacity: 1 !important;
    }
  }

  &-suggestion-list {
    max-height: 420px;
    overflow-y: auto;
  }

  &-option-item {
    min-height: 0 !important;
  }

  &-option-desc {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &-menu-hint {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;

    &-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    &-sep {
      opacity: 0.4;
    }
  }

  &-menu-key {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 4px;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.25);
    border-bottom-width: 2px;
    background: rgba(var(--v-theme-on-surface), 0.08);
    font-family: inherit;
    font-size: 11px;
    line-height: 1;
    color: rgb(var(--v-theme-on-surface));
    opacity: 0.85;
  }
}
</style>
