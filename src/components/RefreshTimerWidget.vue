<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";

import {storage} from "@/assets/sripts";
import type {
  RefreshTimerChangePayload,
  RefreshTimerCountMode,
  RefreshTimerProps,
  RefreshTimerSettings,
  RefreshTimerUnit,
} from "@/assets/types/Timer";

import StandardDialog from "@/components/StandardDialog.vue";

const DEFAULT_SETTINGS: RefreshTimerSettings = {
  interval: 30,
  unit: "second",
  countMode: "forever",
  customCount: 10,
};

const props = withDefaults(defineProps<RefreshTimerProps>(), {
  modelValue: () => ({interval: 30, unit: "second", countMode: "forever", customCount: 10}),
  playing: false,
  disabled: false,
  variant: "tonal",
  density: "comfortable",
  divided: false,
});

const emit = defineEmits<{
  (e: "update:modelValue", value: RefreshTimerSettings): void;
  (e: "update:playing", value: boolean): void;
  (e: "change", payload: RefreshTimerChangePayload): void;
  (e: "play"): void;
  (e: "stop"): void;
  (e: "tick"): void;
  (e: "finished"): void;
}>();

const {t} = useI18n();

const COUNT_MODES: RefreshTimerCountMode[] = ["forever", "1", "10", "100", "custom"];

/**
 * 规范化定时器配置
 *
 * @param raw 原始配置数据
 */
const normalizeSettings = (raw: any): RefreshTimerSettings => {
  const interval = Math.max(1, Math.floor(Number(raw?.interval) || DEFAULT_SETTINGS.interval));
  const unit: RefreshTimerUnit = raw?.unit === "minute" ? "minute" : "second";
  const rawMode = String(raw?.countMode || "forever");
  const countMode = (COUNT_MODES.includes(rawMode as RefreshTimerCountMode)
      ? rawMode
      : "forever") as RefreshTimerCountMode;
  const customCount = Math.max(1, Math.floor(Number(raw?.customCount) || DEFAULT_SETTINGS.customCount));
  return {interval, unit, countMode, customCount};
};

const storageKey = computed(() => `timer.${props.id}`);

const settings = ref<RefreshTimerSettings>(normalizeSettings(props.modelValue));
const isPlaying = ref(false);
const executedCount = ref(0);

const dialogOpen = ref(false);
const draft = ref<RefreshTimerSettings>({...settings.value});
const draftError = ref("");

let timerHandle: number | null = null;

const unitOptions = computed<Array<{ title: string; value: RefreshTimerUnit }>>(() => [
  {title: t("timer.second"), value: "second"},
  {title: t("timer.minute"), value: "minute"},
]);

/**
 * 当前配置对应的执行次数上限
 */
const totalCount = computed<number>(() => {
  if (settings.value.countMode === "forever") return Infinity;
  if (settings.value.countMode === "custom") {
    return Math.max(1, Math.floor(Number(settings.value.customCount) || 1));
  }
  return Number(settings.value.countMode) || Infinity;
});

/**
 * 当前配置对应的间隔毫秒数
 */
const intervalMs = computed<number>(() => {
  const value = Math.max(1, Number(settings.value.interval) || 1);
  return value * (settings.value.unit === "minute" ? 60000 : 1000);
});

/**
 * 通知外部配置或播放状态发生变化
 */
const emitChange = () => {
  emit("change", {
    settings: {...settings.value},
    playing: isPlaying.value,
  });
};

/**
 * 清除当前定时器
 */
const clearTimer = () => {
  if (timerHandle !== null) {
    window.clearTimeout(timerHandle);
    timerHandle = null;
  }
};

/**
 * 执行一次定时回调并处理执行次数上限
 */
const executeTick = () => {
  if (!isPlaying.value) return;
  executedCount.value += 1;
  emit("tick");
  if (executedCount.value >= totalCount.value) {
    finishPlayback();
  }
};

/**
 * 安排下一次定时回调
 */
const scheduleNext = () => {
  clearTimer();
  if (!isPlaying.value) return;
  timerHandle = window.setTimeout(() => {
    timerHandle = null;
    if (!isPlaying.value) return;
    if (document.hidden) {
      scheduleNext();
      return;
    }
    executeTick();
    if (isPlaying.value) scheduleNext();
  }, intervalMs.value);
};

/**
 * 结束播放（达到执行次数上限）
 */
const finishPlayback = () => {
  clearTimer();
  isPlaying.value = false;
  emit("update:playing", false);
  emit("finished");
  emitChange();
};

/**
 * 开始播放定时器
 */
const play = () => {
  if (props.disabled || isPlaying.value) return;
  clearTimer();
  executedCount.value = 0;
  isPlaying.value = true;
  emit("update:playing", true);
  emit("play");
  emitChange();
  executeTick();
  if (isPlaying.value) {
    scheduleNext();
  }
};

/**
 * 停止播放定时器
 */
const stop = () => {
  if (!isPlaying.value) {
    clearTimer();
    return;
  }
  clearTimer();
  isPlaying.value = false;
  emit("update:playing", false);
  emit("stop");
  emitChange();
};

/**
 * 切换播放与停止状态
 */
const toggle = () => {
  if (isPlaying.value) {
    stop();
  } else {
    play();
  }
};

/**
 * 打开定时器设置弹窗
 */
const openSettings = () => {
  draft.value = {...settings.value};
  draftError.value = "";
  dialogOpen.value = true;
};

/**
 * 保存定时器设置
 */
const saveSettings = () => {
  const interval = Number(draft.value.interval);
  if (!Number.isFinite(interval) || interval < 1) {
    draftError.value = t("timer.invalidInterval");
    return;
  }
  const customCount = Number(draft.value.customCount);
  if (draft.value.countMode === "custom" && (!Number.isFinite(customCount) || customCount < 1)) {
    draftError.value = t("timer.invalidCount");
    return;
  }

  const next = normalizeSettings({
    ...draft.value,
    interval,
    customCount,
  });
  settings.value = next;
  storage.local.set(storageKey.value, next);
  emit("update:modelValue", next);
  emitChange();
  dialogOpen.value = false;

  if (isPlaying.value) {
    clearTimer();
    executedCount.value = 0;
    scheduleNext();
  }
};

/**
 * 页面可见性变化时补执行一次并重置调度
 */
const onVisibilityChange = () => {
  if (!isPlaying.value || document.hidden) return;
  clearTimer();
  executeTick();
  if (isPlaying.value) {
    scheduleNext();
  }
};

watch(() => props.modelValue, (value) => {
  if (!value) return;
  const next = normalizeSettings(value);
  if (JSON.stringify(next) === JSON.stringify(settings.value)) return;
  settings.value = next;
}, {deep: true});

watch(() => props.playing, (value) => {
  if (value === isPlaying.value) return;
  if (value) {
    play();
  } else {
    stop();
  }
});

onMounted(() => {
  const saved = storage.local.get(storageKey.value);
  if (saved.code === 0 && saved.data?.value) {
    const loaded = normalizeSettings(saved.data.value);
    settings.value = loaded;
    emit("update:modelValue", loaded);
  }
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (props.playing && !isPlaying.value) {
    play();
  }
});

onBeforeUnmount(() => {
  clearTimer();
  document.removeEventListener("visibilitychange", onVisibilityChange);
});

defineExpose({
  play,
  stop,
  toggle,
  openSettings,
  settings,
  isPlaying,
  executedCount,
});

defineOptions({
  name: "RefreshTimerWidget",
});
</script>

<template>
  <v-btn-group
      class="refresh-timer-widget"
      :variant="variant"
      :density="density"
      :size="size"
      :color="color"
      :rounded="rounded"
      :divided="divided">
    <v-btn
        class="px-10"
        :color="isPlaying ? 'error' : ''"
        icon
        :disabled="disabled"
        :title="isPlaying ? t('timer.stop') : t('timer.play')"
        :aria-label="isPlaying ? t('timer.stop') : t('timer.play')"
        @click="toggle">
      <v-icon :icon="isPlaying ? 'mdi-stop' : 'mdi-timer-play'"/>
    </v-btn>

    <v-divider vertical></v-divider>

    <v-btn
        icon
        class="px-5"
        :title="t('timer.settingsBtn')"
        :aria-label="t('timer.settingsBtn')"
        @click="openSettings">
      <v-icon icon="mdi-cog-outline"/>
    </v-btn>

    <StandardDialog
        v-model="dialogOpen"
        :title="t('timer.title')"
        icon="mdi-timer-cog-outline"
        :max-width="440">
      <div class="d-flex ga-3 align-start">
        <v-text-field
            v-model.number="draft.interval"
            type="number"
            min="1"
            :label="t('timer.interval')"
            density="compact"
            variant="outlined"
            hide-details></v-text-field>
        <v-select
            v-model="draft.unit"
            :items="unitOptions"
            item-title="title"
            item-value="value"
            :label="t('timer.unit')"
            density="compact"
            variant="outlined"
            hide-details
            style="max-width: 130px;"></v-select>
      </div>

      <div class="text-caption text-medium-emphasis mt-4 mb-2">{{ t('timer.executions') }}</div>
      <v-btn-toggle
          v-model="draft.countMode"
          mandatory
          color="amber"
          density="compact"
          variant="outlined"
          class="d-flex flex-wrap">
        <v-btn value="forever" size="small">{{ t('timer.forever') }}</v-btn>
        <v-btn value="1" size="small">{{ t('timer.once') }}</v-btn>
        <v-btn value="10" size="small">{{ t('timer.times', {count: 10}) }}</v-btn>
        <v-btn value="100" size="small">{{ t('timer.times', {count: 100}) }}</v-btn>
        <v-btn value="custom" size="small">{{ t('timer.custom') }}</v-btn>
      </v-btn-toggle>

      <v-text-field
          v-if="draft.countMode === 'custom'"
          v-model.number="draft.customCount"
          type="number"
          min="1"
          :label="t('timer.customCount')"
          density="compact"
          variant="outlined"
          hide-details
          class="mt-3"></v-text-field>

      <p v-if="draftError" class="text-error text-caption mt-2 mb-0">{{ draftError }}</p>

      <template v-slot:actions>
        <v-spacer></v-spacer>
        <v-btn variant="text" @click="dialogOpen = false">{{ t('basic.button.cancel') }}</v-btn>
        <v-btn variant="tonal" color="amber" @click="saveSettings">{{ t('basic.button.save') }}</v-btn>
      </template>
    </StandardDialog>
  </v-btn-group>
</template>
