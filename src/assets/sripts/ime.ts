/**
 * 判断键盘事件是否处于输入法候选词组合阶段，同时检查 keyCode 229 以兼容 Safari 事件时序
 *
 * @param event 键盘或通用事件对象
 */
export function isImeComposing(event?: KeyboardEvent | Event | null): boolean {
  if (!event) return false;
  const ke = event as KeyboardEvent;
  return Boolean(ke.isComposing || ke.keyCode === 229);
}
