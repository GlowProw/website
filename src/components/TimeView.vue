<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, useAttrs, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute, useRouter} from "vue-router";

import {
  activeTimezone,
  formatTimestampByPattern,
  formatTimezoneDifference,
  getSystemTimezone,
  getTimezoneOffsetString,
  getTimezoneOptions,
  getUserTimezone,
  item_card_tooltip_manager,
  normalizeTimestamp,
  syncTimezoneFromStorage,
  type TimeDisplayFormat,
} from "@/assets/sripts";
import {useTooltipFollow} from "@/assets/sripts/use_tooltip_follow";
import type {TimeMap} from "@/assets/types/Codex";

import Time from "@/components/Time.vue";

const props = withDefaults(defineProps<{
  time?: string | number | Date;
  trigger?: string;
  relative?: boolean;
  format?: string;
}>(), {
  trigger: "click",
  relative: false,
  format: "datetime",
});

const attrs = useAttrs();
const {t, locale} = useI18n();
const router = useRouter();
const route = useRoute();
const {tooltipPos, onMouseMove, onMouseEnter} = useTooltipFollow();

// 指针在触发器与卡片之间移动的防抖延迟（毫秒）
const CLOSE_BUFFER_DELAY = 200;
// 组件唯一标识，用于全局悬浮卡片互斥关闭管理
const instanceId = Symbol("TimeView");

// 悬浮卡片开关状态
const open = ref(false);
// 当前对比的目标时区（默认跟随高级设置时区或本机时区，可在卡片内自由切换）
const selectedTimezone = ref<string>(activeTimezone.value || getUserTimezone());
// 当前选中的日期时间格式
const selectedFormat = ref<TimeDisplayFormat>(props.format === "date" ? "dateOnly" : "standard");
// 原始值下拉展示项标识
const primitiveValue = ref<"primitive" | "primitiveDateString" | "unixSeconds">("primitive");

// 卡片内下拉菜单展开状态，防止选择下拉项时误关悬浮卡片
const timezoneMenuOpen = ref(false);
const formatMenuOpen = ref(false);
const primitiveMenuOpen = ref(false);

const activatorRef = ref<HTMLElement | null>(null);
const contentRef = ref<HTMLElement | null>(null);

let isInsideActivator = false;
let isInsideContent = false;
let latchedBySubMenu = false;
let closeTimer: number | null = null;

/**
 * 是否存在正在展开的子级下拉菜单
 */
const hasActiveSubMenu = computed(() =>
    timezoneMenuOpen.value || formatMenuOpen.value || primitiveMenuOpen.value
);

/**
 * 清理传入时间文本中的换行与 HTML 空白实体
 *
 * @param rawTime 原始时间输入
 * @returns 清理后的字符串表示
 */
const formatRawInputText = (rawTime: string | number | Date): string => {
  if (rawTime instanceof Date) {
    return rawTime.toISOString();
  }
  return String(rawTime)
      .replaceAll("\n", " ")
      .replaceAll("&nbsp;", " ")
      .trim();
};

/**
 * 解析后的毫秒时间戳
 */
const resolvedTimestamp = computed<number>(() => {
  if (props.time === undefined || props.time === null || props.time === "") return 0;
  return normalizeTimestamp(props.time);
});

/**
 * 可切换的目标时区选项列表（包含预设时区、本机时区与当前选中时区）
 */
const timezoneItems = computed(() => {
  const refDate = resolvedTimestamp.value ? new Date(resolvedTimestamp.value) : new Date();
  const baseList = getTimezoneOptions().map((opt) => ({
    value: opt.value,
    title: opt.title,
    shortLabel: `[${getTimezoneOffsetString(opt.value, refDate)}] ${opt.value}`,
  }));

  const currentTz = selectedTimezone.value;
  if (currentTz && !baseList.some((item) => item.value === currentTz)) {
    const offset = getTimezoneOffsetString(currentTz, refDate);
    baseList.unshift({
      value: currentTz,
      title: `[${offset}] ${currentTz}`,
      shortLabel: `[${offset}] ${currentTz}`,
    });
  }
  return baseList;
});

/**
 * 可切换的日期格式选项列表（附带当前目标时区下的实时预览）
 */
const dateFormatItems = computed(() => {
  const ts = resolvedTimestamp.value || Date.now();
  const tz = selectedTimezone.value || getUserTimezone();
  const loc = locale.value;
  const patterns: TimeDisplayFormat[] = [
    "standard",
    "localeFull",
    "slash12h",
    "isoOffset",
    "dateOnly",
  ];

  return patterns.map((pattern) => ({
    value: pattern,
    title: t(`detail.dateView.formats.${pattern}`),
    preview: formatTimestampByPattern(ts, pattern, tz, loc),
  }));
});

/**
 * 计算本机时区到对应目标时区的转换详情映射
 */
const timeMap = computed<TimeMap | null>(() => {
  const ts = resolvedTimestamp.value;
  if (!ts || props.time === undefined || props.time === null || props.time === "") {
    return null;
  }

  const dateObj = new Date(ts);
  const sysTz = getSystemTimezone();
  const targetTz = selectedTimezone.value || activeTimezone.value || sysTz;
  const currentLocale = locale.value;
  const fmt = selectedFormat.value;

  return {
    primitive: formatRawInputText(props.time),
    primitiveDateString: dateObj.toISOString(),
    unixSeconds: String(Math.floor(ts / 1000)),
    systemTimezone: sysTz,
    systemOffset: getTimezoneOffsetString(sysTz, dateObj),
    systemFormatted: formatTimestampByPattern(ts, fmt, sysTz, currentLocale),
    targetTimezone: targetTz,
    targetOffset: getTimezoneOffsetString(targetTz, dateObj),
    targetFormatted: formatTimestampByPattern(ts, fmt, targetTz, currentLocale),
    timezoneDiff: formatTimezoneDifference(sysTz, targetTz, dateObj),
  };
});

/**
 * 原始值下拉切换项列表
 */
const primitiveOptions = computed(() => {
  if (!timeMap.value) return [];
  return [
    {
      title: t("detail.dateView.primitives.primitive"),
      value: "primitive",
      subtitle: timeMap.value.primitive,
    },
    {
      title: t("detail.dateView.primitives.primitiveDateString"),
      value: "primitiveDateString",
      subtitle: timeMap.value.primitiveDateString,
    },
    {
      title: t("detail.dateView.primitives.unixSeconds"),
      value: "unixSeconds",
      subtitle: timeMap.value.unixSeconds,
    },
  ];
});

/**
 * 当前选中的原始值文本
 */
const selectedPrimitiveText = computed(() => {
  if (!timeMap.value) return "";
  if (primitiveValue.value === "primitiveDateString") {
    return timeMap.value.primitiveDateString;
  }
  if (primitiveValue.value === "unixSeconds") {
    return timeMap.value.unixSeconds;
  }
  return timeMap.value.primitive;
});

/**
 * 清除延迟关闭定时器
 */
const clearCloseTimer = () => {
  if (closeTimer !== null) {
    window.clearTimeout(closeTimer);
    closeTimer = null;
  }
};

/**
 * 点击卡片及下拉浮层外部时关闭悬浮卡片
 *
 * @param event 指针事件
 */
const onDocumentPointerDown = (event: PointerEvent) => {
  if (hasActiveSubMenu.value) return;
  const target = event.target as HTMLElement | null;
  if (!target) return;
  if (contentRef.value?.contains(target)) return;
  if (activatorRef.value?.contains(target)) return;
  if (target.closest(".v-overlay__content")) return;
  onClose();
};

/**
 * 关闭悬浮卡片并清理事件与全局状态
 */
const onClose = () => {
  clearCloseTimer();
  timezoneMenuOpen.value = false;
  formatMenuOpen.value = false;
  primitiveMenuOpen.value = false;
  latchedBySubMenu = false;
  isInsideActivator = false;
  isInsideContent = false;
  if (open.value) {
    open.value = false;
  }
  item_card_tooltip_manager.closeTooltip(instanceId);
  document.removeEventListener("pointerdown", onDocumentPointerDown, true);
};

/**
 * 打开悬浮卡片并向全局互斥管理器注册
 */
const openTooltip = () => {
  syncTimezoneFromStorage();
  item_card_tooltip_manager.openTooltip(instanceId, onClose);
  if (!open.value) {
    open.value = true;
  }
  document.addEventListener("pointerdown", onDocumentPointerDown, true);
};

/**
 * 检查指针是否已完全离开触发器与卡片，满足条件时延迟收起
 */
const checkLeaveAndClose = () => {
  clearCloseTimer();
  closeTimer = window.setTimeout(() => {
    if (!isInsideActivator && !isInsideContent && !hasActiveSubMenu.value && !latchedBySubMenu) {
      onClose();
    }
  }, CLOSE_BUFFER_DELAY);
};

/**
 * 指针移入触发器时定位初始坐标并展开卡片
 *
 * @param event 鼠标或指针事件
 */
const onActivatorEnter = (event: PointerEvent | MouseEvent) => {
  if ("pointerType" in event && event.pointerType === "touch") return;
  clearCloseTimer();
  isInsideActivator = true;
  onMouseEnter(event as MouseEvent);
  openTooltip();
};

/**
 * 指针在触发器上移动时实时更新跟随坐标
 *
 * @param event 鼠标或指针事件
 */
const onActivatorMove = (event: PointerEvent | MouseEvent) => {
  if ("pointerType" in event && event.pointerType === "touch") return;
  isInsideActivator = true;
  onMouseMove(event as MouseEvent);
  if (!open.value) {
    openTooltip();
  }
};

/**
 * 指针移出触发器时触发离开检测
 *
 * @param event 鼠标或指针事件
 */
const onActivatorLeave = (event: PointerEvent | MouseEvent) => {
  if ("pointerType" in event && event.pointerType === "touch") return;
  isInsideActivator = false;
  checkLeaveAndClose();
};

/**
 * 指针进入悬浮卡片内容区域时保持展开
 */
const onContentEnter = () => {
  clearCloseTimer();
  isInsideContent = true;
  latchedBySubMenu = false;
};

/**
 * 指针离开悬浮卡片内容区域时检查收起
 */
const onContentLeave = () => {
  isInsideContent = false;
  if (!hasActiveSubMenu.value && !latchedBySubMenu) {
    checkLeaveAndClose();
  }
};

/**
 * 合并激活器事件属性，确保鼠标跟随与卡片内下拉交互互不冲突
 *
 * @param base Vuetify 注入的基础激活器属性
 * @returns 合并后的属性对象
 */
const onBuildActivatorProps = (base: Record<string, any>): Record<string, any> => {
  const merged: Record<string, any> = {...base};
  for (const key of [
    "onMouseenter",
    "onMouseleave",
    "onPointerenter",
    "onPointerleave",
    "onFocus",
    "onBlur",
  ]) {
    delete merged[key];
  }
  Object.assign(merged, {
    onPointerenter: onActivatorEnter,
    onMouseenter: onActivatorEnter,
    onPointermove: onActivatorMove,
    onMousemove: onActivatorMove,
    onPointerleave: onActivatorLeave,
    onMouseleave: onActivatorLeave,
  });
  return merged;
};

/**
 * 跳转至「高级设置 → 时区设置」页面并收起悬浮卡片
 */
const onGoToTimezoneSettings = () => {
  onClose();
  const currentLang = (route.params.lang as string) || locale.value;
  router.push({
    name: "PortalSettingAdvanced",
    params: currentLang ? {lang: currentLang} : undefined,
    hash: "#timezone",
  });
};

watch(hasActiveSubMenu, (menuOpen) => {
  if (menuOpen) {
    clearCloseTimer();
    latchedBySubMenu = true;
  }
});

watch(activeTimezone, (nextTz) => {
  if (nextTz) {
    selectedTimezone.value = nextTz;
  }
});

watch(() => props.format, (nextFmt) => {
  selectedFormat.value = nextFmt === "date" ? "dateOnly" : "standard";
});

onMounted(() => {
  syncTimezoneFromStorage();
  selectedTimezone.value = activeTimezone.value || getUserTimezone();
});

onBeforeUnmount(onClose);

defineOptions({
  name: "TimeView",
  inheritAttrs: false,
});
</script>

<template>
  <v-tooltip
      v-model="open"
      :z-index="2500"
      :eager="false"
      scroll-strategy="close"
      :transition="false"
      location="right top"
      min-width="460"
      max-width="520"
      interactive
      class="item-card"
      content-class="pa-0 bg-transparent"
      :offset="[40, 0]"
      :target="[tooltipPos.x, tooltipPos.y]">
    <template v-slot:activator="{ props: activatorProps }">
      <u
          ref="activatorRef"
          v-bind="onBuildActivatorProps({...attrs, ...activatorProps})"
          class="time-view-trigger spelling time-view singe-line">
        <slot></slot>
        <Time :time="time" :relative="relative" :format="format" />
      </u>
    </template>

    <!-- 时间转换悬浮卡片 S -->
    <div
        v-if="open && time && timeMap"
        ref="contentRef"
        @pointerenter="onContentEnter"
        @pointerleave="onContentLeave">
      <v-card border class="time-view-card elevation-24 overflow-hidden bg-grey-darken-4 pa-2">
        <!-- 顶部栏 S -->
        <div class="time-view-header border rounded-lg bg-black position-relative py-6 px-4 mb-4">
          <v-btn
              icon="mdi-close"
              size="small"
              variant="text"
              class="time-view-close position-absolute top-0 right-0 ma-2"
              :aria-label="t('common.close')"
              @click="onClose"/>

          <div class="d-flex align-center justify-center ga-4">
            <v-avatar color="amber" variant="tonal" size="52" rounded="lg">
              <v-icon size="30" color="amber">mdi-clock-time-eight-outline</v-icon>
            </v-avatar>
            <div class="min-w-0 text-center">
              <div class="time-view-header-time text-h6 font-weight-bold text-amber text-truncate">
                {{ timeMap.targetFormatted }}
              </div>
              <div class="text-body-2 text-medium-emphasis text-truncate">
                [{{ timeMap.targetOffset }}] {{ timeMap.targetTimezone }}
              </div>
            </div>
          </div>

          <div class="d-flex justify-center mt-4">
            <v-btn
                size="small"
                color="amber"
                variant="tonal"
                prepend-icon="mdi-cog-outline"
                @click.stop="onGoToTimezoneSettings">
              {{ t('detail.dateView.goToTimezoneSetting') }}
            </v-btn>
          </div>
        </div>
        <!-- 顶部栏 E -->

        <v-card-text class="pa-3 pt-0 d-flex flex-column ga-4">
          <!-- 时区与格式切换栏 S -->
          <v-row dense>
            <v-col cols="7">
              <v-autocomplete
                  v-model="selectedTimezone"
                  v-model:menu="timezoneMenuOpen"
                  :label="t('detail.dateView.targetTimezone')"
                  :items="timezoneItems"
                  item-title="title"
                  item-value="value"
                  :clearable="false"
                  auto-select-first
                  hide-details
                  density="comfortable"
                  color="amber"
                  variant="outlined">
                <template v-slot:selection="{ item }">
                  <span class="text-body-2 text-truncate">
                    {{ ((item as any)?.raw ?? item)?.shortLabel ?? selectedTimezone }}
                  </span>
                </template>
              </v-autocomplete>
            </v-col>

            <v-col cols="5">
              <v-select
                  v-model="selectedFormat"
                  v-model:menu="formatMenuOpen"
                  :label="t('detail.dateView.dateFormat')"
                  :items="dateFormatItems"
                  item-title="title"
                  item-value="value"
                  hide-details
                  density="comfortable"
                  color="amber"
                  variant="outlined">
                <template v-slot:item="{ props: itemProps, item }">
                  <v-list-item
                      v-bind="itemProps"
                      :subtitle="((item as any)?.raw ?? item)?.preview ?? ''"></v-list-item>
                </template>
              </v-select>
            </v-col>
          </v-row>
          <!-- 时区与格式切换栏 E -->

          <!-- 本机时区转换对应时区面板 S -->
          <div class="time-view-conversion rounded-lg border pa-4 d-flex flex-column ga-4">
            <div class="time-view-zone-block">
              <div class="d-flex align-center justify-space-between ga-2 mb-2">
                <span class="text-body-2 text-medium-emphasis">{{ t('detail.dateView.systemTimezone') }}</span>
                <span class="time-view-zone-badge text-caption text-medium-emphasis">
                  [{{ timeMap.systemOffset }}] {{ timeMap.systemTimezone }}
                </span>
              </div>
              <div class="time-view-zone-value text-body-1">
                {{ timeMap.systemFormatted }}
              </div>
            </div>

            <div class="time-view-divider d-flex align-center ga-3">
              <v-divider opacity="0.12"></v-divider>
              <v-chip size="small" variant="tonal" color="amber" prepend-icon="mdi-arrow-down">
                {{ timeMap.timezoneDiff }}
              </v-chip>
              <v-divider opacity="0.12"></v-divider>
            </div>

            <div class="time-view-zone-block">
              <div class="d-flex align-center justify-space-between ga-2 mb-2">
                <span class="text-body-2 text-amber">{{ t('detail.dateView.convertedTimezone') }}</span>
                <span class="time-view-zone-badge text-caption text-amber">
                  [{{ timeMap.targetOffset }}] {{ timeMap.targetTimezone }}
                </span>
              </div>
              <div class="time-view-zone-value time-view-zone-value--target text-body-1 font-weight-bold text-amber">
                {{ timeMap.targetFormatted }}
              </div>
            </div>
          </div>
          <!-- 本机时区转换对应时区面板 E -->

          <!-- 原始值切换栏 S -->
          <v-select
              v-model="primitiveValue"
              v-model:menu="primitiveMenuOpen"
              :label="t('detail.dateView.primitive')"
              :items="primitiveOptions"
              item-title="title"
              item-value="value"
              hide-details
              density="comfortable"
              variant="outlined">
            <template v-slot:item="{ props: itemProps, item }">
              <v-list-item
                  v-bind="itemProps"
                  :subtitle="((item as any)?.raw ?? item)?.subtitle ?? ''"></v-list-item>
            </template>
            <template v-slot:selection>
              <span class="time-view-raw-value text-body-1 text-truncate">{{ selectedPrimitiveText }}</span>
            </template>
          </v-select>
          <!-- 原始值切换栏 E -->
        </v-card-text>
      </v-card>
    </div>
    <!-- 时间转换悬浮卡片 E -->
  </v-tooltip>
</template>

<style scoped lang="less">
.time-view {
  &-trigger {
    text-decoration: dashed underline;
    text-decoration-thickness: 2px;
    text-decoration-color: rgba(255, 255, 255, 0.3);
    text-decoration-skip-ink: auto;
    text-underline-offset: 3px;
    cursor: pointer;

    &:hover {
      padding: 1px 6px !important;
      margin: -1px -6px;
      border-radius: 5px;
      background: #0000000a;
    }
  }

  &-card {
    width: 500px;
    max-width: calc(100vw - 24px);
  }

  &-header {
    min-height: 150px;
  }

  &-header-time {
    font-variant-numeric: tabular-nums;
  }

  &-conversion {
    background: rgba(255, 255, 255, 0.02);
  }

  &-close {
    z-index: 1;
  }

  &-zone-badge {
    font-variant-numeric: tabular-nums;
  }

  &-zone-value {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-variant-numeric: tabular-nums;
    user-select: all;
    word-break: break-all;
  }

  &-raw-value {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-variant-numeric: tabular-nums;
  }
}
</style>
