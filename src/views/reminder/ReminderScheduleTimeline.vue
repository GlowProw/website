<script setup lang="ts">
import {computed, ref} from 'vue';
import {useI18n} from 'vue-i18n';

import {activeTimezone, formatDateInUserTimezone, getUserTimezone} from '@/assets/sripts/date';
import {calculateBaseEventTime, getLocalizedText, getTzParts, parseDateTime} from '@/assets/sripts/reminder_calc';
import type {ReminderTask} from '@/assets/types/Reminder';

import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import Textarea from '@/components/textarea/index.vue';

interface EventOccurrence {
  task: ReminderTask;
  triggerTime: number;
  timeLabel: string;
  dateLabel: string;
  isToday: boolean;
  isTomorrow: boolean;
  diffMs: number;
  countdownFormatted: string;
  isImminent: boolean;
}

interface TimeGroup {
  key: string;
  dateLabel: string;
  timeLabel: string;
  isToday: boolean;
  isTomorrow: boolean;
  sortKey: number;
  occurrences: EventOccurrence[];
}

const props = withDefaults(defineProps<{
  tasks: ReminderTask[];
  nowTime?: number;
}>(), {
  nowTime: () => Date.now()
});

const emit = defineEmits<{
  (e: 'view', task: ReminderTask, occurrence: EventOccurrence): void;
  (e: 'create-new'): void;
}>();

const {t, te} = useI18n();

// 选中的事件发生详情与弹窗状态
const selectedOccurrence = ref<EventOccurrence | null>(null);
const detailDialogVisible = ref(false);

const openViewDetails = (occ: EventOccurrence) => {
  selectedOccurrence.value = occ;
  detailDialogVisible.value = true;
  emit('view', occ.task, occ);
};

const formatFullDateTime = (timestamp: number) => {
  if (!timestamp) return '';
  const currentTz = activeTimezone.value || getUserTimezone();
  return formatDateInUserTimezone(timestamp, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false
  }, currentTz);
};

const formatAdvanceNotice = (task: ReminderTask) => {
  const unit = task.advanceUnit || 'minute';
  const val = task.advanceValue ?? task.advanceMinutes ?? 1;
  const unitKey = `reminder.units.${unit}`;
  const unitText = te(unitKey) ? t(unitKey) : (unit === 'second' ? '秒' : unit === 'hour' ? '小时' : '分钟');
  return `${t('reminder.fields.advanceNotice')} ${val} ${unitText}`;
};

// 是否展开显示全部时间段
const isExpanded = ref(false);

// 时段筛选：今明两天全量 / 仅今天排期 / 仅明天排期
const timeRangeFilter = ref<'all' | 'today' | 'tomorrow'>('all');

// 状态筛选：仅生效中 / 全部（包含已暂停）
const statusFilter = ref<'active' | 'all'>('active');

const getTaskTitle = (task: ReminderTask) => {
  return getLocalizedText(task.title) || (task.titleKey && te(task.titleKey) ? t(task.titleKey) : '');
};

const getTaskNote = (task?: ReminderTask | null) => {
  if (!task) return '';
  return getLocalizedText(task.note || task.description) || (task.noteKey && te(task.noteKey) ? t(task.noteKey) : (task.descKey && te(task.descKey) ? t(task.descKey) : ''));
};

const getCategoryColor = (task: ReminderTask) => {
  const cats = Array.isArray(task.categories) ? task.categories : [];
  if (cats.includes('favorite')) return 'pink';
  if (cats.includes('activity')) return 'orange';
  if (cats.includes('system')) return 'blue';
  return 'green';
};

const getCategoryIcon = (task: ReminderTask) => {
  const cats = Array.isArray(task.categories) ? task.categories : [];
  if (cats.includes('favorite')) return 'mdi-heart';
  if (cats.includes('activity')) return 'mdi-sword-cross';
  if (cats.includes('system')) return 'mdi-cog-outline';
  return 'mdi-bell-outline';
};

const getCategoryName = (task: ReminderTask) => {
  const cats = Array.isArray(task.categories) ? task.categories : [];
  if (cats.includes('favorite')) return t('reminder.categories.favorite') || '最爱';
  if (cats.includes('activity')) return t('reminder.categories.activity') || '活动';
  if (cats.includes('system')) return t('reminder.categories.system') || '系统';
  return t('reminder.categories.uncategorized') || '常规';
};

const getScheduleTypeLabel = (task: ReminderTask) => {
  if (task.scheduleType === 'once') {
    return t('reminder.fields.typeOnce') || '单次触发';
  }
  if (task.repeatType === 'interval') {
    const val = task.repeatIntervalValue ?? task.repeatIntervalHours ?? 1;
    const unit = task.repeatIntervalUnit || 'hour';
    const unitKey = `reminder.units.${unit}`;
    const unitText = te(unitKey) ? t(unitKey) : unit;
    return t('reminder.fields.everyNUnits', {n: val, unit: unitText}) || `每 ${val} ${unitText}`;
  }
  if (task.repeatDays && task.repeatDays.length > 0) {
    if (task.repeatDays.length === 7) return `${t('reminder.dialog.everyday')} ${task.repeatTime || ''}`;
    if (task.repeatDays.length === 5 && task.repeatDays.every(d => [1, 2, 3, 4, 5].includes(d))) {
      return `${t('reminder.dialog.workdays')} ${task.repeatTime || ''}`;
    }
    if (task.repeatDays.length === 2 && task.repeatDays.every(d => [6, 7].includes(d))) {
      return `${t('reminder.dialog.weekends')} ${task.repeatTime || ''}`;
    }
    const map: Record<number, string> = {
      1: t('reminder.weekdays.mon'),
      2: t('reminder.weekdays.tue'),
      3: t('reminder.weekdays.wed'),
      4: t('reminder.weekdays.thu'),
      5: t('reminder.weekdays.fri'),
      6: t('reminder.weekdays.sat'),
      7: t('reminder.weekdays.sun')
    };
    const dStr = task.repeatDays.map(d => map[d] || `${d}`).join('、');
    return `${dStr} ${task.repeatTime || ''}`;
  }
  return t('reminder.fields.typeRepeat') || '循环提醒';
};

/**
 * 格式化剩余倒计时字符串 (如: 00:23:15, 01:45:00, 1天 04:30:12)
 */
const formatRemainingCountdown = (diffMs: number) => {
  if (diffMs <= 0) return t('reminder.status.imminent') || '即将触发';
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  if (days > 0) {
    const dayUnit = t('reminder.units.day') || '天';
    return `${days}${dayUnit} ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

/**
 * 生成任务在指定时间范围内的全部触发时间点（包含循环任务在目标时区下的连续重复排期）
 */
const projectTaskOccurrences = (
    task: ReminderTask,
    fromTime: number,
    currentTz: string,
    dayAfterDateKey: string
): number[] => {
  const points: number[] = [];
  if (!task || !task.enabled) return points;

  // 1. 一次性任务 (once)
  if (task.scheduleType === 'once') {
    const tTime = parseDateTime(task.targetTime);
    if (tTime && tTime >= fromTime) {
      const occParts = getTzParts(tTime, currentTz);
      if (occParts.dateKey < dayAfterDateKey) {
        points.push(tTime);
      }
    }
    return points;
  }

  // 2. 循环重复任务 (repeat)
  if (task.scheduleType === 'repeat') {
    let cursor = fromTime - 1;
    let count = 0;
    const MAX_OCCURRENCES_PER_TASK = 120; // 防止超高频秒级死循环

    while (count < MAX_OCCURRENCES_PER_TASK) {
      const nextTime = calculateBaseEventTime(task, cursor, currentTz);
      if (!nextTime) {
        break;
      }
      const occParts = getTzParts(nextTime, currentTz);
      if (occParts.dateKey >= dayAfterDateKey) {
        break;
      }
      if (nextTime >= fromTime) {
        points.push(nextTime);
        count++;
      }
      // 游标向后推进，至少跨过 1 秒
      cursor = nextTime + 1000;
    }
  }

  return points;
};

/**
 * 完整推演今明两天的所有排期事件并按时间槽聚合 (time-group)
 * 全面遵循用户在设置中自定义的当前时区 (activeTimezone)
 */
const fullProjectedOccurrences = computed(() => {
  const now = props.nowTime || Date.now();
  const currentTz = activeTimezone.value || getUserTimezone();

  // 根据当前生效时区，计算今天、明天以及后天的日期键
  const nowParts = getTzParts(now, currentTz);
  const todayDateKey = nowParts.dateKey;

  // 获取明天的目标日期键
  const tomorrowMiddayUtc = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + 1, 12, 0, 0);
  const tomorrowDateKey = getTzParts(tomorrowMiddayUtc, currentTz).dateKey;

  // 获取后天的目标日期键（截止边界）
  const dayAfterMiddayUtc = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + 2, 12, 0, 0);
  const dayAfterDateKey = getTzParts(dayAfterMiddayUtc, currentTz).dateKey;

  let activeTasks = props.tasks || [];
  if (statusFilter.value === 'active') {
    activeTasks = activeTasks.filter(t => t.enabled);
  }

  const allOccurrences: EventOccurrence[] = [];

  for (const task of activeTasks) {
    const points = projectTaskOccurrences(task, now, currentTz, dayAfterDateKey);
    for (const pt of points) {
      const occParts = getTzParts(pt, currentTz);
      const isToday = occParts.dateKey === todayDateKey;
      const isTomorrow = occParts.dateKey === tomorrowDateKey;

      let dateLabel = '';
      if (isToday) {
        dateLabel = t('reminder.schedule.today') || '今天';
      } else if (isTomorrow) {
        dateLabel = t('reminder.schedule.tomorrow') || '明天';
      } else {
        const pad = (n: number) => String(n).padStart(2, '0');
        const weekdayKeyMap: Record<number, string> = {
          1: 'mon',
          2: 'tue',
          3: 'wed',
          4: 'thu',
          5: 'fri',
          6: 'sat',
          7: 'sun'
        };
        const weekdayKey = weekdayKeyMap[occParts.dayOfWeek] || 'mon';
        const localizedWeekday = t(`reminder.weekdays.${weekdayKey}`) || occParts.weekdayStr;
        dateLabel = `${pad(occParts.month)}/${pad(occParts.day)} (${localizedWeekday})`;
      }

      const timeLabel = occParts.timeLabel;
      const diffMs = pt - now;

      allOccurrences.push({
        task,
        triggerTime: pt,
        timeLabel,
        dateLabel,
        isToday,
        isTomorrow,
        diffMs,
        countdownFormatted: formatRemainingCountdown(diffMs),
        isImminent: diffMs > 0 && diffMs <= 60000
      });
    }
  }

  return allOccurrences;
});

/**
 * 排期统计数据（今天余下场次、明天全天场次）
 */
const scheduleStats = computed(() => {
  const all = fullProjectedOccurrences.value;
  const todayCount = all.filter(o => o.isToday).length;
  const tomorrowCount = all.filter(o => o.isTomorrow).length;
  return {
    todayCount,
    tomorrowCount,
    totalCount: all.length
  };
});

/**
 * 经过时段筛选后的垂直时间安排分组
 */
const timelineGroups = computed<TimeGroup[]>(() => {
  let list = fullProjectedOccurrences.value;

  if (timeRangeFilter.value === 'today') {
    list = list.filter(o => o.isToday);
  } else if (timeRangeFilter.value === 'tomorrow') {
    list = list.filter(o => o.isTomorrow);
  }

  if (list.length === 0) return [];

  // 按触发绝对时间戳升序排序
  list.sort((a, b) => a.triggerTime - b.triggerTime);

  // 按 `${dateLabel}-${timeLabel}` 聚合归并为 time-group
  const groups: TimeGroup[] = [];

  for (const item of list) {
    const key = `${item.dateLabel}-${item.timeLabel}`;
    let existing = groups.find(g => g.key === key);
    if (!existing) {
      existing = {
        key,
        dateLabel: item.dateLabel,
        timeLabel: item.timeLabel,
        isToday: item.isToday,
        isTomorrow: item.isTomorrow,
        sortKey: item.triggerTime,
        occurrences: []
      };
      groups.push(existing);
    }
    existing.occurrences.push(item);
  }

  return groups;
});

/**
 * 默认展示前 6 个时间段，支持展开全部排期
 */
const displayedGroups = computed(() => {
  if (isExpanded.value) {
    return timelineGroups.value;
  }
  return timelineGroups.value.slice(0, 6);
});
</script>

<template>
  <AffixBoxHasTitleView>
    <template v-slot:title>
      {{ t('reminder.schedule.title') }}
    </template>

    <!-- 事件排期 S -->
    <div id="event-content" class="reminder-schedule-timeline">
      <!-- 顶部栏 S -->
      <v-card class="reminder-schedule-timeline-heading d-flex align-center justify-space-between flex-wrap ga-2 py-3 px-3">
        <div class="d-flex align-center flex-wrap ga-2">
          <v-col class="d-flex align-center flex-wrap ga-2">
            <span class="reminder-schedule-timeline-count-badge" :title="t('reminder.schedule.totalSlotsTooltip')">{{ scheduleStats.totalCount }}</span>

            <p class="reminder-schedule-timeline-heading-sub text-subtitle-1">
              {{ t('reminder.schedule.subTitle') }}
            </p>
          </v-col>
        </div>

        <v-spacer></v-spacer>

        <!-- 时段筛选 S -->
        <div class="d-flex ga-2">
          <v-chip
              size="small"
              :variant="timeRangeFilter === 'all' ? 'flat' : 'tonal'"
              :color="timeRangeFilter === 'all' ? 'amber' : 'default'"
              class="cursor-pointer font-weight-bold"
              @click="timeRangeFilter = 'all'">
            {{ t('reminder.schedule.filterAll', {count: scheduleStats.totalCount}) }}
          </v-chip>
          <v-chip
              size="small"
              :variant="timeRangeFilter === 'today' ? 'flat' : 'tonal'"
              :color="timeRangeFilter === 'today' ? 'amber' : 'default'"
              class="cursor-pointer"
              @click="timeRangeFilter = 'today'">
            {{ t('reminder.schedule.filterToday', {count: scheduleStats.todayCount}) }}
          </v-chip>
          <v-chip
              size="small"
              :variant="timeRangeFilter === 'tomorrow' ? 'flat' : 'tonal'"
              :color="timeRangeFilter === 'tomorrow' ? 'amber' : 'default'"
              class="cursor-pointer"
              @click="timeRangeFilter = 'tomorrow'">
            {{ t('reminder.schedule.filterTomorrow', {count: scheduleStats.tomorrowCount}) }}
          </v-chip>
        </div>
        <!-- 时段筛选 E -->
      </v-card>
      <!-- 顶部栏 E -->

      <!-- 排期时间轴 S -->
      <div v-if="timelineGroups.length > 0" class="reminder-schedule-timeline-timeline">
        <div v-for="group in displayedGroups"
             :key="group.key"
             class="reminder-schedule-timeline-time-group"
             :class="{'reminder-schedule-timeline-time-group--tomorrow': group.isTomorrow}">
          <div class="reminder-schedule-timeline-time-label">
            <strong>{{ group.timeLabel }}</strong>
            <span :class="{'text-amber': group.isToday, 'text-cyan-lighten-2': group.isTomorrow}">
              {{ group.dateLabel }}
            </span>
            <i></i>
          </div>

          <div class="reminder-schedule-timeline-schedule-table">
            <div
                v-for="occ in group.occurrences"
                :key="`${occ.task.id}-${occ.triggerTime}`"
                class="reminder-schedule-timeline-schedule-row"
                :class="{'reminder-schedule-timeline-schedule-row--paused': !occ.task.enabled}">
              <button class="reminder-schedule-timeline-row-main" @click="openViewDetails(occ)" :title="t('reminder.schedule.clickToView')">
                <span class="reminder-schedule-timeline-row-icon">
                  <v-icon :icon="getCategoryIcon(occ.task)" size="18" :color="occ.task.enabled ? 'white' : 'grey'"></v-icon>
                </span>

                <div class="reminder-schedule-timeline-row-identity d-flex align-center ga-2">
                  <span class="reminder-schedule-timeline-row-name singe-line" :class="{'text-decoration-line-through text-grey': !occ.task.enabled}">
                    {{ getTaskTitle(occ.task) }}
                  </span>

                  <v-chip size="x-small" :color="getCategoryColor(occ.task)">
                    {{ getCategoryName(occ.task) }}
                  </v-chip>
                </div>

                <v-spacer></v-spacer>

                <div class="reminder-schedule-timeline-row-period">
                  <span class="reminder-schedule-timeline-period-text">
                    {{ getScheduleTypeLabel(occ.task) }}
                  </span>
                </div>

                <div class="reminder-schedule-timeline-row-status" :class="{active: occ.isImminent}">
                  <template v-if="occ.task.enabled">
                    <span class="reminder-schedule-timeline-status-label">{{ t('reminder.schedule.remaining') }}</span>
                    <span class="font-mono">
                      {{ occ.countdownFormatted }}
                    </span>
                  </template>
                  <template v-else>
                    <span class="text-grey font-italic">{{ t('reminder.status.paused') }}</span>
                  </template>
                </div>

                <div class="reminder-schedule-timeline-row-view-hint">
                  <span class="reminder-schedule-timeline-view-text">{{ t('reminder.schedule.viewAction') }}</span>
                  <v-icon size="16" class="reminder-schedule-timeline-view-icon">mdi-chevron-right</v-icon>
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- 展开排期 S -->
        <div v-if="timelineGroups.length > 6" class="mt-4">
          <v-btn block height="48" class="reminder-schedule-timeline-expand-btn" @click="isExpanded = !isExpanded">
            <span>{{ isExpanded ? t('reminder.schedule.collapse') : t('reminder.schedule.expand', {count: timelineGroups.length - 6}) }}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="reminder-schedule-timeline-expand-arrow" :class="{rotated: isExpanded}">
              <path d="m6 9 6 6 6-6"></path>
            </svg>
          </v-btn>
        </div>
        <!-- 展开排期 E -->
      </div>
      <!-- 排期时间轴 E -->

      <!-- 空排期占位 S -->
      <v-card v-else border class="pa-8 text-center bg-surface rounded-lg">
        <div class="text-caption text-grey mb-3">
          {{ t('reminder.schedule.empty') }}
        </div>
        <v-btn size="small" color="amber" variant="tonal" prepend-icon="mdi-plus" @click="emit('create-new')">
          {{ t('reminder.createNew') }}
        </v-btn>
      </v-card>
      <!-- 空排期占位 E -->

      <!-- 事件详情弹窗 S -->
      <v-dialog v-model="detailDialogVisible" max-width="1024" scrollable>
        <v-card v-if="selectedOccurrence" border class="reminder-schedule-timeline-detail-dialog-card bg-grey-darken-4 pa-2">
          <v-card-title class="py-10 border rounded-lg text-center bg-black mb-4 position-relative">
            <v-btn
                icon="mdi-close"
                variant="text"
                size="small"
                class="position-absolute"
                style="top: 12px; right: 12px;"
                @click="detailDialogVisible = false">
            </v-btn>
            <v-icon size="80" class="mb-2" :color="getCategoryColor(selectedOccurrence.task)">
              {{ getCategoryIcon(selectedOccurrence.task) }}
            </v-icon>
            <p class="text-h6 font-weight-bold mb-1">
              {{ getTaskTitle(selectedOccurrence.task) }}
            </p>
            <div class="text-caption text-grey">
              {{ t('reminder.schedule.viewDetailDesc') }}
            </div>
          </v-card-title>

          <v-card-text class="px-0">
            <div class="px-5">
              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.schedule.currentTrigger') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col">
                  <div class="d-flex align-center flex-wrap ga-3">
                    <span class="font-mono text-subtitle-1 font-weight-bold text-amber">
                      {{ formatFullDateTime(selectedOccurrence.triggerTime) }}
                    </span>
                    <v-chip size="small" variant="tonal" color="amber" class="font-weight-medium">
                      {{ t('reminder.schedule.remaining') }} {{ selectedOccurrence.countdownFormatted }}
                    </v-chip>
                  </div>
                </div>
              </div>

              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.categories.title') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col d-flex flex-wrap align-center ga-2" style="min-height: 40px;">
                  <v-chip
                      size="small"
                      variant="flat"
                      :color="getCategoryColor(selectedOccurrence.task)"
                      class="font-weight-medium">
                    <v-icon :icon="getCategoryIcon(selectedOccurrence.task)" size="14" class="mr-1"></v-icon>
                    {{ getCategoryName(selectedOccurrence.task) }}
                  </v-chip>
                </div>
              </div>

              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.fields.type') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col">
                  <div class="d-flex align-center flex-wrap ga-2">
                    <v-chip size="small" variant="tonal" :color="selectedOccurrence.task.scheduleType === 'repeat' ? 'amber' : 'info'">
                      {{ selectedOccurrence.task.scheduleType === 'repeat' ? t('reminder.fields.typeRepeat') : t('reminder.fields.typeOnce') }}
                    </v-chip>
                    <span class="text-body-2 font-mono">
                      {{ getScheduleTypeLabel(selectedOccurrence.task) }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.fields.advanceNotice') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col">
                  <span class="text-body-2">
                    {{ selectedOccurrence.task.advanceNoticeEnabled ? formatAdvanceNotice(selectedOccurrence.task) : t('reminder.schedule.notEnabled') }}
                  </span>
                </div>
              </div>

              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.fields.validity') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col">
                  <span class="text-body-2">
                    {{ selectedOccurrence.task.validityType === 'range' ? `${selectedOccurrence.task.validFrom || t('reminder.dialog.effectiveImmediately')} ~ ${selectedOccurrence.task.validTo}` : t('reminder.fields.validityPermanent') }}
                  </span>
                </div>
              </div>

              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.fields.enabled') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col">
                  <v-chip size="x-small" :color="selectedOccurrence.task.enabled ? 'green' : 'grey'" variant="tonal">
                    {{ selectedOccurrence.task.enabled ? t('reminder.status.active') : t('reminder.status.paused') }}
                  </v-chip>
                </div>
              </div>

              <div class="reminder-schedule-timeline-detail-form-row mb-4">
                <div class="reminder-schedule-timeline-detail-form-label-col">
                  <label class="text-caption font-weight-bold">
                    {{ t('reminder.fields.note') }}
                  </label>
                </div>
                <div class="reminder-schedule-timeline-detail-form-control-col">
                  <Textarea readonly :value="getTaskNote(selectedOccurrence.task) || t('reminder.noNote')"></Textarea>
                </div>
              </div>
            </div>
          </v-card-text>

          <v-divider></v-divider>

          <v-card-actions class="px-4 pb-4">
            <v-spacer></v-spacer>
            <v-btn color="amber" variant="flat" @click="detailDialogVisible = false">
              {{ t('basic.button.close') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
      <!-- 事件详情弹窗 E -->
    </div>
    <!-- 事件排期 E -->
  </AffixBoxHasTitleView>
</template>

<style scoped lang="less">
.reminder-schedule-timeline {
  position: relative;

  &-heading {
    border-radius: 8px;
  }

  &-count-badge {
    background: rgba(255, 193, 7, 0.15);
    color: #ffc107;
    font-family: 'Roboto Mono', monospace, sans-serif;
    font-size: 13px;
    letter-spacing: 0.5px;
    font-weight: 600;
    border-radius: 4px;
    padding: 1px 7px;
    margin-left: 2px;
  }

  &-heading-sub {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.5);
  }

  &-timeline {
    position: relative;
  }

  &-time-group {
    display: grid;
    grid-template-columns: 87px minmax(0, 1fr);
    gap: 15px;
    margin-top: 18px;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
      gap: 8px;
      margin-top: 24px;
    }

    &--tomorrow {
      .reminder-schedule-timeline-time-label strong {
        color: #ffd54f;
      }

      .reminder-schedule-timeline-time-label i:before {
        background: #4dd0e1;
        border-color: rgba(77, 208, 225, 0.8);
      }
    }
  }

  &-time-label {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    position: relative;
    padding-top: 12px;

    strong {
      font-family: 'Roboto Mono', monospace, sans-serif;
      font-size: 24px;
      font-weight: 600;
      letter-spacing: 0.5px;
      color: #ffc107;
      line-height: 1;
    }

    span {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.5);
      margin-top: 4px;
      white-space: nowrap;
    }

    i {
      position: absolute;
      width: 1px;
      background: rgba(255, 255, 255, 0.12);
      top: 65px;
      bottom: -18px;
      left: 18px;

      &:before {
        content: "";
        width: 5px;
        height: 5px;
        border: 1px solid rgba(255, 193, 7, 0.8);
        position: absolute;
        border-radius: 50%;
        left: -2px;
        top: 0;
        background: #ffc107;
      }
    }

    @media (max-width: 600px) {
      flex-direction: row;
      gap: 9px;
      align-items: center;
      padding-top: 0;

      i {
        position: relative;
        flex: 1;
        height: 1px;
        width: auto;
        top: auto;
        left: auto;
        margin-left: 8px;

        &:before {
          display: none;
        }
      }
    }
  }

  &-schedule-table {
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    background: #000;
    overflow: hidden;
  }

  &-schedule-row {
    display: flex;
    align-items: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    min-width: 0;
    transition: background-color 0.2s ease, opacity 0.2s ease;

    &:last-child {
      border-bottom: 0;
    }

    &:hover {
      background: rgba(255, 193, 7, 0.04);
    }

    &--paused {
      opacity: 0.45;
    }
  }

  &-row-main {
    display: flex;
    align-items: center;
    gap: 15px;
    width: 100%;
    flex: 1;
    text-align: left;
    min-width: 0;
    padding: 12px 16px;
    background: transparent;
    border: none;
    cursor: pointer;

    &:hover {
      .reminder-schedule-timeline-row-view-hint {
        color: #ffc107;
      }

      .reminder-schedule-timeline-view-icon {
        transform: translateX(3px);
      }
    }

    @media (max-width: 768px) {
      display: grid;
      grid-template-columns: 36px minmax(0, 1fr) auto;
      grid-template-areas:
        "icon title view"
        "icon map status"
        "icon period status";
      gap: 6px 10px;
      padding: 10px 12px;
    }
  }

  &-row-view-hint {
    display: flex;
    align-items: center;
    gap: 2px;
    color: rgba(255, 255, 255, 0.4);
    font-size: 12px;
    margin-left: auto;
    padding-left: 10px;
    flex-shrink: 0;
    transition: color 0.2s ease, transform 0.2s ease;

    @media (max-width: 768px) {
      grid-area: view;
      align-self: center;
      margin-left: 0;
      padding-left: 0;
    }
  }

  &-view-icon {
    transition: transform 0.2s ease;
  }

  &-row-icon {
    height: 38px;
    width: 38px;
    border-radius: 50%;
    overflow: hidden;
    display: grid;
    place-items: center;
    background: rgba(255, 255, 255, 0.08);
    flex-shrink: 0;

    @media (max-width: 768px) {
      grid-area: icon;
      align-self: center;
      width: 34px;
      height: 34px;
    }
  }

  &-row-identity {
    min-width: 140px;
    max-width: 240px;
    flex-shrink: 0;

    @media (max-width: 768px) {
      grid-area: title;
      max-width: none;
    }
  }

  &-row-name {
    font-size: 14px;
    font-weight: 600;
    color: #fff;
  }

  &-row-period {
    font-family: 'Roboto Mono', monospace, sans-serif;
    font-size: 13px;
    letter-spacing: 0.3px;
    color: rgba(255, 255, 255, 0.55);
    white-space: nowrap;
    margin-right: auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;

    @media (max-width: 768px) {
      grid-area: period;
      font-size: 12px;
      margin-right: 0;
    }
  }

  &-row-status {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.5);
    min-width: 110px;
    text-align: right;

    @media (max-width: 768px) {
      grid-area: status;
      min-width: 0;
      text-align: right;
      align-self: center;
    }

    span.font-mono {
      font-size: 15px;
      letter-spacing: 0.5px;
      font-weight: 600;
      color: #ffc107;
    }

    &.active span.font-mono {
      color: #4caf50;
      animation: reminderScheduleTimelineBlink 1s infinite alternate;
    }
  }

  &-status-label {
    margin-right: 4px;
  }

  &-expand-btn {
    border: 1px dashed rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.02);
    border-radius: 8px;
    color: rgba(255, 255, 255, 0.7);
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.2s ease;

    &:hover {
      background: rgba(255, 193, 7, 0.08);
      border-color: rgba(255, 193, 7, 0.4);
      color: #ffc107;
    }
  }

  &-expand-arrow {
    width: 16px;
    height: 16px;
    transition: transform 0.25s ease;

    &.rotated {
      transform: rotate(180deg);
    }
  }

  &-detail-dialog-card {
    border-radius: 12px;
  }

  &-detail-form-row {
    display: flex;
    gap: 16px;
    align-items: flex-start;

    @media (max-width: 600px) {
      flex-direction: column;
      gap: 6px;
    }
  }

  &-detail-form-label-col {
    width: 190px;
    min-width: 90px;
    flex-shrink: 0;
    padding-top: 8px;
    line-height: 1.2;
  }

  &-detail-form-control-col {
    flex: 1 1 auto;
    min-width: 0;
    width: 100%;
  }
}

@keyframes reminderScheduleTimelineBlink {
  from {
    opacity: 0.8;
  }
  to {
    opacity: 1;
  }
}
</style>
