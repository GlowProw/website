<script setup lang="ts">

import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRoute} from 'vue-router'

import {subscriptionsConfig} from '@/config/subscriptions'
import {useAppStore} from '~/stores/appStore'
import {useNoticeStore} from '~/stores/noticeStore'
import {useAuthStore} from '~/stores/userAccountStore'

import {number, storage} from '@/assets/sripts'
import {CreateOrderParams, MyOrder, SubscriptionPlans, SubscriptionProgress, useSubscriptionApi} from '@/assets/sripts/api/subscription_service'
import type {SubscriptionTierItem} from '@/assets/types/Subscription'

import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";

const {t, te, locale} = useI18n()
const route = useRoute()
const authStore = useAuthStore()
const notice = useNoticeStore()
const appStore = useAppStore()
const api = useSubscriptionApi()

const loading = ref(false)
const plans = ref<SubscriptionPlans | null>(null)
const progress = ref<SubscriptionProgress | null>(null)
const hall = ref<any[]>([])
const myStatus = ref<Record<string, any>>({})

const period = ref<'monthly'>('monthly')
const customAmount = ref<number>(5)

// 支付平台选择弹窗状态
const checkoutDialog = ref(false)
const pendingTier = ref<{ tier: string; period: 'monthly' | 'yearly' | 'once'; amount?: number } | null>(null)
const submitting = ref(false)

const isZh = computed(() => String(locale.value).startsWith('zh'))

// 待支付订单状态（倒计时 / 取消 / 继续支付 / 同步）
const pendingOrders = ref<MyOrder[]>([])
const nowTick = ref(Date.now())
const cancellingOrderId = ref<number | null>(null)
const continuingOrderId = ref<number | null>(null)
const syncingOrderId = ref<number | null>(null)

let tickTimer: ReturnType<typeof setInterval> | null = null

/**
 * 获取档位的本地化展示名称
 * 优先匹配 i18n 语言包（subscription.tiers.${tier}.name），不存在时回退至金额显示
 *
 * @param {string} tier - 档位标识
 * @returns {string} 档位显示名称
 */
const getTierName = (tier: string): string => {
  if (tier === 'custom') return t('subscription.tiers.custom.name')
  const key = `subscription.tiers.${tier}.name`
  return te(key) ? t(key) : `¥${tier}`
}

/**
 * 获取当前登录用户在指定档位的有效订阅次数
 * 单个档位统计上限为 10 次
 *
 * @param {string} tier - 档位标识
 * @returns {number} 活跃订阅次数
 */
const getTierActiveCount = (tier: string): string => {
  const count = Number(myStatus.value?.tierCounts?.[tier]) || 0
  return number.intToRoman(Math.min(10, Math.max(0, count)))
}

/**
 * 获取档位的描述文案
 * 若语言包未定义该档位描述，则返回空字符串
 *
 * @param {string} tier - 档位标识
 * @returns {string} 档位描述文案
 */
const getTierDesc = (tier: string): string => {
  const key = `subscription.tiers.${tier}.desc`
  return te(key) ? t(key) : ''
}

/**
 * 判断档位是否属于核心捐助者档位
 * 兼容 plans.core 嵌套字段与旧版 core 扁平字段
 *
 * @param {any} tierDef - 档位配置对象
 * @returns {boolean} 是否为核心捐助者档位
 */
const isCoreTier = (tierDef: any): boolean => {
  return Boolean(tierDef?.plans?.core ?? tierDef?.core)
}

/**
 * 获取档位对应的贡献者身份名称
 *
 * @param {any} tierDef 档位配置对象
 * @returns {string} 贡献者身份名称
 */
const getTierRoleBadge = (tierDef: any): string => {
  const role = tierDef?.plans?.role
  if (role) return getContributorName(role)
  if (isCoreTier(tierDef)) return getContributorName('contributor5')
  return ''
}

/**
 * 计算待支付订单距离超时的剩余毫秒数
 *
 * @param {MyOrder} o - 订单条目数据对象
 * @returns {number} 剩余有效毫秒数，已过期或无过期时间时返回 0
 */
const remainingMs = (o: MyOrder): number =>
    o.expireTime ? Math.max(0, new Date(o.expireTime).getTime() - nowTick.value) : 0

/**
 * 将剩余毫秒数格式化为易读的倒计时时钟文本
 * 剩余时长大于等于 1 小时时显示 `HH:mm:ss`，不足 1 小时时显示 `mm:ss`
 *
 * @param {number} ms - 剩余倒计时毫秒数
 * @returns {string} 格式化后的倒计时字符串
 */
const formatCountdown = (ms: number): string => {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

// 监听待支付订单：若任意单据倒计时归零，立即触发重新拉取订单列表（服务端惰性关单后单据将自动移入历史记录）
const hasExpiredPending = computed(() => pendingOrders.value.some(o => remainingMs(o) <= 0))
watch(hasExpiredPending, v => {
  if (v) loadMyOrders()
})

/**
 * 获取当前登录用户的待支付订单列表
 * 未登录态下静默清空列表；接口异常时做静默容错，避免影响赞助主界面的正常渲染
 *
 * @returns {Promise<void>}
 */
const loadMyOrders = async (): Promise<void> => {
  if (!authStore.user?.token) {
    pendingOrders.value = []
    return
  }
  try {
    const r = await api.getMyOrders()
    pendingOrders.value = r.pending || []
  } catch {
    // 待支付区块加载失败做静默降级，不阻塞订阅主页
  }
};

/**
 * 取消指定的待支付订单
 * 具备请求防重入锁，成功后弹出通知提示并重新拉取最新的订单列表
 *
 * @param {MyOrder} o - 需要执行取消操作的订单对象
 * @returns {Promise<void>}
 */
const onCancelOrder = async (o: MyOrder): Promise<void> => {
  if (cancellingOrderId.value !== null) return
  cancellingOrderId.value = o.id
  try {
    await api.cancelOrder(o.id)
    notice.minimal(t('subscription.orderCancelled'), 'success')
    await loadMyOrders()
  } catch (e: any) {
    notice.minimal(e?.message || t('subscription.checkoutFailed'), 'error')
  } finally {
    cancellingOrderId.value = null
  }
}

/**
 * 对未完成支付的订单发起继续支付流程
 * 根据原订单中的档位、周期、支付平台及金额重新生成支付请求，并于新窗口打开第三方收银台
 *
 * @param {MyOrder} o - 需要继续支付的目标订单对象
 * @returns {Promise<void>}
 */
const onContinuePay = async (o: MyOrder): Promise<void> => {
  if (continuingOrderId.value !== null) return
  continuingOrderId.value = o.id
  try {
    const payload: CreateOrderParams = {
      tier: o.tier,
      period: (['monthly', 'yearly', 'once'] as const).includes(o.period as any)
          ? o.period as 'monthly' | 'yearly' | 'once'
          : 'once',
      platform: o.platform === 'paypal' ? 'paypal' : (o.platform === 'stripe' ? 'stripe' : (o.platform === 'patreon' ? 'patreon' : 'afdian')),
      // 复用原待支付订单，避免继续支付时重复建单
      orderId: o.id,
      // 自定义一次性赞助按原金额重开支付单（旧单超时后由服务端自动关闭）
      ...(o.tier === 'custom' ? {amount: Number(o.amountCny || o.amount)} : {})
    }
    const result = await api.createOrder(payload)
    if (result.redirectUrl) {
      window.open(result.redirectUrl, '_blank')
      await loadMyOrders()
    }
  } catch (e: any) {
    notice.minimal(e?.message || t('subscription.checkoutFailed'), 'error')
  } finally {
    continuingOrderId.value = null
  }
}

/**
 * 手动同步指定待支付订单的第三方平台支付状态
 *
 * @param {MyOrder} o - 需要同步状态的目标订单对象
 * @returns {Promise<void>}
 */
const onSyncOrder = async (o: MyOrder): Promise<void> => {
  if (syncingOrderId.value !== null) return
  syncingOrderId.value = o.id
  try {
    const res = await api.syncOrder(o.id)
    if (res?.synced && res?.status === 'paid') {
      notice.minimal(t('subscription.orderSyncedPaid'), 'success')
      await authStore.fetchAccountProfile(true).catch(() => null)
      await Promise.all([
        loadMyOrders(),
        load()
      ])
    } else {
      notice.minimal(t('subscription.orderStillPending'), 'info')
      await loadMyOrders()
    }
  } catch (e: any) {
    notice.minimal(e?.message || t('subscription.checkoutFailed'), 'error')
  } finally {
    syncingOrderId.value = null
  }
}

/**
 * 按配置顺序排列的有效订阅档位列表
 * 配置直接源自 subscriptions.ts，未知立方体 (0.1) 仅在开发者调试模式开启时显示
 */
const sortedTiers = computed<SubscriptionTierItem[]>(() => {
  const map = new Map(subscriptionsConfig.tiers.map(i => [i.tier, i]))
  return subscriptionsConfig.tierOrder
      .map(k => map.get(k))
      .filter(Boolean)
      .filter(item => !item?.plans?.isDebug || appStore.isDebug) as SubscriptionTierItem[]
})

/**
 * 获取档位对应的计费金额（按月计费）
 *
 * @param {any} tierDef - 档位配置对象
 * @returns {number} 档位对应的 CNY 金额
 */
const tierPrice = (tierDef: any): number => tierDef.monthlyCny

const CONTRIBUTOR_ORDER = [
  'contributor5',
  'contributor4',
  'contributor3',
  'contributor2',
  'contributor1',
  'contributor',
] as const

/**
 * 获取贡献者身份展示名称
 *
 * @param {string} role 特权标识键
 * @returns {string} 国际化角色名称
 */
const getContributorName = (role: string): string => {
  if (role === 'contributor5') return t('subscription.roles.contributor5')
  if (role === 'contributor4') return t('subscription.roles.contributor4')
  if (role === 'contributor3') return t('subscription.roles.contributor3')
  if (role === 'contributor2') return t('subscription.roles.contributor2')
  if (role === 'contributor1') return t('subscription.roles.contributor1')
  return t('subscription.roles.contributor')
}

/**
 * 判断当前登录用户的最高有效贡献者身份
 */
const activeContributor = computed(() => {
  if (!myStatus.value) return null
  for (const role of CONTRIBUTOR_ORDER) {
    const s = myStatus.value[role]
    if (s && (!s.expiryTime || new Date(s.expiryTime).getTime() > Date.now())) {
      return {role, expiryTime: s.expiryTime}
    }
  }
  return null
})

/**
 * 页面主数据加载器
 * 并行请求档位方案（getPlans）、筹款目标进度（getProgress）以及核心捐助榜（getHall）；
 * 若已登录，同步拉取个人会员身份状态（getMyStatus）及待支付订单列表（loadMyOrders）。
 *
 * @returns {Promise<void>}
 */
const load = async (): Promise<void> => {
  loading.value = true
  try {
    const [p, g, h] = await Promise.all([
      api.getPlans().catch(() => null),
      api.getProgress().catch(() => null),
      api.getHall().catch(() => [])
    ])
    plans.value = p
    progress.value = g
    hall.value = h || []
    if (authStore.user?.token) {
      api.getMyStatus().then(s => myStatus.value = s || {}).catch(() => {
      })
      loadMyOrders()
    }
  } finally {
    loading.value = false
  }
}

/**
 * 唤起结算支付对话框
 * 暂存当前结算参数（档位名称、付费周期、金额）并展示平台选择界面
 *
 * @param {string} tier - 档位标识（如 '100' 或 'custom'）
 * @param {'monthly' | 'yearly' | 'once'} per - 付费周期（月度/年度/一次性）
 * @param {number} [amount] - 扣费金额（CNY）
 */
const openCheckout = (tier: string, per: 'monthly' | 'yearly' | 'once', amount?: number): void => {
  pendingTier.value = {tier, period: per, amount}
  checkoutDialog.value = true
}

// 上一次页面恢复/切回触发数据刷新的时间戳（用于冷却防抖）
let lastRefreshTime = 0

/**
 * 刷新个人订单列表及订阅状态
 * 用于支付跳转后回退页面或页面从后台切回前台时，自动同步最新的支付与订单结果
 * 设置 2000ms 冷却时间，防止频繁触发网络请求
 *
 * @returns {Promise<void>}
 */
const refreshOrdersAndStatus = async (): Promise<void> => {
  if (!authStore.isLogin) return
  const now = Date.now()
  if (now - lastRefreshTime < 2000) return
  lastRefreshTime = now

  try {
    await Promise.allSettled([
      loadMyOrders(),
      api.getMyStatus().then(s => {
        myStatus.value = s || {}
      }),
      api.getProgress().then(g => {
        progress.value = g
      }),
      authStore.fetchAccountProfile(true)
    ])
  } catch {
    // 静默容错，不阻断界面
  }
}

/**
 * 监听页面可见性变化
 * 当标签页切出后再次切回当前页面时，触发订单与订阅状态刷新
 */
const onVisibilityChange = (): void => {
  if (document.visibilityState === 'visible') {
    refreshOrdersAndStatus()
  }
}

/**
 * 监听页面展示事件（含 BFCache 恢复与普通后退）
 * 当用户从外部支付收银台点击浏览器后退按钮返回本页时，自动重新查询订单
 *
 * @param {PageTransitionEvent} _event - 页面展示事件对象
 */
const onPageShow = (_event: PageTransitionEvent): void => {
  refreshOrdersAndStatus()
}

/**
 * 点击固定档位卡片的「订阅」按钮
 * 根据当前选择的周期获取单价，打开支付渠道弹窗
 *
 * @param {any} tierDef - 选中的档位数据对象
 */
const onTierClick = (tierDef: any): void => {
  if (!authStore.isLogin) {
    notice.warning(t('subscription.loginFirst'))
    return
  }
  openCheckout(tierDef.tier, period.value, tierPrice(tierDef))
}

/**
 * 点击「自定义赞助」按钮
 * 校验金额有效性及最低门槛（>= 5 元），格式化为保留两位小数后打开支付渠道弹窗
 */
const onCustomClick = (): void => {
  if (!authStore.isLogin) {
    notice.warning(t('subscription.loginFirst'))
    return
  }
  if (!hasCustomPlatformAvailable.value) {
    notice.warning(t('subscription.noPlatform'))
    return
  }
  const amount = Number(customAmount.value)
  if (!Number.isFinite(amount) || amount < 5) {
    notice.warning(t('subscription.customMin'))
    return
  }
  openCheckout('custom', 'once', Math.round(amount * 100) / 100)
}

/**
 * 校验指定支付平台在当前待结账档位下是否可用
 * 若为自定义赞助（tier === 'custom'），仅支持提供自定义金额结算的渠道（Patreon 不支持自定义金额）
 *
 * @param {'afdian' | 'stripe' | 'paypal' | 'patreon'} p - 支付渠道标识
 * @returns {boolean} 是否应展示对应支付按钮
 */
const isPlatformAvailable = (p: 'afdian' | 'stripe' | 'paypal' | 'patreon'): boolean => {
  if (!plans.value?.platforms[p]) return false
  if (pendingTier.value?.tier === 'custom') {
    // Patreon 不支持自定义赞助，不展示对应按钮
    if (p === 'patreon') return false
    if (plans.value.customPlatforms && plans.value.customPlatforms[p] === false) return false
  }
  return true
}

/**
 * 当前结算弹窗下是否有至少一个可用渠道
 */
const hasAnyPlatformAvailable = computed<boolean>(() => {
  return (['afdian', 'paypal', 'patreon', 'stripe'] as const).some(p => isPlatformAvailable(p))
})

/**
 * 全站是否至少存在一个支持自定义赞助的渠道
 */
const hasCustomPlatformAvailable = computed<boolean>(() => {
  if (!plans.value) return false
  return (['afdian', 'paypal', 'stripe'] as const).some(p => {
    if (!plans.value?.platforms[p]) return false
    if (plans.value.customPlatforms && plans.value.customPlatforms[p] === false) return false
    return true
  })
})

/**
 * 确认选择支付平台并正式发起下单流程
 * 验证登录态，提交创建订单请求，并在成功后于新窗口打开三方收银台（爱发电 / Stripe / PayPal）
 *
 * @param {'afdian' | 'stripe' | 'paypal'} platform - 用户选择的支付渠道标识
 * @returns {Promise<void>}
 */
const pay = async (platform: 'afdian' | 'stripe' | 'paypal' | 'patreon'): Promise<void> => {
  if (!pendingTier.value || submitting.value) return
  if (!authStore.user?.token) {
    notice.warning(t('subscription.loginFirst'))
    return
  }
  submitting.value = true
  try {
    const payload: CreateOrderParams = {
      tier: pendingTier.value.tier,
      period: pendingTier.value.period,
      platform,
      ...(pendingTier.value.amount !== undefined ? {amount: pendingTier.value.amount} : {})
    }
    const result = await api.createOrder(payload)
    if (result.redirectUrl) {
      window.open(result.redirectUrl, '_blank')
      checkoutDialog.value = false
      await loadMyOrders()
    } else {
      throw new Error('no redirect url')
    }
  } catch (e: any) {
    notice.error(e?.message || t('subscription.checkoutFailed'))
  } finally {
    submitting.value = false
  }
}

/**
 * 格式化 ISO 8601 时间戳为本地化日期字符串
 * 中文环境下显示 `YYYY年M月D日`，其它语言环境下显示 `YYYY-MM-DD`
 *
 * @param {string} iso - ISO 格式时间字符串
 * @returns {string} 格式化后的日期文本
 */
const formatExpiry = (iso: string): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return isZh.value
      ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
      : d.toISOString().slice(0, 10)
}

/**
 * 页面挂载：加载订阅主页数据并启动倒计时定时器，同时注册后退与切页可见性监听
 */
onMounted(async () => {
  await load()

  if (route.query.paid === '1') {
    notice.minimal(t('subscription.paySuccess') || '支付成功，感谢您的赞助支持！', 'success')

    try {
      storage.local.rem('quota.status')
    } catch {
    }

    if (authStore.user?.token) {
      try {
        const orderRes = await api.getMyOrders()
        if (orderRes.pending && orderRes.pending.length > 0) {
          for (const o of orderRes.pending) {
            await api.syncOrder(o.id).catch(() => null)
          }
        }
      } catch {
      }
      await authStore.fetchAccountProfile(true).catch(() => null)
      api.getMyStatus().then(s => myStatus.value = s || {}).catch(() => {
      })
      loadMyOrders()
    }

  } else if (route.query.paid === '0') {
    notice.minimal(t('subscription.payCancelled') || '您已取消本次支付', 'warning')
  }

  // 监听浏览器后退展示与页面切出切回事件，实现订单状态自动同步
  window.addEventListener('pageshow', onPageShow)
  document.addEventListener('visibilitychange', onVisibilityChange)

  // 每秒驱动待支付倒计时
  tickTimer = setInterval(() => {
    nowTick.value = Date.now()
  }, 1000)
})

/**
 * 页面卸载：清理倒计时定时器与事件监听
 */
onUnmounted(() => {
  window.removeEventListener('pageshow', onPageShow)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
})
</script>

<template>
  <div>
    <v-row>
      <v-col cols="12" lg="4">
        <!-- 本月目标进度 -->
        <AffixContainerView :disabled="pendingOrders.length > 0">
          <AffixBoxHasTitleView :offset-top="0">
            <div>
              <p class="opacity-60 mb-1">
                {{ t('subscription.introLine1', {name: t('name')}) }}
              </p>
              <p class="opacity-60 mb-1">
                {{ t('subscription.introLine2', {name: t('name')}) }}
              </p>
              <p class="opacity-60 mb-7">
                {{ t('subscription.introLine3') }}
              </p>

              <v-progress-linear
                  :model-value="progress ? Math.min(100, progress.percent) : 0"
                  color="amber"
                  height="14"
                  class="mb-2">
                <strong class="text-black text-caption"><u class="u">{{ progress?.percent ?? 0 }}</u> %</strong>
              </v-progress-linear>

              <v-row class="d-flex ga-4 text-caption text-medium-emphasis">
                <v-col cols="auto">
                  {{ t('subscription.orderCount') }}：<span class="u">{{ progress?.orderCount ?? 0 }}</span>
                </v-col>
                <v-spacer></v-spacer>
                <v-col cols="auto" v-if="progress">
                  {{ progress.totalCny }} / {{ progress.goalCny }}
                </v-col>
              </v-row>
            </div>

            <template v-slot:title>
              <div class="d-flex align-center ga-2">
                {{ t('subscription.monthlyGoal') }}
              </div>
            </template>
          </AffixBoxHasTitleView>

          <!-- 订阅身份 S -->
          <v-row v-if="activeContributor" class="text-warning my-5">
            <v-col cols="1" class="mr-3">🎉</v-col>
            <v-col>
              {{ t('subscription.youAreContributor', {name: getContributorName(activeContributor.role)}) }}
              <span v-if="activeContributor.expiryTime">
                （{{ t('subscription.expireAt') }} {{ formatExpiry(activeContributor.expiryTime) }}）
              </span>
            </v-col>
          </v-row>
          <!-- 订阅身份 E -->
        </AffixContainerView>

        <div class="my-5"></div>

        <AffixContainerView>
          <AffixBoxHasTitleView :disabled-title="true" v-if="pendingOrders.length">
            <template v-slot:title>
              {{ t('subscription.pendingOrders') }}
            </template>

            <!-- 待支付订单：倒计时 + 取消 / 继续支付 -->
            <div class="mb-4">
              <template v-for="o in pendingOrders" :key="o.id">
                <div class="d-flex align-center flex-wrap ga-3 pb-8">
                  <div class="flex-grow-1">
                    <div class="text-h6 font-weight-medium mb-2">
                      <span class="u">{{ getTierName(o.tier) }}</span>
                    </div>
                    <p class="text-medium-emphasis">
                      {{ o.platform === 'paypal' ? 'PayPal' : (o.platform === 'stripe' ? 'Stripe' : (o.platform === 'patreon' ? 'Patreon' : t('subscription.platformAfdian'))) }}
                      · ¥{{ o.amountCny ?? o.amount }}
                    </p>
                    <div class="text-medium-emphasis mt-1">
                      {{ t('subscription.payExpireIn', {time: formatCountdown(remainingMs(o))}) }}
                    </div>
                  </div>
                  <div class="d-flex align-center flex-wrap ga-2 gap-1 w-100">
                    <v-btn
                        size="small"
                        variant="flat"
                        :loading="continuingOrderId === o.id"
                        prepend-icon="mdi-credit-card-fast-outline"
                        @click="onContinuePay(o)">
                      {{ t('subscription.continuePay') }}
                    </v-btn>

                    <v-spacer></v-spacer>

                    <v-icon-btn
                        variant="text"
                        color="amber"
                        icon="mdi-sync"
                        :loading="syncingOrderId === o.id"
                        :title="t('subscription.syncOrder')"
                        @click="onSyncOrder(o)">
                    </v-icon-btn>
                    <v-icon-btn
                        variant="text"
                        color="red"
                        :loading="cancellingOrderId === o.id"
                        :title="t('subscription.cancelPay')"
                        icon="mdi-close-circle-outline"
                        @click="onCancelOrder(o)">
                    </v-icon-btn>

                  </div>
                </div>
              </template>
            </div>
          </AffixBoxHasTitleView>
        </AffixContainerView>
      </v-col>
      <v-col cols="12" lg="8">
        <!-- 档位卡片 -->
        <v-row class="mb-10">
          <v-col v-for="tierDef in sortedTiers" :key="tierDef.tier" cols="12" md="6" lg="6">
            <v-card rounded="lg"
                    class="h-100"
                    :class="tierDef.tier === '0.1' ? 'border-purple-darken-1' : ''">
              <v-card-title class="py-16 text-center mb-4 text-h4 u"
                            :class="tierDef.tier === '0.1' ? 'bg-purple-darken-4 text-purple-lighten-3' : 'bg-black text-amber'">
                {{ getTierName(tierDef.tier) }}
                <span v-if="Number(myStatus?.tierCounts?.[tierDef.tier]) > 0">
                    {{ getTierActiveCount(tierDef.tier) }}
                  </span>
              </v-card-title>
              <v-card-item>
                <div class="text-h4">
                  {{ tierDef.monthlyCny }}
                  <span class="text-body-2 text-medium-emphasis">
                      / {{ t('subscription.perMonth') }}
                    </span>
                </div>
              </v-card-item>
              <v-card-text class="text-body-2">
                <!-- 身份与特权徽章 S -->
                <div class="d-flex ga-2 flex-wrap mb-3 align-center" v-if="getTierRoleBadge(tierDef)">
                  <v-chip size="small" color="amber" variant="flat" class="card-flavor">
                    <v-icon start :icon="isCoreTier(tierDef) ? 'mdi-shield-crown' : 'mdi-shield-check'"/>
                    {{ getTierRoleBadge(tierDef) }}
                  </v-chip>

                  <!-- 门户展示 -->
                  <v-chip v-if="isCoreTier(tierDef)" size="small" color="amber" variant="flat" class="card-flavor">
                    <v-icon start icon="mdi-web"/>
                    {{ t('subscription.portalDisplay') }}
                  </v-chip>
                </div>
                <!-- 身份与特权徽章 E -->

                <!-- 特权权益列表 S -->
                <div class="d-flex flex-column ga-1 mb-3 text-caption opacity-80">
                  <div class="d-flex align-center ga-1">
                    <v-icon icon="mdi-check-circle-outline" size="14" color="success"/>
                    <span>{{ t('subscription.benefitRole', {role: getTierRoleBadge(tierDef)}) }}</span>
                  </div>
                  <div class="d-flex align-center ga-1">
                    <v-icon icon="mdi-check-circle-outline" size="14" color="success"/>
                    <span>{{ t(`subscription.quotaMultipliers.${tierDef.tier}`) }}</span>
                  </div>
                  <div class="d-flex align-center ga-1">
                    <v-icon icon="mdi-check-circle-outline" size="14" color="success"/>
                    <span>{{ t(`subscription.uploadSize.${tierDef.tier}`) }}</span>
                  </div>
                  <div class="d-flex align-center ga-1">
                    <v-icon icon="mdi-check-circle-outline" size="14" color="success"/>
                    <span>{{ t('subscription.benefitAvatar') }}</span>
                  </div>
                  <div class="d-flex align-center ga-1">
                    <v-icon icon="mdi-check-circle-outline" size="14" color="success"/>
                    <span>{{ t('subscription.benefitNoAds') }}</span>
                  </div>
                  <div v-if="isCoreTier(tierDef)" class="d-flex align-center ga-1">
                    <v-icon icon="mdi-check-circle-outline" size="14" color="success"/>
                    <span>{{ t('subscription.benefitPortal') }}</span>
                  </div>
                </div>
                <!-- 特权权益列表 E -->

                <div class="opacity-60">
                  {{ getTierDesc(tierDef.tier) }}
                </div>
              </v-card-text>
              <v-divider></v-divider>
              <v-card-actions>
                <v-spacer></v-spacer>
                <v-btn variant="text"
                       :disabled="!authStore.isLogin"
                       :title="!authStore.isLogin ? t('subscription.loginFirst') : undefined"
                       @click="onTierClick(tierDef)">
                  {{ t('subscription.subscribe') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-col>

          <!-- 一次性自定义 -->
          <v-col cols="12" md="6" lg="6">
            <v-card rounded="lg" dashed class="h-100">
              <v-card-title class="py-10 text-center bg-black mb-4 text-amber text-h4 u">
                <div>
                  <v-icon icon="mdi-gift-outline"></v-icon>
                </div>
                {{ t('subscription.tiers.custom.name') }}
              </v-card-title>
              <v-card-text>
                <v-number-input v-model="customAmount"
                                type="number"
                                :min="5"
                                class="mt-3"
                                :disabled="!authStore.isLogin || !hasCustomPlatformAvailable"
                                :label="t('subscription.customAmount')"
                                hide-details></v-number-input>

                <div class="mt-5 text-body-2 text-medium-emphasis">
                  {{ t('subscription.customRule') }}
                </div>
                <div class="mt-2 text-medium-emphasis">
                  {{ t('subscription.tiers.custom.desc') }}
                </div>
              </v-card-text>
              <v-divider></v-divider>
              <v-card-actions>
                <v-spacer></v-spacer>
                <v-btn variant="text"
                       :disabled="!authStore.isLogin || !hasCustomPlatformAvailable"
                       :title="!authStore.isLogin ? t('subscription.loginFirst') : (!hasCustomPlatformAvailable ? t('subscription.noPlatform') : undefined)"
                       @click="onCustomClick">
                  {{ t('subscription.donateOnce') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-col>
        </v-row>

        <!-- 订阅与赞助规则说明 S -->
        <AffixBoxHasTitleView>
          <template v-slot:title>
            {{ t('subscription.rules.title') }}
          </template>

          <v-row>
            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.downgradeTitle') }}
                  </div>
                  <div class="opacity-70">{{ t('subscription.rules.downgradeDesc') }}</div>
                </div>
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.quotaTitle') }}
                  </div>
                  <div class="opacity-70">{{ t('subscription.rules.quotaDesc') }}</div>
                </div>
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.refundTitle') }}
                  </div>
                  <div class="opacity-70">{{ t('subscription.rules.refundDesc') }}</div>
                </div>
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.onceTitle') }}
                  </div>
                  <div class="opacity-70">{{ t('subscription.rules.onceDesc') }}</div>
                </div>
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.repeatTitle') }}
                  </div>
                  <div class="opacity-70">{{ t('subscription.rules.repeatDesc') }}</div>
                </div>
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.currencyTitle') }}
                  </div>
                  <div class="opacity-70">{{ t('subscription.rules.currencyDesc') }}</div>
                </div>
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="d-flex ga-2">
                <div>
                  <div class="font-weight-bold mb-1 text-white">
                    {{ t('subscription.rules.contactTitle') }}
                  </div>
                  <div class="opacity-70">
                    {{ t('subscription.rules.contactDescPrefix') }}
                    <a href="mailto:glow-prow@cabbagelol.net" class="text-amber text-decoration-none">glow-prow@cabbagelol.net</a>
                    {{ t('subscription.rules.contactDescSuffix') }}
                  </div>
                </div>
              </div>
            </v-col>
          </v-row>
        </AffixBoxHasTitleView>
        <!-- 订阅与赞助规则说明 E -->
      </v-col>
    </v-row>

    <!-- 支付平台选择弹窗 S -->
    <v-dialog v-model="checkoutDialog" max-width="460">
      <v-card border class="bg-grey-darken-4 pa-2">
        <v-card-title class="py-10 border rounded-lg text-center bg-black mb-4 text-amber text-h5 u">
          <v-icon size="80" class="mb-2">mdi-lightning-bolt</v-icon>
          <p>{{ pendingTier ? getTierName(pendingTier.tier) : '' }}</p>
        </v-card-title>
        <v-card-text>
          <div class="text-h4 mb-3">
            {{ pendingTier?.amount }}
            <span class="text-body-2 text-medium-emphasis">
              · {{
                pendingTier?.period === 'monthly' ? t('subscription.perMonth') : t('subscription.once')
              }}
            </span>
          </div>
          <v-divider></v-divider>
          <div class="text-body-2 text-medium-emphasis my-2">
            {{ t('subscription.choosePlatform') }}
          </div>
          <div class="d-flex ga-3 flex-wrap">
            <v-btn v-if="isPlatformAvailable('afdian')"
                   :disabled="submitting"
                   variant="tonal"
                   @click="pay('afdian')">
              {{ t('subscription.platformAfdian') }}
            </v-btn>
            <v-btn v-if="isPlatformAvailable('paypal')"
                   :disabled="submitting"
                   variant="tonal"
                   @click="pay('paypal')">
              PayPal
            </v-btn>
            <v-btn v-if="isPlatformAvailable('patreon')"
                   :disabled="submitting"
                   variant="tonal"
                   @click="pay('patreon')">
              Patreon
            </v-btn>
            <v-btn v-if="isPlatformAvailable('stripe')"
                   :disabled="submitting"
                   variant="tonal"
                   @click="pay('stripe')">
              Stripe
            </v-btn>
          </div>
          <v-alert v-if="!hasAnyPlatformAvailable"
                   type="warning" variant="text" density="compact" class="mt-3">
            {{ t('subscription.noPlatform') }}
          </v-alert>
        </v-card-text>
        <v-card-actions class="px-4 pb-4">
          <v-spacer></v-spacer>
          <v-btn variant="tonal" color="amber" @click="checkoutDialog = false">{{ t('subscription.cancel') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <!-- 支付平台选择弹窗 E -->
  </div>
</template>
