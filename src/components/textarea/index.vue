<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, provide, Ref, ref, watch} from 'vue'
import {Editor, EditorContent, EditorOptions, Extension} from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import {ItemNode as ItemWidget} from './item/index'
import {ShipNode as ShipWidget} from './ship/index'
import {EmoteNode as EmoteWidget} from './emote/index'
import {UltimateNode as UltimatesWidget} from './ultimate/index'
import {MasteryNode as MasteryWidget} from './mastery/index'
import {ModNode as ModWidget} from './mod/index'
import {LinkNode as LinkWidget} from './link/index'
import {ImgNode as ImgWidget} from './img/index'
import {VideoNode as VideoWidget} from './video/index'
import {LangNode as LangWidget} from './lang/index'
import {MaterialNode as MaterialWidget} from './material/index'
import {CosmeticNode as CosmeticWidget} from './cosmetic/index'
import {SetNode as SetWidget} from './set/index'
import {TreasureMapNode as TreasureMapWidget} from './treasureMap/index'
import {CommoditieNode as CommoditieWidget} from './commoditie/index'
import {MapLocationNode as MapLocationWidget} from './mapLocation/index'
import {NpcNode as NpcWidget} from './npc/index'
import {EnemyNode as EnemyWidget} from './enemy/index'
import {QuestNode as QuestWidget} from './quest/index'

import ShipView from '../ShipView.vue'
import ItemView from '../ItemView.vue'
import EmoteView from '../EmoteView.vue'
import UltimateView from "../UltimateView.vue";
import ModView from "../ModView.vue"
import {useI18n} from "vue-i18n";
import LinkView from "@/components/LinkView.vue";
import ImgView from "@/components/ImgView.vue";
import VideoView from "@/components/VideoView.vue";
import languagesConfig from '@/config/languages';
import FullItemRightClickMenu from "@/components/FullItemRightClickMenu.vue";
import type {ToolbarItem} from '@/assets/types/Ui';
import AffixContainerView from "@/components/AffixContainerView.vue";
import HorizontalScrollList from '../HorizontalScrollList.vue'

const props = defineProps({
  index: {
    type: Number,
    default: null
  },
  maxlength: {
    type: Number,
    default: 5000
  },
  minHeight: {
    type: String,
    default: '80px'
  },
  maxHeight: {
    type: String,
    default: null
  },
  height: {
    type: String,
    default: '200px'
  },
  readonly: {
    type: Boolean,
    default: false
  },
  toolbarAffix: {
    type: Boolean,
    default: false
  },
  // 是否在工具栏右侧显示全屏编辑按钮，评论与回复场景可关闭
  fullscreen: {
    type: Boolean,
    default: true
  },
  forceShowAllLang: {
    type: Boolean,
    default: false
  },
  locale: {
    type: String,
    default: null
  },
  placeholder: {
    type: String,
    default: ''
  },
  disabled: {
    type: Boolean,
    default: false
  },
  value: {
    type: String,
    default: ''
  },
  modelValue: {
    type: String,
    default: ''
  },
  toolbar: {
    type: Array as () => Array<string | ToolbarItem>,
    default: () => ['bold', 'underline', 'link', 'img', 'video', 'emote', 'item', 'ship', 'mod', 'ultimate', 'mastery', 'mapLocation', 'npc', 'enemy', 'quest', 'lang']
  },
  textization: {
    type: Array as () => string[],
    default: () => []
  }
})

const emit = defineEmits([
      'update:modelValue',
      'focused', 'ready', 'blur'
    ]),
    {t, locale: i18nLocale} = useI18n(),

    // 当前生效语言（优先使用指定的 props.locale，否则取全局 i18n 语言）
    effectiveLocale = computed(() => {
      return props.locale || i18nLocale.value || 'zh-CN';
    }),

    tiptap: Ref<any> = ref<any>(null),
    isOpenEmoji = ref(false),
    isOpenMod = ref(false),
    isOpenUltimate = ref(false),
    isOpenLink = ref(false),
    isOpenImg = ref(false),
    isOpenVideo = ref(false),
    isOpenLang = ref(false),
    isLangActive = ref(false),
    activeLang = ref<string | null>(null),
    isBoldActive = ref(false),
    isUnderlineActive = ref(false),
    isFullscreen = ref(false),
    isOpenShip = ref(false),
    isOpenItem = ref(false),

    // 编辑器微件状态
    editorContent = ref(props.modelValue),
    linkWidget = ref<any>(null),
    imgWidget = ref<any>(null),
    videoWidget = ref<any>(null),
    emoteWidget = ref<any>(null),
    shipWidget = ref<any>(null),
    itemWidget = ref<any>(null),
    modWidget = ref<any>(null),
    ultimateWidget = ref<any>(null),
    currentItemCategory = ref('item')

const
    tiptapTextEditor = ref<HTMLElement | null>(null),
    editor = computed(() => tiptap.value),
    toolbarAs = computed(() => {
      return flatMap(props.toolbar, item => {
        if (typeof item === 'string') return item
        return item.map((obj: ToolbarItem) => obj.list || obj || '')
      })
    })

watch(() => [props.placeholder, props.readonly, props.disabled], () => {
  if (tiptap.value && !tiptap.value.isDestroyed) {
    tiptap.value.setEditable(!props.readonly && !props.disabled);
    if (tiptap.value.view) {
      const {state, view} = tiptap.value;
      view.dispatch(state.tr);
    }
  }
})

watch(() => props.value, (value) => {
  if (value) {
    editorContent.value = value
    tiptap.value?.commands.setContent(value, false)
  }
})

watch(() => props.modelValue, (newVal) => {
  if (newVal !== editorContent.value) {
    editorContent.value = newVal
    if (tiptap.value?.getHTML() !== newVal) {
      tiptap.value?.commands.setContent(newVal, false)
    }
  }
})

onMounted(() => {
  onInitEdit()
  window.addEventListener('keydown', handleFullscreenKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleFullscreenKeydown)
  document.body.style.overflow = ''
  tiptap.value?.destroy()
})

const MaxLength = Extension.create({
  addKeyboardShortcuts() {
    return {
      Enter: ({editor}) => {
        if (editor.getText().length >= props.maxlength) {
          // 阻止换行
          return true;
        }
        return false;
      },
    };
  },
  addCommands() {
    return {
      enforceMaxLength: () => ({commands}: any) => {
        const html = this.editor.getHTML()
        if (html.length > props.maxlength) {
          return commands.setContent(html.slice(0, props.maxlength - 3))
        }
        return true;
      },
    } as any;
  },
  onUpdate() {
    (this.editor.commands as any).enforceMaxLength()
  },
})

const flatMap = (array: any[], callback: (item: any) => any) => {
  return array.reduce((acc: any[], item: any) => {
    const result = callback(item)
    return acc.concat(Array.isArray(result) ? result : [result])
  }, [])
}

const editingLinkCallback = ref<((href: string, text: string) => void) | null>(null)
const editingImgCallback = ref<((src: string) => void) | null>(null)
const editingVideoCallback = ref<((src: string) => void) | null>(null)
const linkInsertRange = ref<{ from: number; to: number } | null>(null)
const isEditable = computed(() => !props.readonly && !props.disabled)

provide('isEditable', isEditable)

// 向子组件（NodeView）注入打开编辑弹窗的方法
provide('openLinkEditor', (href: string, text: string, updateFn: (href: string, text: string) => void) => {
  if (props.disabled || props.readonly) return
  editingLinkCallback.value = updateFn
  isOpenLink.value = true
  linkWidget.value?.openPanel(href, text)
})

provide('openImgEditor', (src: string, updateFn: (src: string) => void) => {
  if (props.disabled || props.readonly) return
  editingImgCallback.value = updateFn
  isOpenImg.value = true
  imgWidget.value?.openPanel(src)
})

provide('openVideoEditor', (src: string, updateFn: (src: string) => void) => {
  if (props.disabled || props.readonly) return
  editingVideoCallback.value = updateFn
  isOpenVideo.value = true
  videoWidget.value?.openPanel(src)
})

const onBold = () => {
  if (props.disabled || props.readonly) return
  editor.value?.chain().focus().toggleBold().run()
}

const onUnderline = () => {
  if (props.disabled || props.readonly) return
  editor.value?.chain().focus().toggleUnderline().run()
}

const toggleFullscreen = () => {
  if (props.disabled || props.readonly) return
  isFullscreen.value = !isFullscreen.value
}

const handleFullscreenKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isFullscreen.value) {
    isFullscreen.value = false
  }
}

// 全屏时锁定页面滚动，退出时恢复
watch(isFullscreen, (val) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = val ? 'hidden' : ''
})

// 外部关闭全屏能力时立即退出，避免残留全屏容器
watch(() => props.fullscreen, (val) => {
  if (!val) isFullscreen.value = false
})

const onLink = () => {
  if (props.disabled || props.readonly) return
  editingLinkCallback.value = null

  // 获取当前编辑器的选中文本，并在插入时预填入链接展示文字
  let selectedText = ''
  if (editor.value) {
    const {from, to} = editor.value.state.selection
    if (from !== to) {
      selectedText = editor.value.state.doc.textBetween(from, to, ' ')
    }
    linkInsertRange.value = from !== to ? {from, to} : null
  } else {
    linkInsertRange.value = null
  }

  isOpenLink.value = true
  linkWidget.value?.openPanel('', selectedText)
}

const onImg = () => {
  if (props.disabled || props.readonly) return
  editingImgCallback.value = null
  isOpenImg.value = true
  imgWidget.value?.openPanel()
}

const onVideo = () => {
  if (props.disabled || props.readonly) return
  editingVideoCallback.value = null
  isOpenVideo.value = true
  videoWidget.value?.openPanel()
}

const onEmote = () => {
  if (props.disabled || props.readonly) return
  if (emoteWidget.value) {
    emoteWidget.value.openPanel()
    isOpenEmoji.value = true
  }
}

const onShip = () => {
  if (props.disabled || props.readonly) return
  if (shipWidget.value) {
    shipWidget.value.openPanel()
    isOpenShip.value = true
  }
}

/**
 * 触发物品菜单选择（支持物品、材料、装饰品、装饰品集等）
 */
const onItem = (e: any) => {
  if (props.disabled || props.readonly) return
  if (itemWidget.value) {
    currentItemCategory.value = e.category || 'item'
    itemWidget.value.openPanel(e.tags, e.category)
    isOpenItem.value = true
  }
}

const onMod = () => {
  if (props.disabled || props.readonly) return
  if (modWidget.value) {
    modWidget.value.openPanel()
    isOpenMod.value = true
  }
}

const onUltimate = () => {
  if (props.disabled || props.readonly) return
  if (ultimateWidget.value) {
    ultimateWidget.value.openPanel()
    isOpenUltimate.value = true
  }
}

const onInsertLink = (href: string, text: string) => {
  if (editingLinkCallback.value) {
    editingLinkCallback.value(href, text)
    editingLinkCallback.value = null
  } else if (editor.value) {
    editor.value.commands.focus()
    if (linkInsertRange.value) {
      editor.value.commands.insertContentAt(linkInsertRange.value, {
        type: 'Link',
        attrs: {
          href,
          text: text || href,
        },
      })
    } else {
      editor.value.commands.insertLink(href, text)
    }
  }
  linkInsertRange.value = null
  isOpenLink.value = false
}

const onInsertImg = (src: string | string[]) => {
  if (editingImgCallback.value) {
    const singleSrc = Array.isArray(src) ? (src[0] || '') : src
    if (singleSrc) {
      editingImgCallback.value(singleSrc)
    }
    editingImgCallback.value = null
  } else if (editor.value) {
    editor.value.commands.focus()
    editor.value.commands.insertImg(src)
  }
  isOpenImg.value = false
}

const onInsertVideo = (src: string) => {
  if (editingVideoCallback.value) {
    editingVideoCallback.value(src)
    editingVideoCallback.value = null
  } else if (editor.value) {
    editor.value.commands.focus()
    editor.value.commands.insertVideo(src)
  }
  isOpenVideo.value = false
}

const onInsertItem = (id: string | any, data?: any) => {
  const actualId = (typeof id === 'object' && id !== null ? (id.id || id) : id) || data?.id || '';
  if (!actualId) return;

  editor.value?.commands.focus();

  // 根据不同的分类选择插入不同的节点
  if (currentItemCategory.value === 'ship') {
    editor.value?.commands.insertShip({id: actualId})
  } else if (currentItemCategory.value === 'material') {
    editor.value?.commands.insertMaterial({id: actualId})
  } else if (currentItemCategory.value === 'cosmetic') {
    editor.value?.commands.insertCosmetic({id: actualId})
  } else if (currentItemCategory.value === 'set') {
    editor.value?.commands.insertSet({id: actualId})
  } else if (currentItemCategory.value === 'ultimate') {
    editor.value?.commands.insertUltimate({id: actualId})
  } else if (currentItemCategory.value === 'mastery') {
    editor.value?.commands.insertMastery({id: actualId})
  } else if (currentItemCategory.value === 'modification') {
    editor.value?.commands.insertMod({id: actualId})
  } else if (currentItemCategory.value === 'treasureMap') {
    editor.value?.commands.insertTreasureMap({id: actualId})
  } else if (currentItemCategory.value === 'commoditie') {
    editor.value?.commands.insertCommoditie({id: actualId})
  } else if (currentItemCategory.value === 'mapLocation') {
    editor.value?.commands.insertMapLocation({id: actualId})
  } else if (currentItemCategory.value === 'npc') {
    editor.value?.commands.insertNpc({id: actualId})
  } else if (currentItemCategory.value === 'enemy') {
    editor.value?.commands.insertEnemy({id: actualId})
  } else if (currentItemCategory.value === 'quest') {
    editor.value?.commands.insertQuest({id: actualId})
  } else {
    // 默认按照物品(item)插入
    editor.value?.commands.insertItem({id: actualId})
  }
  isOpenItem.value = false
}

const onInsertShip = (id: string | any, data?: any) => {
  const actualId = (typeof id === 'object' && id !== null ? (id.id || id) : id) || data?.id || '';
  if (!actualId) return;
  editor.value?.commands.focus();
  editor.value?.commands.insertShip({id: actualId})
  isOpenShip.value = false
}

const onInsertEmote = (type: string, val: { name: string }) => {
  editor.value?.commands.insertEmote({id: `${type}|${val.name}`})
  isOpenEmoji.value = false
}

const onInsertUltimate = (id: string | any, data?: any) => {
  const actualId = (typeof id === 'object' && id !== null ? (id.id || id) : id) || data?.id || '';
  if (!actualId) return;
  editor.value?.commands.focus();
  editor.value?.commands.insertUltimate({id: actualId})
  isOpenUltimate.value = false
}

const onInsertMod = (id: string | any, data?: any) => {
  const actualId = (typeof id === 'object' && id !== null ? (id.id || id) : id) || data?.id || '';
  if (!actualId) return;
  editor.value?.commands.focus();
  editor.value?.commands.insertMod({id: actualId})
  isOpenMod.value = false
}

const onInsertLang = (lang: string) => {
  if (props.disabled) return
  editor.value?.commands.insertLang({lang})
  isOpenLang.value = false
}

const onEditorChange = (data: string) => {
  if (props.disabled && !data) return

  emit('update:modelValue', data)
}

const buildActiveExtensions = () => {
  const allowAllForReadonly = Boolean(props.readonly);
  const tools = new Set(toolbarAs.value);
  const hasItemMenu = tools.has('item');
  const allowBold = allowAllForReadonly || tools.has('bold');
  const allowUnderline = allowAllForReadonly || tools.has('underline');

  const list: any[] = [
    StarterKit.configure({
      horizontalRule: false,
      codeBlock: false,
      heading: false,
      paragraph: {},
      link: false,
      bold: allowBold ? {} : false,
      underline: allowUnderline ? {HTMLAttributes: {class: 'u'}} : false,
    }),
    Placeholder.configure({
      placeholder: () => {
        if (props.readonly) return ''
        return props.placeholder || ''
      },
      showOnlyWhenEditable: false,
      showOnlyCurrent: false,
    }),
    MaxLength,
  ];

  if (allowAllForReadonly || tools.has('link')) list.push(LinkWidget);
  if (allowAllForReadonly || tools.has('img')) list.push(ImgWidget);
  if (allowAllForReadonly || tools.has('video')) list.push(VideoWidget);
  if (allowAllForReadonly || tools.has('emote')) list.push(EmoteWidget);
  if (allowAllForReadonly || tools.has('lang')) list.push(LangWidget);
  if (allowAllForReadonly || hasItemMenu) list.push(ItemWidget);
  if (allowAllForReadonly || hasItemMenu || tools.has('material')) list.push(MaterialWidget);
  if (allowAllForReadonly || hasItemMenu || tools.has('cosmetic')) list.push(CosmeticWidget);
  if (allowAllForReadonly || hasItemMenu || tools.has('set')) list.push(SetWidget);
  if (allowAllForReadonly || tools.has('ship')) list.push(ShipWidget);
  if (allowAllForReadonly || tools.has('ultimate')) list.push(UltimatesWidget);
  if (allowAllForReadonly || tools.has('mastery')) list.push(MasteryWidget);
  if (allowAllForReadonly || tools.has('mod')) list.push(ModWidget);
  if (allowAllForReadonly || tools.has('treasureMap')) list.push(TreasureMapWidget);
  if (allowAllForReadonly || tools.has('commoditie')) list.push(CommoditieWidget);
  if (allowAllForReadonly || tools.has('mapLocation')) list.push(MapLocationWidget);
  if (allowAllForReadonly || tools.has('npc')) list.push(NpcWidget);
  if (allowAllForReadonly || tools.has('enemy')) list.push(EnemyWidget);
  if (allowAllForReadonly || tools.has('quest')) list.push(QuestWidget);

  return list;
}

const visibleItemCategories = computed(() => {
  const tools = new Set(toolbarAs.value);
  const categories: Array<string | null> = [];
  if (tools.has('ship')) categories.push('ship');
  if (tools.has('item')) {
    categories.push('item', 'material', 'cosmetic', 'set');
  } else {
    if (tools.has('material')) categories.push('material');
    if (tools.has('cosmetic')) categories.push('cosmetic');
    if (tools.has('set')) categories.push('set');
  }
  if (tools.has('commoditie')) categories.push('commoditie');
  if (tools.has('treasureMap')) categories.push('treasureMap');
  if (tools.has('mapLocation')) categories.push('mapLocation');
  if (tools.has('npc')) categories.push('npc');
  if (tools.has('enemy')) categories.push('enemy');
  if (tools.has('quest')) categories.push('quest');
  if (tools.has('ultimate')) categories.push('ultimate');
  if (tools.has('mastery')) categories.push('mastery');
  if (tools.has('mod')) categories.push('modification');
  return categories;
})

const onInitEdit = () => {
  tiptap.value = new Editor({
    content: editorContent.value || props.value,
    parseOptions: {
      preserveWhitespace: 'full',
    },
    editable: !props.readonly && !props.disabled,
    enablePasteRules: ['code'],
    injectCSS: false,
    editorProps: {},
    extensions: buildActiveExtensions(),
    onCreate({editor}) {
      (editor.options as any).keyboardShortcuts = {}
      emit('ready', editor)
    },
    onBlur({editor}) {
      emit('blur', editor.isEmpty ? '' : editor.getHTML())
    },
    onFocus({editor}) {
      emit('focused', editor.isEmpty ? '' : editor.getHTML())
    },
    onSelectionUpdate({editor}) {
      isLangActive.value = editor.isActive('Lang')
      activeLang.value = isLangActive.value ? (editor.getAttributes('Lang')?.lang || null) : null
      isBoldActive.value = editor.isActive('bold')
      isUnderlineActive.value = editor.isActive('underline')
    },
    onUpdate({editor}) {
      isLangActive.value = editor.isActive('Lang')
      activeLang.value = isLangActive.value ? (editor.getAttributes('Lang')?.lang || null) : null
      isBoldActive.value = editor.isActive('bold')
      isUnderlineActive.value = editor.isActive('underline')
      // const html = editor.getHTML(
      // if (html.length > props.maxlength) {
      //  // 撤销最后一步操作
      //  editor.commands.undo(
      //  // 截断 HTML
      //  const truncatedHTML = html.slice(0, props.maxlength
      //  editor.commands.setContent(truncatedHTML
      // }

      onEditorChange(editor.isEmpty ? '' : editor.getHTML())
    }
  } as Partial<EditorOptions>)
  tiptap.value.options.keyboardShortcuts = {}
}

/**
 * 读取当前编辑器内容
 * 编辑器尚未初始化时回落到传入的 modelValue / value
 */
const getHtml = (): string => {
  return String(tiptap.value?.getHTML?.() ?? props.modelValue ?? props.value ?? '')
}

/**
 * 序列化单个节点为纯文本或 Markdown
 * @param node 待序列化节点
 * @param options media 为真时把链接、图片、视频转成带地址的文本，md 为真时输出 Markdown
 */
const serializeNode = (node: any, options: { media: boolean; md: boolean }): string => {
  if (!node) return ''
  // 文本节点
  if (node.nodeType === 3) {
    return String(node.textContent || '').replace(/\u00a0/g, ' ')
  }
  if (node.nodeType !== 1) return ''

  const el = node as HTMLElement
  const tag = (el.tagName || '').toLowerCase()
  const children = (): string => Array.from(el.childNodes || [])
      .map((child: any) => serializeNode(child, options))
      .join('')

  if (tag === 'br') return '\n'
  if (tag === 'p') return `${children()}\n\n`
  if (tag === 'div') return `${children()}\n`
  if (tag === 'strong' || tag === 'b') return options.md ? `**${children()}**` : children()
  if (tag === 'em' || tag === 'i') return options.md ? `*${children()}*` : children()
  if (tag === 'code') return options.md ? `\`${children()}\`` : children()
  if (tag === 's' || tag === 'del') return options.md ? `~~${children()}~~` : children()
  if (tag === 'blockquote') {
    const inner = children().trim()
    return inner.split('\n').map(line => `> ${line}`).join('\n') + '\n'
  }
  if (tag === 'ul' || tag === 'ol') {
    const items = Array.from(el.children || [])
    const rendered = items.map((item: any, index: number) => {
      const text = serializeNode(item, options).trim().replace(/\n+/g, ' ')
      return tag === 'ol' ? `${index + 1}. ${text}` : `- ${text}`
    })
    return rendered.join('\n') + '\n'
  }
  if (tag === 'li') return children()
  if (tag === 'a') {
    const href = el.getAttribute('href') || ''
    const text = children().trim() || href
    if (options.md) return href ? `[${text}](${href})` : text
    if (options.media && href && href !== text) return `${text}(${href})`
    return text
  }
  if (tag === 'img') {
    if (!options.media) return ''
    const src = el.getAttribute('src') || ''
    return options.md ? `![图片](${src})` : `[图片](${src})`
  }
  if (tag === 'video') {
    if (!options.media) return ''
    const src = el.getAttribute('src') || ''
    return `[视频](${src})`
  }
  return children()
}

/**
 * 把 HTML 解析为文档对象，非浏览器环境下返回空
 * @param html HTML 字符串
 */
const parseHtmlDocument = (html: string): any => {
  if (typeof window === 'undefined' || typeof (window as any).DOMParser === 'undefined') return null
  try {
    return new (window as any).DOMParser().parseFromString(html, 'text/html')
  } catch {
    return null
  }
}

/**
 * 整理序列化结果的空白与空行
 * @param text 原始文本
 */
const normalizeText = (text: string): string => {
  return String(text || '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
}

/**
 * 读取纯文本内容
 * @param isMediaConversionText 是否把插入的链接、图片、视频转换为带地址的文本
 */
const getText = (isMediaConversionText: boolean = false): string => {
  const html = getHtml()
  if (!html) return ''
  const doc = parseHtmlDocument(html)
  if (!doc) {
    return normalizeText(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))
  }
  return normalizeText(serializeNode(doc.body, {media: Boolean(isMediaConversionText), md: false}))
}

/**
 * 读取 Markdown 内容
 */
const getMd = (): string => {
  const html = getHtml()
  if (!html) return ''
  const doc = parseHtmlDocument(html)
  if (!doc) {
    return normalizeText(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
  }
  return normalizeText(serializeNode(doc.body, {media: true, md: true}))
}

defineExpose({
  getHtml,
  getText,
  getMd
})

defineOptions({
  name: 'Textarea'
})
</script>

<template>
  <div v-if="tiptap"
       class="textarea-wrapper container html-widget-box bg-transparent"
       :class="{
         'force-show-all-lang': forceShowAllLang,
         'is-textized': textization && textization.length > 0,
         'textarea-disabled': props.disabled,
         'readonly': props.readonly,
         'is-fullscreen': isFullscreen
       }"
       :data-locale="effectiveLocale">
    <AffixContainerView v-if="!props.readonly"
                        :class="{
                          'opacity-40 pointer-events-none': props.disabled,
                        }"
                        :disabled="!props.toolbarAffix"
                        :offset-top="3"
                        :offset-bottom="3">
      <template v-slot:default="{isAffix}">
        <v-card class="control-group editor-toolbar"
                :rounded="isAffix ? 'lg' : ''"
                :variant="isAffix ? 'flat' : 'text'"
                :style="{'margin': isAffix ? '0 5px' : '0'}"
                :class="{
                  'mb-0': !isAffix,
                  'py-1 px-2 elevation-24':isAffix
                }">
          <div class="editor-toolbar-layout">
            <HorizontalScrollList class="editor-toolbar-scroll" :is-indicator="false">
              <div class="bg-transparent d-flex ga-2">
                  <v-icon-btn
                      class="btn"
                      density="compact"
                      elevation="0"
                      @click="onBold"
                      :color="isBoldActive ? 'amber' : undefined"
                      :disabled="props.disabled"
                      v-if="toolbarAs.indexOf('bold') >= 0">
                    <v-icon icon="mdi-format-bold"></v-icon>
                  </v-icon-btn>
                  <v-icon-btn
                      class="btn"
                      density="compact"
                      elevation="0"
                      @click="onUnderline"
                      :color="isUnderlineActive ? 'amber' : undefined"
                      :disabled="props.disabled"
                      v-if="toolbarAs.indexOf('underline') >= 0">
                    <v-icon icon="mdi-format-underline"></v-icon>
                  </v-icon-btn>
                  <v-icon-btn
                      class="btn"
                      density="compact"
                      elevation="0"
                      @click="onLink"
                      :disabled="props.disabled || isOpenLink"
                      v-if="toolbarAs.indexOf('link') >= 0">
                    <v-icon icon="mdi-link"></v-icon>
                  </v-icon-btn>
                  <v-icon-btn
                      class="btn"
                      density="compact"
                      elevation="0"
                      @click="onImg"
                      :disabled="props.disabled || isOpenImg"
                      v-if="toolbarAs.indexOf('img') >= 0">
                    <v-icon icon="mdi-image-outline"></v-icon>
                  </v-icon-btn>
                  <v-icon-btn
                      class="btn"
                      density="compact"
                      elevation="0"
                      @click="onVideo"
                      :disabled="props.disabled || isOpenVideo"
                      v-if="toolbarAs.indexOf('video') >= 0">
                    <v-icon icon="mdi-video-outline"></v-icon>
                  </v-icon-btn>

                  <v-icon-btn
                      class="btn"
                      density="compact"
                      elevation="0"
                      @click="onEmote"
                      :disabled="props.disabled || isOpenEmoji"
                      v-if="toolbarAs.indexOf('emote') >= 0">
                    <v-icon icon="mdi-emoticon-happy-outline"></v-icon>
                  </v-icon-btn>

                  <FullItemRightClickMenu
                      :disabled="props.disabled"
                      :visible-categories="visibleItemCategories"
                      @clickMenuItem="(e) => onItem(e)">
                    <template v-slot>
                      <v-icon-btn
                          class="btn"
                          density="compact"
                          elevation="0"
                          :disabled="props.disabled || isOpenItem"
                          v-if="visibleItemCategories.length > 0">
                        <v-icon icon="mdi-cube-outline"></v-icon>
                      </v-icon-btn>
                    </template>
                  </FullItemRightClickMenu>

                  <v-menu location="bottom right"
                          :disabled="props.disabled"
                          v-if="toolbarAs.indexOf('lang') >= 0">
                    <template v-slot:activator="{ props: langMenuProps }">
                      <v-icon-btn
                          class="btn"
                          density="compact"
                          elevation="0"
                          v-bind="langMenuProps"
                          :color="isLangActive ? 'amber' : undefined"
                          :disabled="props.disabled || isOpenLang"
                          :v-tooltip="t('basic.language')">
                        <v-icon icon="mdi-translate"></v-icon>
                      </v-icon-btn>
                    </template>

                    <v-list min-width="150" border class="pa-2" rounded="lg">
                      <v-list-item
                          link
                          rounded="lg"
                          v-for="l in languagesConfig.child"
                          :key="l.value"
                          :active="activeLang === l.value"
                          :color="activeLang === l.value ? 'amber' : undefined"
                          @click="onInsertLang(l.value)">
                        <v-list-item-title>{{ l.label }}</v-list-item-title>
                        <template v-slot:append v-if="activeLang === l.value">
                          <v-icon icon="mdi-check" size="16"></v-icon>
                        </template>
                      </v-list-item>
                    </v-list>
                  </v-menu>
                </div>
            </HorizontalScrollList>

            <v-icon-btn
                v-if="props.fullscreen"
                class="btn editor-toolbar-fullscreen"
                density="compact"
                elevation="0"
                @click="toggleFullscreen"
                :disabled="props.disabled"
                :aria-label="isFullscreen ? 'Exit fullscreen' : 'Fullscreen editor'">
              <v-icon :icon="isFullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"></v-icon>
            </v-icon-btn>
          </div>
        </v-card>
      </template>
    </AffixContainerView>

    <slot></slot>

    <v-card :border="!props.readonly" :variant="props.readonly ? 'text' : 'text'"
            class="editor-content-card"
            :class="{'my-2 px-3 py-2 bg-surface': !props.readonly}">
      <EditorContent
          class="editor html-widget-size-default timeline-description"
          ref="tiptapTextEditor"
          :style="`min-height:${minHeight};${maxHeight?`max-height:${maxHeight}`:''}`"
          :editor="tiptap"/>
    </v-card>

    <template v-if="!readonly">
      <LinkView ref="linkWidget" :editor="tiptap" @finish="onInsertLink" @close="() => { isOpenLink = false; editingLinkCallback = null; linkInsertRange = null; }"/>
      <ImgView ref="imgWidget" :editor="tiptap" :multiple="!editingImgCallback" :max-files="10" @finish="onInsertImg" @close="() => { isOpenImg = false; editingImgCallback = null; }"/>
      <VideoView ref="videoWidget" :editor="tiptap" @finish="onInsertVideo" @close="() => { isOpenVideo = false; editingVideoCallback = null; }"/>
      <ItemView ref="itemWidget" :editor="tiptap" @finish="onInsertItem" @close="() => isOpenItem = false"/>
      <ShipView ref="shipWidget" :editor="tiptap" @finish="onInsertShip" @close="() => isOpenShip = false"/>
      <UltimateView ref="ultimateWidget" :editor="tiptap" @finish="onInsertUltimate" @close="() => isOpenUltimate = false"/>
      <ModView ref="modWidget" :editor="tiptap" @finish="onInsertMod" @close="() => isOpenMod = false"/>
      <EmoteView ref="emoteWidget" :editor="tiptap" @finish="onInsertEmote" @close="() => isOpenEmoji = false"/>
    </template>
  </div>
</template>

<style lang="less">
// 多语言动态展示与自动回退（Fallback）控制：
// 动态支持所有常用国际化语言
// 使用 :has(div[data-lang="..."]) 判定：只有当富文本内确实包含该语言内容块时，才隐藏其他语言块
// 若富文本内没有对应语言块（如用户切换到其他语言，但内容仅有一种语言），则不触发隐藏，保证兜底可见避免空白
@languages-list: 'zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'es-ES', 'ru-RU', 'pt-BR', 'it-IT', 'th-TH', 'vi-VN';

each(@languages-list, {
  @loc: ~"@{value}";
  html[lang="@{loc}"] div.textarea-wrapper:not([data-locale]):has(div[data-lang="@{loc}"]) div[data-lang]:not([data-lang="@{loc}"]):not(.ProseMirror[contenteditable="true"] *):not(.force-show-all-lang *),
  div[data-locale="@{loc}"]:has(div[data-lang="@{loc}"]) div[data-lang]:not([data-lang="@{loc}"]):not(.ProseMirror[contenteditable="true"] *):not(.force-show-all-lang *) {
    display: none !important;
  }
});

.tiptap {
  font-family: "Ionicons", sans-serif;

  :first-child {
    margin-top: 0;
  }

  &:focus-visible {
    outline: none !important;
    border: none !important;
  }

  :first-child {
    margin-top: 0;
  }

  ul,
  ol {
    padding-left: 1.5em;
    margin: 0 1rem 1.25rem 0.4rem;

    ::marker {
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
      text-transform: none;
      text-indent: 0 !important;
      text-align: start !important;
      text-align-last: start !important;
    }

    li p {
      outline: none;
      margin-top: 0.1em;
      margin-bottom: 0.1em;
    }
  }

  p.is-editor-empty:first-child::before {
    white-space: break-spaces;
    color: var(--gray-4);
    content: attr(data-placeholder);
    float: left;
    height: 0;
    line-height: 1.5;
    pointer-events: none;
    opacity: .8;
  }

  p .ProseMirror-separator {
    display: none;
  }
}

.editor-toolbar-layout {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 4px 8px;
}

// 滚动列表占满剩余宽度，全屏按钮始终固定在右侧
.editor-toolbar-scroll {
  flex: 1 1 auto;
  min-width: 0;
}

.editor-toolbar-fullscreen {
  flex: 0 0 auto;
}

// 全屏编辑复用当前编辑器实例，只改布局，避免重复初始化 Tiptap
.textarea-wrapper.is-fullscreen {
  position: fixed;
  inset: 12px;
  z-index: 1900;
  display: flex;
  flex-direction: column;
  width: auto !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 12px;
  overflow: hidden;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);

  .affix-container-content {
    flex: 0 0 auto;
  }

  .editor-content-card {
    flex: 1 1 auto;
    min-height: 0;
    margin: 0 !important;
    display: flex;
    flex-direction: column;
    overflow: hidden;

    .editor {
      flex: 1 1 auto;
      min-height: 0 !important;
      max-height: none !important;
      overflow-y: auto;
    }
  }
}

@media (max-width: 600px) {
  .textarea-wrapper.is-fullscreen {
    inset: 0;
    padding: 8px;
    border-radius: 0;
  }
}

.textarea-wrapper.textarea-disabled {
  cursor: not-allowed;

  .editor {
    cursor: not-allowed;
    pointer-events: none;
    opacity: 0.6;

    .ProseMirror {
      cursor: not-allowed !important;
      user-select: none;
    }
  }

  .editor-toolbar {
    pointer-events: none;
    opacity: 0.4;
  }
}
</style>
