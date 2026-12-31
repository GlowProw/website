<script setup lang="ts">
import {Editor} from "@tiptap/vue-3";
import {computed, onBeforeUnmount, ref, watch} from "vue";
import {useI18n} from "vue-i18n";

import {useVideoApi} from "@/assets/sripts/api/video_service";
import type {NormalizeVideoResult} from "@/assets/types/Video";

import {normalizeVideoUrl} from "./textarea/video/index";

const props = defineProps({
      editor: {
        type: Editor,
      }
    }),
    {t} = useI18n(),
    emit = defineEmits(['finish', 'close'])

const videoApi = useVideoApi()

let show = ref(false),
    data = ref({
      src: ''
    })

// 短链接经服务端展开后的真实地址
const shortLinkTarget = ref('')
// 短链接解析中标记
const isResolving = ref(false)
// 短链接解析失败标记
const resolveFailed = ref(false)
let resolveTimer: ReturnType<typeof setTimeout> | null = null
let resolveSeq = 0

// 输入内容的直接解析结果，短链接会标记为待展开
const normalized = computed(() => normalizeVideoUrl(data.value.src))

// 最终解析结果，短链接展开成功后按真实地址重新解析
const resolved = computed<NormalizeVideoResult>(() => {
  if (normalized.value.reason === 'shortLink' && shortLinkTarget.value) {
    return normalizeVideoUrl(shortLinkTarget.value)
  }
  return normalized.value
})

// 表单错误提示，覆盖无法识别、不支持与短链接解析失败等情况
const errorMessage = computed(() => {
  const raw = data.value.src.trim()
  if (!raw) return ''
  if (normalized.value.reason === 'shortLink' && !shortLinkTarget.value) {
    if (resolveFailed.value) return t('videoEmbed.shortLinkFailed')
    if (isResolving.value) return t('videoEmbed.shortLinkResolving')
    return ''
  }
  if (resolved.value.ok) return ''
  if (normalized.value.reason === 'unsupported') return t('videoEmbed.unsupported')
  if (normalized.value.reason === 'invalid') return t('videoEmbed.invalid')
  return ''
})

// 提交按钮可用状态，短链接待展开时允许点击触发解析
const canSubmit = computed(() => {
  if (isResolving.value || resolveFailed.value) return false
  if (normalized.value.reason === 'shortLink' && !shortLinkTarget.value) return true
  return resolved.value.ok
})

/**
 * 清除待执行的短链接解析定时器
 */
const clearResolveTimer = () => {
  if (resolveTimer) {
    clearTimeout(resolveTimer)
    resolveTimer = null
  }
}

/**
 * 重置短链接解析状态，并让进行中的旧请求失效
 */
const resetResolveState = () => {
  clearResolveTimer()
  resolveSeq += 1
  shortLinkTarget.value = ''
  resolveFailed.value = false
  isResolving.value = false
}

/**
 * 调用服务端展开短链接并返回最终解析结果
 * @param shortUrl 待展开的短链接
 */
const resolveShortLinkNow = async (shortUrl: string): Promise<NormalizeVideoResult> => {
  if (!shortUrl) return {ok: false, reason: 'invalid'}
  const seq = ++resolveSeq
  isResolving.value = true
  resolveFailed.value = false
  const target = await videoApi.resolveShortLink(shortUrl)
  // 输入已变化时丢弃过期结果
  if (seq !== resolveSeq) return resolved.value
  isResolving.value = false
  if (!target) {
    resolveFailed.value = true
    return {ok: false, reason: 'shortLink', shortUrl}
  }
  shortLinkTarget.value = target
  return normalizeVideoUrl(target)
}

watch(() => data.value.src, () => {
  resetResolveState()
  const result = normalized.value
  if (result.reason === 'shortLink' && result.shortUrl) {
    const shortUrl = result.shortUrl
    resolveTimer = setTimeout(() => {
      resolveShortLinkNow(shortUrl)
    }, 350)
  }
})

onBeforeUnmount(() => {
  clearResolveTimer()
  resolveSeq += 1
})

/**
 * 提交表单，短链接会先等待展开完成
 */
const onFinish = async () => {
  if (isResolving.value) return
  let result = resolved.value
  if (normalized.value.reason === 'shortLink' && !shortLinkTarget.value) {
    clearResolveTimer()
    result = await resolveShortLinkNow(normalized.value.shortUrl || '')
  }
  if (!result.ok || !result.url) return

  onPanelToggle()
  emit('finish', result.url)
}

/**
 * 打开面板
 * @param src 待编辑的视频地址
 */
const openPanel = (src?: string) => {
  onPanelToggle()
  const nextSrc = src || ''
  if (data.value.src === nextSrc) {
    resetResolveState()
    const result = normalized.value
    if (result.reason === 'shortLink' && result.shortUrl) {
      resolveShortLinkNow(result.shortUrl)
    }
    return
  }
  data.value.src = nextSrc
}

/**
 * 面板开关
 */
const onPanelToggle = () => {
  show.value = !show.value

  if (show.value === false)
    emit('close')
}

/**
 * 关闭面板
 */
const onClose = () => {
  onPanelToggle()
  emit('close')
}

defineExpose({
  openPanel,
  onPanelToggle,
  onClose,
})

defineOptions({
  name: 'VideoView'
})
</script>

<template>
  <v-dialog v-model="show"
            class="video"
            :transitionNames="['fade']"
            :width="600"
            :mask="true"
            :closable="true"
            @update:modelValue="(status) => !status ? $emit('close') : null"
            sticky
            transfer
            footer-hide>
    <v-card border rounded="lg">
      <v-card-title class="py-10 text-center bg-black rounded-lg ma-2 mb-4">
        <v-icon size="80">mdi-video</v-icon>
      </v-card-title>
      <v-card-text>
        <!-- 播放器预览 S -->
        <div v-if="resolved.ok && resolved.embed" class="video-embed-preview mb-2">
          <video v-if="resolved.direct"
                 :src="resolved.url"
                 controls
                 playsinline
                 class="video-direct-preview"></video>
          <iframe v-else :src="resolved.url"
                  class="border-0 w-100"
                  allow="fullscreen; picture-in-picture"
                  allowfullscreen
                  sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms allow-fullscreen"
                  referrerpolicy="no-referrer-when-downgrade"></iframe>
        </div>
        <!-- 播放器预览 E -->

        <!-- 外链卡片提示 S -->
        <div v-else-if="resolved.ok && !resolved.embed" class="video-external-preview mb-2">
          <v-card variant="tonal" color="amber" class="pa-3 d-flex align-center ga-2">
            <v-icon icon="mdi-open-in-new" size="22" color="amber-darken-1"></v-icon>
            <span class="text-body-2">{{ t('videoEmbed.externalHint') }}</span>
          </v-card>
        </div>
        <!-- 外链卡片提示 E -->

        <v-text-field v-model="data.src"
                      maxlength="2048"
                      :label="t('videoEmbed.label')"
                      :hint="t('videoEmbed.hint')"
                      persistent-hint
                      :error-messages="errorMessage"
                      :loading="isResolving"
                      @keyup.enter="onFinish"/>
      </v-card-text>

      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="onPanelToggle">{{ t('basic.button.cancel') }}</v-btn>
        <v-btn color="amber" :disabled="!canSubmit" :loading="isResolving" @click="onFinish">{{ t('basic.button.submit') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">
.video-embed-preview {
  border-radius: 8px;
  overflow: hidden;
  background: #000;

  iframe {
    display: block;
    aspect-ratio: 16 / 9;
    height: auto;
    min-height: 0;
  }

  .video-direct-preview {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    background: #000;
    object-fit: contain;
  }
}
</style>
