<script setup lang="ts">
import { nextTick, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { confirmDialogState, resolveConfirmDialog } from '@/assets/sripts/confirm_dialog';

const { t } = useI18n();
const titleId = useId();
const dialogRef = ref<HTMLDialogElement | null>(null);

watch(
  () => confirmDialogState.open,
  async (isOpen) => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      await nextTick();
      const el = dialogRef.value;
      if (el && !el.open) {
        el.showModal();
      }
    } else if (dialogRef.value?.open) {
      dialogRef.value.close('cancel');
    }
  }
);

/**
 * 以指定返回值关闭原生模态对话框
 *
 * @param result 关闭动作标识
 */
const closeWith = (result: 'confirm' | 'cancel') => {
  const el = dialogRef.value;
  if (el?.open) {
    el.close(result);
  } else {
    resolveConfirmDialog(result === 'confirm');
  }
};

/**
 * 监听原生对话框关闭事件，读取并重置 returnValue 后唤醒挂起调用
 */
const onNativeClose = () => {
  const el = dialogRef.value;
  const confirmed = el?.returnValue === 'confirm';
  if (el) {
    el.returnValue = '';
  }
  resolveConfirmDialog(confirmed);
};

defineOptions({
  name: 'GlobalConfirmDialog',
});
</script>

<template>
  <!-- 全局顶层模态确认框 S -->
  <dialog
      ref="dialogRef"
      class="global-confirm-dialog"
      :aria-labelledby="titleId"
      @close="onNativeClose">
    <v-card v-if="confirmDialogState.open" border class="global-confirm-dialog-card bg-grey-darken-4 pa-2">
      <div class="global-confirm-dialog-header py-6 px-4 border rounded-lg text-center bg-black mb-3">
        <v-icon
            size="48"
            :color="confirmDialogState.destructive ? 'amber' : 'info'"
            :icon="confirmDialogState.destructive ? 'mdi-alert-circle-outline' : 'mdi-help-circle-outline'"
            class="mb-2"></v-icon>
        <h1 :id="titleId" class="text-subtitle-1 font-weight-bold text-white ma-0">
          {{ confirmDialogState.title || t('basic.button.actions') }}
        </h1>
      </div>

      <v-card-text class="px-4 py-2 text-body-2 text-high-emphasis text-center">
        {{ confirmDialogState.message }}
      </v-card-text>

      <form method="dialog" class="d-flex justify-end align-center ga-2 px-4 pb-3 pt-2" @submit.prevent="closeWith('confirm')">
        <v-btn
            type="button"
            variant="tonal"
            autofocus
            @click="closeWith('cancel')">
          {{ confirmDialogState.cancelText || t('basic.button.cancel') }}
        </v-btn>
        <v-btn
            type="submit"
            variant="flat"
            :color="confirmDialogState.destructive ? 'error' : 'amber'">
          {{ confirmDialogState.confirmText || t('basic.button.submit') }}
        </v-btn>
      </form>
    </v-card>
  </dialog>
  <!-- 全局顶层模态确认框 E -->
</template>

<style scoped lang="less">
.global-confirm-dialog {
  border: none;
  padding: 0;
  background: transparent;
  color: inherit;
  max-width: min(460px, calc(100dvw - 32px));
  width: 100%;
  margin: auto;

  &:modal {
    overscroll-behavior: contain;
  }

  &::backdrop {
    background: rgba(0, 0, 0, 0.68);
    backdrop-filter: blur(4px);
    overflow: hidden;
    overscroll-behavior: contain;
  }

  &-card {
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
  }
}
</style>
