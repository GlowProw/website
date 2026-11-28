/**
 * 同步回退复制实现，仅在非安全上下文或剪贴板权限受阻时兜底调用
 * 使用固定定位隐藏文本域避免页面滚动跳动，并在结束后恢复原焦点
 *
 * @param text 待复制文本
 */
function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

/**
 * 将文本写入系统剪贴板，优先使用异步 Clipboard API，失败时降级至无跳动回退方案
 *
 * @param text 待复制文本
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text || typeof window === 'undefined') return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}
