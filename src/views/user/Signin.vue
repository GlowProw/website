<script setup lang="ts">
import {Ref, ref, computed} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";
import {useDisplay} from "vuetify/framework";

import {useNoticeStore} from "~/stores/noticeStore";
import {useAuthStore} from '~/stores/userAccountStore'

import {apis, goBackUrl} from "@/assets/sripts";
import {handleApiError} from "@/assets/sripts/error_handler";
import {useRules} from "@/assets/sripts/rules_user"
import {setTrustToken} from "@/assets/sripts/two_fa_trust";
import {ApiError} from "@/assets/types/Api";
import {CaptchaParams} from "@/assets/types/Captcha";
import {SigninParams} from "@/assets/types/User.Login";

import AffixContainerView from "@/components/AffixContainerView.vue";
import Captcha from "@/components/captcha/index.vue";
import HalfScreenBannerText from "@/components/HalfScreenBannerText.vue";
import Silk from "@/components/Silk.vue";
import ThirdPartyLoginWidget from "@/components/ThirdPartyLoginWidget.vue";
import TwoFactorSetupWidget from "@/components/TwoFactorSetupWidget.vue";

const authStore = useAuthStore(),
    router = useRouter(),
    route = useRoute(),
    notice = useNoticeStore(),
    {t} = useI18n(),
    rules = useRules(),
    {mobile, sm} = useDisplay()

/**
 * 模板 ref 引用，用于失败时自动刷新验证码
 */
const captchaRef = ref<InstanceType<typeof Captcha> | null>(null)

// 登录后回跳 goBackUrl：站内路径走前端路由，站外地址（如 MCP 授权页回跳
// api.glow-prow.top / 本地 localhost:3000）整页跳转；仅允许官方域名或本地回环地址

let signinFormLoading: Ref<boolean> = ref(false),

    // 登陆表单
    signinFrom: Ref<SigninParams> = ref({
      username: '',
      password: '',
      captcha: {
        encryptCaptcha: '',
        response: ''
      }
    })

// 登录流程视图步骤：signin 账号密码 | 2fa 普通二次验证 | enforce2fa 强制双重验证
const signinStep = ref<'signin' | '2fa' | 'enforce2fa'>('signin')

// 两步验证临时凭证与上下文
const twoFASetupToken = ref('')
const twoFAUsername = ref('')
const twoFACode = ref('')
const twoFALoading = ref(false)
// 勾选后本机 7 天内免二次验证
const twoFATrustDevice = ref(false)

// 超级账号强制 2FA 初始化相关状态
const twoFAEnforceData = ref<{
  setupToken: string
  secret: string
  qrCodeDataUrl: string
  recoveryCodes: string[]
  username: string
} | null>(null)
const twoFAEnforceLoading = ref(false)

/**
 * 校验人机验证是否已完成
 */
const isCaptchaValid = computed(() => {
  const c = signinFrom.value.captcha;
  if (!c) return false;
  const type = (c as any).captchaType || c.type || 'turnstile';
  if (type === 'svg') {
    return Boolean(c.encryptCaptcha && c.response && String(c.response).trim().length === 4);
  }
  return Boolean(c.response && String(c.response).trim().length > 5);
})

/**
 * 切换至两步验证视图
 *
 * @param setupToken 临时凭证
 * @param username 登录用户名
 */
const onOpen2FA = (setupToken: string, username: string) => {
  twoFASetupToken.value = setupToken
  twoFAUsername.value = username
  twoFACode.value = ''
  signinStep.value = '2fa'
}

/**
 * 关闭两步验证并返回登录表单
 */
const onClose2FA = () => {
  signinStep.value = 'signin'
  twoFASetupToken.value = ''
  twoFAUsername.value = ''
  twoFACode.value = ''
  captchaRef.value?.refreshCaptcha?.()
}

/**
 * 切换至强制双重验证绑定视图
 *
 * @param data 2FA 初始化数据
 */
const onOpen2FAEnforce = (data: any) => {
  twoFAEnforceData.value = {
    setupToken: data.setupToken,
    secret: data.secret,
    qrCodeDataUrl: data.qrCodeDataUrl,
    recoveryCodes: data.recoveryCodes || [],
    username: data.username || signinFrom.value.username,
  }
  signinStep.value = 'enforce2fa'
}

/**
 * 关闭强制双重验证绑定并返回登录表单
 */
const onClose2FAEnforce = () => {
  signinStep.value = 'signin'
  twoFAEnforceData.value = null
  captchaRef.value?.refreshCaptcha?.()
}

/**
 * 提交强制双重验证绑定与登录
 *
 * @param code 6 位动态验证码
 */
const onSubmit2FAEnforce = async (code: string) => {
  const c = code.replace(/[\s-]+/g, '').trim()
  if (c.length !== 6 || !twoFAEnforceData.value?.setupToken) return

  twoFAEnforceLoading.value = true
  try {
    const result = await apis.userApi().enforceVerify2fa(
      twoFAEnforceData.value.setupToken,
      c,
      undefined,
      twoFATrustDevice.value
    )
    const d = result.data?.data || result.data
    if (d?.trustToken) setTrustToken(d.trustToken)
    authStore.setAccountToken(d)
    notice.success(t('signin.2faEnforce.success'))
    signinStep.value = 'signin'
    twoFAEnforceData.value = null

    const targetBackUrl = (route.query.backUrl || route.query.backurl) as string;
    if (targetBackUrl) {
      return await goBackUrl(targetBackUrl, router);
    }
    await router.push('/')
  } catch (e) {
    if (e instanceof ApiError && (e.code === '2fa.setupTokenExpired' || e.code === '2fa.tooManyAttempts')) {
      handleApiError(e, notice, t, { component: 'Signin', tPrefix: 'basic.tips' })
      onClose2FAEnforce()
      return
    }
    handleApiError(e, notice, t, { component: 'Signin', tPrefix: 'basic.tips' })
  } finally {
    twoFAEnforceLoading.value = false
  }
}

/**
 * 提交 2FA 验证
 */
const onSubmit2FA = async () => {
  const code = twoFACode.value.replace(/[\s-]+/g, '').trim().toUpperCase()
  if (!code) return

  twoFALoading.value = true
  try {
    const result = await apis.userApi().loginVerify2fa(twoFASetupToken.value, code, undefined, twoFATrustDevice.value)
    const d = result.data?.data || result.data
    if (d?.trustToken) setTrustToken(d.trustToken)
    authStore.setAccountToken(d)
    // 验证通过：清空验证状态（无需刷新验证码，即将跳转）
    signinStep.value = 'signin'
    twoFASetupToken.value = ''
    twoFACode.value = ''

    const targetBackUrl = (route.query.backUrl || route.query.backurl) as string;
    if (targetBackUrl) {
      return await goBackUrl(targetBackUrl, router);
    }
    await router.push('/')
  } catch (e) {
    // 验证会话过期或重试超限：回到登录表单重新走完整流程
    if (e instanceof ApiError && (e.code === '2fa.loginTokenExpired' || e.code === '2fa.tooManyAttempts')) {
      handleApiError(e, notice, t, { component: 'Signin', tPrefix: 'basic.tips' })
      onClose2FA()
      return
    }
    twoFACode.value = ''
    handleApiError(e, notice, t, { component: 'Signin', tPrefix: 'basic.tips' })
  } finally {
    twoFALoading.value = false
  }
}

/**
 * 登陆
 */
const onLogin = async () => {
  if (!signinFrom.value.username || !signinFrom.value.password) {
    return;
  }
  if (!isCaptchaValid.value) {
    notice.warning(t('captcha.messages.bad'));
    return;
  }

  try {
    signinFormLoading.value = true

    const result = await apis.userApi().signin({
          username: signinFrom.value.username,
          password: signinFrom.value.password,
          captcha: signinFrom.value.captcha,
        })

    // 超级账号强制绑定 2FA
    if (result.code === 'signin.2faEnforceSetup') {
      const d = result.data?.data || result.data
      onOpen2FAEnforce(d)
      return
    }

    // 2FA 需要额外验证
    if (result.code === 'signin.2faRequired') {
      const d = result.data
      onOpen2FA(d?.data?.setupToken || d?.setupToken || '', d?.data?.username || signinFrom.value.username)
      return
    }

    const tokenData = result.data?.data || result.data
    authStore.setAccountToken(tokenData)

    const targetBackUrl = (route.query.backUrl || route.query.backurl) as string;
    if (targetBackUrl) {
      return await goBackUrl(targetBackUrl, router);
    }

    await router.push('/')
  } catch (e) {
    console.log(e)
    // 任何登录失败都自动刷新验证码（token 已被后端消费/过期）
    captchaRef.value?.refreshCaptcha?.()
    if (e instanceof ApiError && e.code === 'signin.notActivated') {
      handleApiError(e, notice, t, { component: 'Signin', tPrefix: 'basic.tips' })
      setTimeout(() => {
        router.push({
          path: '/account/activate',
          query: {username: signinFrom.value.username}
        })
      }, 1500)
      return
    }
    handleApiError(e, notice, t, { component: 'Signin', tPrefix: 'basic.tips' })
  } finally {
    signinFormLoading.value = false
  }
}

/**
 * 取消登陆返回上一层
 */
const onBackRoute = async () => {
  const backUrl = (route.query.backUrl || route.query.backurl) as string || '';

  if (backUrl)
    return goBackUrl(backUrl, router)

  return router.go(-1)
}

/**
 * 处理验证码数据
 * @param data
 */
const onCaptchaData = (data: CaptchaParams) => {
  signinFrom.value.captcha = data;
}
</script>

<template>
  <div class="signin-window">
    <v-row density="compact" class="h-screen" no-gutters>
      <v-col cols="12" lg="6" :class="{'d-none': mobile || sm}" class="position-relative overflow-hidden">
        <HalfScreenBannerText></HalfScreenBannerText>
        <Silk
            :speed="3"
            :scale=".7"
            :color="'#1c1c1c'"
            :noise-intensity="0.1"
            :rotation="-.2"
            class="bg-black">
        </Silk>
      </v-col>
      <v-col cols="12" lg="6" class="bg-black">
        <v-card density="compact" variant="text" class="signin mt-16 px-8">
          <v-breadcrumbs class="ml-n3">
            <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
            <v-breadcrumbs-divider></v-breadcrumbs-divider>
            <v-breadcrumbs-item
                :class="{ 'cursor-pointer text-amber': signinStep !== 'signin' }"
                @click="signinStep !== 'signin' ? (signinStep === '2fa' ? onClose2FA() : onClose2FAEnforce()) : undefined">
              {{ t('signin.title') }}
            </v-breadcrumbs-item>
            <template v-if="signinStep === '2fa'">
              <v-breadcrumbs-divider></v-breadcrumbs-divider>
              <v-breadcrumbs-item>{{ t('signin.2fa.title') }}</v-breadcrumbs-item>
            </template>
            <template v-else-if="signinStep === 'enforce2fa'">
              <v-breadcrumbs-divider></v-breadcrumbs-divider>
              <v-breadcrumbs-item>{{ t('signin.2faEnforce.dialogTitle') }}</v-breadcrumbs-item>
            </template>
          </v-breadcrumbs>

          <AffixContainerView>
            <!-- 账号密码登录表单 S -->
            <v-form v-if="signinStep === 'signin'" @submit.prevent="onLogin">
              <v-row class="py-2">
                <v-col>
                  <v-text-field
                      v-model="signinFrom.username"
                      :rules="rules.username"
                      name="username"
                      autocomplete="username"
                      spellcheck="false"
                      autocapitalize="none"
                      autocorrect="off"
                      enterkeyhint="next"
                      required
                      variant="solo-filled"
                      prepend-inner-icon="mdi-account-key"
                      maxlength="40"
                      :label="t('signin.form.label.username')"
                      :placeholder="t('signin.form.placeholder.username')"></v-text-field>
                  <v-text-field
                      v-model="signinFrom.password"
                      :rules="rules.password"
                      name="password"
                      autocomplete="current-password"
                      enterkeyhint="done"
                      required
                      variant="solo-filled"
                      prepend-inner-icon="mdi-form-textbox-password"
                      maxlength="60"
                      :label="t('signin.form.label.password')"
                      :placeholder="t('signin.form.placeholder.password')"
                      type="password"></v-text-field>

                  <Captcha ref="captchaRef" @getCaptchaData="onCaptchaData" class="captcha"></Captcha>

                  <v-checkbox
                      v-model="twoFATrustDevice"
                      density="compact"
                      color="amber"
                      hide-details
                      :label="t('signin.2fa.trustDevice')"
                      class="mt-2" />
                </v-col>
              </v-row>

              <div class="py-2">
                <v-btn
                    type="submit"
                    class="bg-amber text-black"
                    size="50"
                    block
                    :loading="signinFormLoading"
                    :disabled="!signinFrom.username || !signinFrom.password || !isCaptchaValid"
                    variant="flat">
                  {{ t('signin.title') }}
                </v-btn>

                <v-btn
                    class="mt-2"
                    size="50"
                    block
                    variant="text"
                    v-if="route.query.backUrl || route.query.backurl"
                    @click="onBackRoute">
                  {{ t('basic.button.cancel') }}
                </v-btn>
              </div>

              <ThirdPartyLoginWidget mode="signin" />

              <v-card-actions class="py-2 d-flex justify-space-between align-center mb-5">
                <router-link to="/account/signup" class="u">
                  {{ t('signin.newUserRegistrationHint') }}
                </router-link>
                <router-link to="/account/forgot-password" class="u">
                  {{ t('forgotPassword.title') }}?
                </router-link>
              </v-card-actions>
            </v-form>
            <!-- 账号密码登录表单 E -->

            <!-- 两步验证表单 S -->
            <v-form v-else-if="signinStep === '2fa'" @submit.prevent="onSubmit2FA">
              <v-row class="py-2">
                <v-col>
                  <div class="d-flex align-center gap-2 mb-2">
                    <span class="text-h6">{{ t('signin.2fa.title') }}</span>
                  </div>
                  <div class="text-caption text-grey mb-3">
                    {{ t('signin.2fa.usernameHint', { username: twoFAUsername }) }}
                  </div>
                  <v-text-field
                      v-model="twoFACode"
                      variant="solo-filled"
                      prepend-inner-icon="mdi-numeric"
                      :label="t('signin.2fa.codeLabel')"
                      placeholder="000000"
                      maxlength="8"
                      inputmode="numeric"
                      autocomplete="one-time-code" />
                  <div class="text-caption text-grey opacity-80">
                    {{ t('signin.2fa.hint') }}
                  </div>
                </v-col>
              </v-row>

              <div class="py-2">
                <v-btn
                    type="submit"
                    class="bg-amber text-black"
                    size="50"
                    block
                    variant="flat"
                    :loading="twoFALoading"
                    :disabled="!twoFACode.trim()">
                  {{ t('signin.2fa.submit') }}
                </v-btn>
                <v-btn
                    class="mt-2"
                    size="50"
                    block
                    variant="text"
                    @click="onClose2FA">
                  {{ t('basic.button.cancel') }}
                </v-btn>
              </div>
            </v-form>
            <!-- 两步验证表单 E -->

            <!-- 注册两步验证:强制双重验证表单 S -->
            <template v-else-if="signinStep === 'enforce2fa' && twoFAEnforceData">
              <v-row class="py-2">
                <v-col>
                  <div class="d-flex align-center ga-2 mb-2">
                    <v-icon icon="mdi-shield-alert" color="amber" size="26" />
                    <span class="text-h6 font-weight-bold">{{ t('signin.2faEnforce.dialogTitle') }}</span>
                  </div>
                  <div class="text-caption text-grey mb-4">
                    {{ t('signin.2faEnforce.dialogSubtitle') }} ({{ twoFAEnforceData.username }})
                  </div>

                  <TwoFactorSetupWidget
                      :secret="twoFAEnforceData.secret"
                      :qr-code-data-url="twoFAEnforceData.qrCodeDataUrl"
                      :recovery-codes="twoFAEnforceData.recoveryCodes"
                      :loading="twoFAEnforceLoading"
                      :show-trust-device="true"
                      v-model:trust-device="twoFATrustDevice"
                      :submit-text="t('signin.2faEnforce.submit')"
                      :cancel-text="t('signin.2faEnforce.cancel')"
                      @submit="onSubmit2FAEnforce"
                      @cancel="onClose2FAEnforce" />
                </v-col>
              </v-row>
            </template>
            <!-- 注册两步验证:强制双重验证表单 E -->
          </AffixContainerView>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";

.signin-window {
  min-height: 100dvh;
  overflow: hidden;
}

.signin {
  .captcha {
    width: 300px;
  }
}
</style>
