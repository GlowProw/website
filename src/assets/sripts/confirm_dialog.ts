import { reactive } from 'vue';

export interface ConfirmDialogOptions {
  /**
   * 确认框标题，缺省时使用通用操作标题
   */
  title?: string;
  /**
   * 确认框提示正文
   */
  message: string;
  /**
   * 确认按钮文案
   */
  confirmText?: string;
  /**
   * 取消按钮文案
   */
  cancelText?: string;
  /**
   * 是否为破坏性操作
   */
  destructive?: boolean;
}

interface ConfirmDialogState extends ConfirmDialogOptions {
  /**
   * 当前弹窗是否处于打开状态
   */
  open: boolean;
}

// 全局单例确认框响应式状态
export const confirmDialogState = reactive<ConfirmDialogState>({
  open: false,
  title: undefined,
  message: '',
  confirmText: undefined,
  cancelText: undefined,
  destructive: true,
});

// 当前挂起的 Promise 结算回调
let pendingResolver: ((confirmed: boolean) => void) | null = null;

/**
 * 唤起非阻塞顶层模态确认框并返回用户选择结果
 *
 * @param optionsOrMessage 提示文案或完整配置项
 */
export function confirmDialog(optionsOrMessage: string | ConfirmDialogOptions): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  if (pendingResolver) {
    pendingResolver(false);
    pendingResolver = null;
  }

  const opts: ConfirmDialogOptions = typeof optionsOrMessage === 'string'
    ? { message: optionsOrMessage, destructive: true }
    : { destructive: true, ...optionsOrMessage };

  confirmDialogState.title = opts.title;
  confirmDialogState.message = opts.message;
  confirmDialogState.confirmText = opts.confirmText;
  confirmDialogState.cancelText = opts.cancelText;
  confirmDialogState.destructive = opts.destructive ?? true;
  confirmDialogState.open = true;

  const { promise, resolve } = Promise.withResolvers<boolean>();
  pendingResolver = resolve;
  return promise;
}

/**
 * 结算当前确认框状态并唤醒调用方
 *
 * @param confirmed 用户是否点击确认
 */
export function resolveConfirmDialog(confirmed: boolean): void {
  confirmDialogState.open = false;
  if (pendingResolver) {
    const resolve = pendingResolver;
    pendingResolver = null;
    resolve(confirmed);
  }
}
