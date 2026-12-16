import { computed, inject, onBeforeUnmount, provide, ref, watch, type ComputedRef, type Ref } from 'vue';
import type { Editor } from '@tiptap/core';
import { normalizeLang } from '@/config/languages';

/**
 * 在 Tiptap NodeView 中查找外层 Lang 区域节点的局部语言，并通过 provide('context-locale') 向下分发，
 * 覆盖内部所有图标、名称与悬浮详情卡片的展示语言。
 */
export function useTextareaLangContext(props: {
  editor?: Editor;
  getPos?: (() => number | undefined) | boolean;
}) {
  const parentLocale = inject<ComputedRef<string | undefined> | Ref<string | undefined> | string | undefined>(
    'context-locale',
    undefined
  );
  const blockLang = ref<string | undefined>(undefined);

  const resolveBlockLang = () => {
    const editor = props.editor;
    const getPos = props.getPos;
    if (!editor || typeof getPos !== 'function') {
      blockLang.value = undefined;
      return;
    }

    try {
      const pos = getPos();
      if (typeof pos !== 'number' || pos < 0 || pos > editor.state.doc.content.size) {
        blockLang.value = undefined;
        return;
      }

      const $pos = editor.state.doc.resolve(pos);
      for (let d = $pos.depth; d >= 0; d--) {
        const ancestor = $pos.node(d);
        if (ancestor.type.name === 'Lang' && ancestor.attrs?.lang) {
          blockLang.value = normalizeLang(String(ancestor.attrs.lang));
          return;
        }
      }
      blockLang.value = undefined;
    } catch {
      blockLang.value = undefined;
    }
  };

  resolveBlockLang();

  const onTransaction = () => {
    resolveBlockLang();
  };

  props.editor?.on('transaction', onTransaction);

  watch(() => props.editor, (nextEditor, prevEditor) => {
    prevEditor?.off('transaction', onTransaction);
    nextEditor?.on('transaction', onTransaction);
    resolveBlockLang();
  });

  onBeforeUnmount(() => {
    props.editor?.off('transaction', onTransaction);
  });

  const effectiveLocale = computed<string | undefined>(() => {
    if (blockLang.value) return blockLang.value;
    if (!parentLocale) return undefined;
    return typeof parentLocale === 'string' ? parentLocale : parentLocale.value;
  });

  provide('context-locale', effectiveLocale);

  return {
    blockLang,
    effectiveLocale,
  };
}
