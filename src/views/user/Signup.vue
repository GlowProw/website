<script setup lang="ts">
import {Ref, ref, computed} from "vue";
import {useI18n} from "vue-i18n";
import {useRouter, useRoute} from "vue-router";
import {useDisplay} from "vuetify/framework";

import {useNoticeStore} from "~/stores/noticeStore";

import {apis, getUserTimezone} from "@/assets/sripts";
import {handleApiError} from "@/assets/sripts/error_handler";
import {useRules} from "@/assets/sripts/rules_user"
import {CaptchaParams} from "@/assets/types/Captcha";
import {SignupParams} from "@/assets/types/User.Signup";

import Captcha from "@/components/captcha/index.vue";
import HalfScreenBannerText from "@/components/HalfScreenBannerText.vue";
import PasswordStrength from "@/components/PasswordStrength.vue";
import Silk from "@/components/Silk.vue";
import ThirdPartyLoginWidget from "@/components/ThirdPartyLoginWidget.vue";

const router = useRouter(),
    route = useRoute(),
    {t, locale} = useI18n(),
    notice = useNoticeStore(),
    rules = useRules(),
    {mobile, sm} = useDisplay()

/**
 * 模板 ref 引用，用于失败时自动刷新验证码
 */
const captchaRef = ref<InstanceType<typeof Captcha> | null>(null)

let signupLoading: Ref<boolean> = ref(false),
    signupPasswordMode = ref(false),

    // 注册表单
    signupFrom: Ref<SignupParams> = ref({
      username: '',
      alternativeName: '',
      password: '',
      email: '',
      captcha: {
        encryptCaptcha: '',
        response: ''
      }
    })

/**
 * 校验人机验证是否已完成
 */
const isCaptchaValid = computed(() => {
  const c = signupFrom.value.captcha;
  if (!c) return false;
  const type = (c as any).captchaType || c.type || 'turnstile';
  if (type === 'svg') {
    return Boolean(c.encryptCaptcha && c.response && String(c.response).trim().length === 4);
  }
  return Boolean(c.response && String(c.response).trim().length > 5);
})

/**
 * 注册
 */
const onRegister = async () => {
  if (!signupFrom.value.username || !signupFrom.value.password || !signupFrom.value.email) {
    return;
  }
  if (!isCaptchaValid.value) {
    notice.warning(t('captcha.messages.bad') || '请先完成人机验证');
    return;
  }

  try {
    signupLoading.value = true;

    const result = await apis.userApi().signup({
          username: signupFrom.value.username,
          alternativeName: signupFrom.value.alternativeName || signupFrom.value.username,
          password: signupFrom.value.password,
          email: signupFrom.value.email,
          captcha: signupFrom.value.captcha,
          language: locale.value,
          timezone: getUserTimezone(),
        }),
        d = result.data;

    notice.success(t(`basic.tips.${d.code}`), {mode: 'minimal'})

    setTimeout(async () => {
      await router.push({
        path: '/account/activate',
        query: {username: signupFrom.value.username}
      })
    }, 1000)
  } catch (e) {
    // 任何注册失败都自动刷新验证码（token 已被后端消费/过期）
    captchaRef.value?.refreshCaptcha?.()
    handleApiError(e, notice, t, {component: 'Signup', tPrefix: 'basic.tips'})
  } finally {
    signupLoading.value = false;
  }
}

/**
 * 返回上一层或登录
 */
const onBackRoute = () => {
  const backUrl = (route.query.backUrl || route.query.backurl) as string || '';
  if (backUrl) return router.push({path: backUrl});
  return router.push('/account/signin');
}

/**
 * 处理验证码数据
 * @param data
 */
const onCaptchaData = (data: CaptchaParams) => {
  signupFrom.value.captcha = data;
}
</script>

<template>
  <div>
    <div class="signup-window">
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
        <v-col cols="12" lg="6" class="bg-black overflow-y-auto h-100">
          <v-card density="compact" variant="text" class="signup mt-16 mb-6 px-8">
            <v-breadcrumbs class="ml-n3">
              <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
              <v-breadcrumbs-divider></v-breadcrumbs-divider>
              <v-breadcrumbs-item>{{ t('signup.title') }}</v-breadcrumbs-item>
            </v-breadcrumbs>

            <v-row class="py-2">
              <v-col cols="12">
                <!-- 用户名/账户 ID -->
                <div class="field-group mb-3">
                  <b>{{ t('signup.username.name') }}</b>
                  <p class="text-caption text-grey opacity-80 mb-2">{{ t('signup.username.hint') }}</p>
                  <v-text-field v-model="signupFrom.username"
                                :rules="rules.username"
                                name="username"
                                variant="solo-filled"
                                prepend-inner-icon="mdi-account-key"
                                minlength="3"
                                maxlength="40"
                                clearable
                                :placeholder="t('signup.username.placeholder')"></v-text-field>
                </div>

                <!-- 别名 -->
                <div class="field-group mb-3">
                  <b>{{ t('signup.alternativeName.name') }}</b>
                  <p class="text-caption text-grey opacity-80 mb-2">{{ t('signup.alternativeName.hint') }}</p>
                  <v-text-field v-model="signupFrom.alternativeName"
                                :rules="rules.alternativeName"
                                name="alternativeName"
                                variant="solo-filled"
                                prepend-inner-icon="mdi-rename"
                                maxlength="40"
                                clearable
                                :placeholder="t('signup.alternativeName.placeholder')"></v-text-field>
                </div>

                <!-- 密码 -->
                <div class="field-group mb-3">
                  <b>{{ t('signup.password.name') }}</b>
                  <p class="text-caption text-grey opacity-80 mb-2">{{ t('signup.password.hint') }}</p>
                  <v-text-field v-model="signupFrom.password"
                                :rules="rules.password"
                                name="password"
                                variant="solo-filled"
                                prepend-inner-icon="mdi-form-textbox-password"
                                :type="signupPasswordMode ? 'text' : 'password'"
                                clearable
                                minlength="8"
                                maxlength="60"
                                :placeholder="t('signin.form.placeholder.password')">
                    <template v-slot:append-inner>
                      <v-icon
                        :icon="signupPasswordMode ? 'mdi-eye-off' : 'mdi-eye'"
                        class="cursor-pointer"
                        @click="signupPasswordMode = !signupPasswordMode"
                      />
                    </template>
                  </v-text-field>
                  <PasswordStrength :password="signupFrom.password" class="mb-3" />
                </div>

                <!-- 邮箱 -->
                <div class="field-group mb-3">
                  <b>{{ t('signup.email.name') }}</b>
                  <p class="text-caption text-grey opacity-80 mb-2">{{ t('signup.email.hint') }}</p>
                  <v-text-field v-model="signupFrom.email"
                                :rules="rules.email"
                                name="email"
                                variant="solo-filled"
                                prepend-inner-icon="mdi-email"
                                maxlength="200"
                                clearable
                                :placeholder="t('signup.email.hint')"></v-text-field>
                </div>

                <!-- 验证码 -->
                <Captcha ref="captchaRef" @getCaptchaData="onCaptchaData" class="captcha"></Captcha>
              </v-col>
            </v-row>

            <div class="py-2">
              <v-btn class="bg-amber text-black" @click="onRegister" size="50" block :loading="signupLoading" :disabled="!signupFrom.username || !signupFrom.password || !signupFrom.email || !isCaptchaValid" variant="flat">
                {{ t('signup.register') }}
              </v-btn>

              <v-btn class="mt-2" @click="onBackRoute" size="50" block variant="text">{{ t('basic.button.cancel') }}</v-btn>
            </div>

            <ThirdPartyLoginWidget mode="signup" />
          </v-card>
        </v-col>
      </v-row>
    </div>
  </div>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";

.signup-window {
  min-height: 100vh;
}

.signup {
  .captcha {
    width: 300px;
  }
}
</style>
