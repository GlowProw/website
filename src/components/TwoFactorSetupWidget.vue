<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { VOtpInput } from 'vuetify/components/VOtpInput';

import { useNoticeStore } from '~/stores/noticeStore';

interface TwoFactorSetupWidgetProps {
  /**
   * TOTP 密钥文本
   */
  secret: string;
  /**
   * 二维码 Base64 Data URL
   */
  qrCodeDataUrl: string;
  /**
   * 紧急恢复码列表
   */
  recoveryCodes: string[];
  /**
   * 提交按钮加载中状态
   */
  loading?: boolean;
  /**
   * 提交按钮显示文本
   */
  submitText?: string;
  /**
   * 取消按钮显示文本
   */
  cancelText?: string;
  /**
   * 是否展示信任设备勾选项
   */
  showTrustDevice?: boolean;
  /**
   * 是否勾选信任此设备
   */
  trustDevice?: boolean;
}

const props = withDefaults(defineProps<TwoFactorSetupWidgetProps>(), {
  loading: false,
  submitText: '',
  cancelText: '',
  showTrustDevice: false,
  trustDevice: false,
});

const emit = defineEmits<{
  (e: 'submit', code: string): void;
  (e: 'cancel'): void;
  (e: 'update:trustDevice', val: boolean): void;
}>();

const { t } = useI18n();
const notice = useNoticeStore();

// 用户输入的 6 位动态验证码
const verifyCode = ref('');

/**
 * 提交按钮文案
 */
const submitLabel = computed(() => {
  if (props.submitText) {
    return props.submitText;
  }
  return t('signin.2faEnforce.submit');
});

/**
 * 取消按钮文案
 */
const cancelLabel = computed(() => {
  if (props.cancelText) {
    return props.cancelText;
  }
  return t('basic.button.cancel');
});

/**
 * 复制指定文本到系统剪贴板
 *
 * @param text 需要复制的文本
 */
const onCopy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    notice.success(t('basic.tips.copySuccess'));
  } catch {
    notice.warning(t('basic.tips.copyFailed'));
  }
};

/**
 * 提交 6 位动态验证码
 */
const onSubmit = () => {
  const code = verifyCode.value.trim();
  if (code.length !== 6) {
    return;
  }
  emit('submit', code);
};

/**
 * 取消当前设置流程
 */
const onCancel = () => {
  emit('cancel');
};

/**
 * 更新信任设备状态
 *
 * @param val 是否信任设备
 */
const onUpdateTrustDevice = (val: boolean | null) => {
  emit('update:trustDevice', Boolean(val));
};
</script>

<template>
  <div class="twofactor-setup-widget">
    <!-- 扫码与手动密钥 S -->
    <div class="step-item">
      <div class="step-badge">1</div>
      <div class="step-content">
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ t('account.twoFactor.step1Title') }}</div>
        <div class="text-caption text-grey opacity-75 mb-3">{{ t('account.twoFactor.qrHint') }}</div>

        <div class="d-flex flex-wrap ga-4 align-start">
          <div class="qr-frame flex-shrink-0">
            <img
                :src="props.qrCodeDataUrl"
                alt="2FA QR"
                width="150"
                height="150"
                class="rounded border" />
          </div>

          <div class="flex-grow-1" style="min-width: 220px">
            <div class="text-caption text-grey mb-1">{{ t('account.twoFactor.manualKey') }}</div>
            <v-text-field
                :model-value="props.secret"
                readonly
                hide-details
                density="compact"
                variant="solo-filled">
              <template v-slot:append-inner>
                <v-btn
                    icon="mdi-content-copy"
                    size="small"
                    variant="text"
                    @click="onCopy(props.secret)" />
              </template>
            </v-text-field>
          </div>
        </div>
      </div>
    </div>
    <!-- 扫码与手动密钥 E -->

    <!-- 紧急恢复码列表 S -->
    <div class="step-item">
      <div class="step-badge">2</div>
      <div class="step-content">
        <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-1">
          <span class="text-subtitle-2 font-weight-bold">{{ t('account.twoFactor.step2Title') }}</span>
          <v-btn
              size="x-small"
              variant="text"
              prepend-icon="mdi-content-copy"
              @click="onCopy(props.recoveryCodes.join('\n'))">
            {{ t('account.twoFactor.copyAll') }}
          </v-btn>
        </div>
        <div class="text-caption text-grey opacity-75 mb-3">{{ t('account.twoFactor.recoveryHint') }}</div>

        <div class="d-flex flex-wrap gap-2 mb-3">
          <v-chip
              v-for="c in props.recoveryCodes"
              :key="c"
              variant="tonal"
              color="amber"
              size="small">
            <code class="mono">{{ c }}</code>
          </v-chip>
        </div>

        <div class="text-caption text-red">{{ t('account.twoFactor.recoveryWarning') }}</div>
      </div>
    </div>
    <!-- 紧急恢复码列表 E -->

    <!-- 动态验证码校验 S -->
    <div class="step-item">
      <div class="step-badge">3</div>
      <div class="step-content">
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ t('account.twoFactor.step3Title') }}</div>
        <div class="text-caption text-grey opacity-75 mb-3">{{ t('account.twoFactor.step3Hint') }}</div>

        <v-otp-input
            v-model="verifyCode"
            :length="6"
            variant="solo-filled"
            :label="t('account.twoFactor.verifyCode')"
            :disabled="props.loading"
            class="mb-3 ml-n2"
            style="max-width: 320px"
            @keyup.enter="onSubmit" />

        <v-checkbox
            v-if="props.showTrustDevice"
            :model-value="props.trustDevice"
            density="compact"
            color="amber"
            hide-details
            :label="t('signin.2fa.trustDevice')"
            class="mb-3"
            @update:model-value="onUpdateTrustDevice" />

        <div class="d-flex ga-2 flex-wrap">
          <v-btn
              class="bg-amber text-black"
              variant="flat"
              :loading="props.loading"
              :disabled="verifyCode.trim().length !== 6"
              @click="onSubmit">
            {{ submitLabel }}
          </v-btn>

          <v-btn
              border
              variant="text"
              @click="onCancel">
            {{ cancelLabel }}
          </v-btn>
        </div>
      </div>
    </div>
    <!-- 动态验证码校验 E -->
  </div>
</template>

<style scoped lang="less">
.twofactor-setup-widget .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.twofactor-setup-widget .qr-frame {
  display: inline-flex;
  padding: 8px;
  background: #ffffff;
  border-radius: 8px;
}

.twofactor-setup-widget .step-item {
  position: relative;
  padding-left: 48px;
  padding-bottom: 24px;
}

.twofactor-setup-widget .step-item:last-child {
  padding-bottom: 0;
}

.twofactor-setup-widget .step-item:not(:last-child)::before {
  content: '';
  position: absolute;
  top: 32px;
  bottom: 4px;
  left: 14px;
  width: 2px;
  background: rgba(255, 193, 7, 0.2);
}

.twofactor-setup-widget .step-badge {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #ffc107;
  background: rgba(255, 193, 7, 0.12);
  border: 1px solid rgba(255, 193, 7, 0.35);
  border-radius: 50%;
}

.twofactor-setup-widget .step-content {
  min-width: 0;
}
</style>
