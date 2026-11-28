import type { Directive, DirectiveBinding } from 'vue';

interface SafeHtmlElement extends Element {
  /**
   * 异步净化序号，防止旧的异步净化结果覆盖后续更新的内容
   */
  __safeHtmlSeq__?: number;
}

// 缓存按需加载的 DOMPurify 实例 Promise，仅在不支持原生 Sanitizer API 的浏览器中下载
let domPurifyPromise: Promise<any> | null = null;

/**
 * 按需异步加载 DOMPurify 兜底库
 */
function loadDOMPurify(): Promise<any> {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

/**
 * 将不可信 HTML 字符串经过净化后安全挂载到目标元素
 * 优先调用原生 Element.prototype.setHTML，缺失时降级使用 DOMPurify
 *
 * @param el 目标 DOM 元素
 * @param rawHtml 待渲染的原始 HTML 文本
 */
async function applySafeHtml(el: SafeHtmlElement, rawHtml: string | null | undefined): Promise<void> {
  if (typeof window === 'undefined' || typeof Element === 'undefined') return;

  const seq = (el.__safeHtmlSeq__ ?? 0) + 1;
  el.__safeHtmlSeq__ = seq;

  const html = rawHtml == null ? '' : String(rawHtml);
  if (!html) {
    el.replaceChildren();
    return;
  }

  if ('setHTML' in Element.prototype && typeof (el as any).setHTML === 'function') {
    (el as any).setHTML(html);
    return;
  }

  const DOMPurify = await loadDOMPurify();
  if (el.__safeHtmlSeq__ !== seq) return;

  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
  });
}

/**
 * 安全 HTML 渲染指令 v-safe-html
 */
export const vSafeHtml: Directive<SafeHtmlElement, string | null | undefined> = {
  mounted(el: SafeHtmlElement, binding: DirectiveBinding<string | null | undefined>) {
    void applySafeHtml(el, binding.value);
  },
  updated(el: SafeHtmlElement, binding: DirectiveBinding<string | null | undefined>) {
    if (binding.value === binding.oldValue) return;
    void applySafeHtml(el, binding.value);
  },
  unmounted(el: SafeHtmlElement) {
    el.__safeHtmlSeq__ = (el.__safeHtmlSeq__ ?? 0) + 1;
  },
  getSSRProps() {
    return {};
  },
};

export default vSafeHtml;
