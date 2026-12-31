<script setup lang="ts">
import {nodeViewProps, NodeViewWrapper} from "@tiptap/vue-3";
import {computed, inject, ref, type Ref} from "vue";
import {useI18n} from "vue-i18n";

import HtmlLink from "@/components/HtmlLink.vue";

const props = defineProps(nodeViewProps);
const {t} = useI18n();

const openLinkEditor = inject<(href: string, text: string, updateFn: (href: string, text: string) => void) => void>('openLinkEditor', undefined);
const injectedIsEditable = inject<Ref<boolean>>('isEditable', ref(true));
const isEditable = computed(() => Boolean(injectedIsEditable.value && props.editor?.isEditable));

/**
 * 编辑模式下拦截点击跳转，转为打开链接编辑弹窗
 */
const onClickLink = (event: MouseEvent) => {
  if (isEditable.value) {
    event.preventDefault();
    event.stopPropagation();
    openLinkEditor?.(
      props.node?.attrs?.href || '',
      props.node?.attrs?.text || '',
      (newHref: string, newText: string) => {
        props.updateAttributes({
          href: newHref,
          text: newText || newHref,
        });
      }
    );
  }
};
</script>

<template>
  <NodeViewWrapper ref="linkRoot" as="span" class="textarea-link-node" @click="onClickLink">
    <HtmlLink
        :is-open="!isEditable"
        :is-poptip="!isEditable"
        :text="props.node.attrs.text"
        :href="props.node.attrs.href"></HtmlLink>
  </NodeViewWrapper>
</template>

<style scoped lang="less">
.textarea-link-node {
  display: inline-block;
  cursor: pointer;
}
</style>
