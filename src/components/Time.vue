<script setup lang="ts">
import {computed, onMounted} from "vue";
import {useI18n} from "vue-i18n";

import {
  activeTimezone,
  formatDateInUserTimezone,
  formatRelativeTime,
  normalizeTimestamp,
  syncTimezoneFromStorage,
} from "@/assets/sripts";

const props = withDefaults(defineProps<{
  time: string | number | Date | undefined | unknown | null;
  relative?: boolean;
  format?: string;
}>(), {
  relative: false,
  format: "datetime",
});

const {t, locale} = useI18n();

/**
 * 将服务器原始时间按本机时区或「高级设置 → 时区设置」响应式转换为可读文本
 */
const formattedTime = computed(() => {
  const currentTimezone = activeTimezone.value;
  const currentLocale = locale.value;
  if (props.time === undefined || props.time === null || props.time === "") return "—";

  const timestamp = normalizeTimestamp(props.time);
  if (!timestamp) return "—";

  if (props.relative) {
    return formatRelativeTime(timestamp, t, {
      timeZone: currentTimezone,
      locale: currentLocale,
    });
  }

  if (props.format === "date") {
    return formatDateInUserTimezone(
        timestamp,
        {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        },
        currentTimezone,
        currentLocale
    );
  }

  return formatDateInUserTimezone(
      timestamp,
      {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      },
      currentTimezone,
      currentLocale
  );
});

onMounted(() => {
  syncTimezoneFromStorage();
});

defineOptions({
  name: "Time",
});
</script>

<template>
  <span>{{ formattedTime }}</span>
</template>

<style scoped lang="less">
</style>
