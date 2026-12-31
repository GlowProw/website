<script setup lang="ts">
import {type Season, Seasons} from "glow-prow-data";
import {storeToRefs} from "pinia";
import {computed, nextTick, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRouter} from "vue-router";

import {useStateOfWarStore} from "~/stores/stateOfWarStore";

import {apis, formatRemainingTime, time} from "@/assets/sripts";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {formatCompactNumber} from "@/assets/sripts/number";
import {getCurrentSeason, getCurrentSeasonId} from "@/assets/sripts/season";
import type {CalendarData, CalendarEvent, DailyCalendarEventItem} from "@/assets/types/Calendar";

import AccountCardWidget from "@/components/AccountCardWidget.vue";
import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import DailyReportAssemblyCard from "@/components/DailyReportAssemblyCard.vue";
import DropWidget from "@/components/DropWidget.vue";
import EmptyView from "@/components/EmptyView.vue";
import Loading from "@/components/Loading.vue";
import SeasonViewWidget from "@/components/SeasonViewWidget.vue";
import SmugglersReportShowItemWidget from "@/components/SmugglersReportShowItemWidget.vue";
import CosmeticIconWidget from "@/components/snbWidget/cosmeticIconWidget.vue";
import FactionIconWidget from "@/components/snbWidget/factionIconWidget.vue";
import FactionNameWidget from "@/components/snbWidget/factionNameWidget.vue";
import ItemIconWidget from "@/components/snbWidget/itemIconWidget.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import MaterialIconWidget from "@/components/snbWidget/materialIconWidget.vue";
import RegionName from "@/components/snbWidget/regionName.vue";
import ZoneName from "@/components/snbWidget/zoneName.vue";
import Textarea from "@/components/textarea/index.vue";
import TimeView from "@/components/TimeView.vue";
import UserAvatar from "@/components/UserAvatar.vue";

import {notifyWidgetReady} from "@/widgets/widgetNotifier";

const props = withDefaults(
    defineProps<{
      seasonId?: string;
      isWidget?: boolean;
      showCalendarLink?: boolean;
      showWarLink?: boolean;
      showDrop?: boolean;
      showConnoisseur?: boolean;
      showAssembly?: boolean;
    }>(),
    {
      isWidget: false,
      showCalendarLink: true,
      showWarLink: true,
      showDrop: true,
      showConnoisseur: true,
      showAssembly: true,
    }
);

const {t, te} = useI18n();
const router = useRouter();
const warStore = useStateOfWarStore();

const {
  warData,
  loading: warLoading,
  factionAColor,
  factionBColor,
  previousCycleFactionAScore,
  previousCycleFactionBScore,
  contestedZones,
} = storeToRefs(warStore);

// 数据加载状态
const calendarLoading = ref<boolean>(false);
const rawCalendarData = ref<CalendarData | null>(null);
// 首次全量数据是否已就绪（用于无头截图判定）
const hasInitialLoaded = ref<boolean>(false);

// 目标赛季 ID
const targetSeasonId = computed<string>(() => {
  return props.seasonId || getCurrentSeasonId();
});

// 赛季实体对象
const currentSeason = computed<Season | null>(() => {
  const sId = targetSeasonId.value;
  if (sId && Seasons && (Seasons as Record<string, Season>)[sId]) {
    return (Seasons as Record<string, Season>)[sId];
  }
  return getCurrentSeason(true);
});

const {season: readSeason} = useI18nReadName();

// 赛季名称国际化
const seasonName = computed<string>(() => {
  if (!currentSeason.value) return t("dailyReport.season.title");
  const translated = readSeason(currentSeason.value.id).fullName();
  if (translated && translated !== currentSeason.value.id) {
    return translated;
  }
  return String((currentSeason.value as any)?.alternativeName || currentSeason.value.id);
});

// 格式化日期字符串 YYYY-MM-DD
const formatDate = (d: any): string => {
  if (!d) return "--";
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
    return d.trim();
  }
  const date = new Date(d);
  if (isNaN(date.getTime())) return String(d).split("T")[0];
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// 赛季日期范围与剩余天数
const seasonDateRange = computed<string>(() => {
  if (!currentSeason.value?.startDate || !currentSeason.value?.endDate) return "";
  return `${formatDate(currentSeason.value.startDate)} ~ ${formatDate(currentSeason.value.endDate)}`;
});

const seasonDaysRemaining = computed<number>(() => {
  if (!currentSeason.value?.endDate) return 0;
  return time.calcRemainingDays(currentSeason.value.endDate) || 0;
});

const isSeasonEnded = computed<boolean>(() => {
  if (!currentSeason.value?.endDate) return false;
  return seasonDaysRemaining.value <= 0;
});

const seasonProgressPercent = computed<number>(() => {
  if (!currentSeason.value?.startDate || !currentSeason.value?.endDate) return 100;
  const start = new Date(currentSeason.value.startDate).getTime();
  const end = new Date(currentSeason.value.endDate).getTime();
  const total = end - start;
  if (total <= 0) return 100;
  const elapsed = Date.now() - start;
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
});

// 动态阵营 Key
const factionAKey = computed<string>(() => warStore.factionAKey || "compagnieRoyale");
const factionBKey = computed<string>(() => warStore.factionBKey || "phoenixsTalon");

// 比分统计与总体资源对抗占比（与 stateOfWar/View.vue 阵营总体资源对抗保持一致）
const scoreFactionA = computed<number>(() => previousCycleFactionAScore.value || 0);
const scoreFactionB = computed<number>(() => previousCycleFactionBScore.value || 0);
const overallTotals = computed<Record<string, any>>(() => (warData.value?.totals as any) || {});
const overallTotalValue = computed<number>(() => {
  const valA = Number(overallTotals.value[factionAKey.value] ?? 0);
  const valB = Number(overallTotals.value[factionBKey.value] ?? 0);
  const explicitTotal = Number(overallTotals.value.total ?? 0);
  return explicitTotal > 0 ? explicitTotal : (valA + valB);
});
const percentFactionA = computed<number>(() => {
  if (overallTotalValue.value > 0) {
    const valA = Number(overallTotals.value[factionAKey.value] ?? 0);
    return calculatePercent(valA, overallTotalValue.value);
  }
  const scoreTotal = scoreFactionA.value + scoreFactionB.value;
  if (scoreTotal > 0) {
    return calculatePercent(scoreFactionA.value, scoreTotal);
  }
  return 50;
});
const percentFactionB = computed<number>(() => {
  if (overallTotalValue.value > 0) {
    const valB = Number(overallTotals.value[factionBKey.value] ?? 0);
    return calculatePercent(valB, overallTotalValue.value);
  }
  const scoreTotal = scoreFactionA.value + scoreFactionB.value;
  if (scoreTotal > 0) {
    return calculatePercent(scoreFactionB.value, scoreTotal);
  }
  return 50;
});

// 进行中活动与即将开启活动列表
const ongoingEvents = computed<DailyCalendarEventItem[]>(() => {
  return parsedCalendarEvents.value.filter((e) => e.isOngoing);
});

const upcomingEvents = computed<DailyCalendarEventItem[]>(() => {
  return parsedCalendarEvents.value.filter((e) => e.isUpcoming).slice(0, 3);
});

// 掉宝活动数据
const dropLoading = ref<boolean>(false);
const activeCampaigns = ref<any[]>([]);

// 本赛季配装数据
const assemblyLoading = ref<boolean>(false);
const seasonAssemblies = ref<any[]>([]);

// 鉴赏家周报数据
const connoisseurLoading = ref<boolean>(false);
const connoisseurReport = ref<any>({});
const connoisseurComments = ref<any[]>([]);

watch(
    () => props.seasonId,
    () => {
      refreshAll();
    }
);

onMounted(() => {
  refreshAll();
});

/**
 * 计算战资比例
 * @param val
 * @param total
 */
const calculatePercent = (val: number, total: number) => {
  if (!total || total === 0) return 50;

  return Math.round((val / total) * 1000) / 10;
};

/**
 * 获取具体区域数据 (对应 stateOfWar/View.vue 中的 getZoneData)
 * @param zoneName
 */
const getZoneData = (zoneName: string) => {
  if (!warData.value?.zones) {
    return {name: zoneName, region: '', total: 0};
  }

  const match = warData.value.zones.find((z: any) => z.name === zoneName || z.id === zoneName);
  if (match) return match;

  return {name: zoneName, region: '', total: 0};
};

/**
 * 战争进程当前战期信息
 */
const activeCycle = computed<any>(() => {
  const list = warData.value?.progression || [];
  if (list.length === 0) return null;

  // 优先寻找 active
  const active = list.find((c: any) => c.status === "active");
  if (active) return active;

  // 若无 active 则找最后一个 ended 或第一个 upcoming
  const ended = list.findLast((c: any) => c.status === "ended");
  if (ended) return ended;

  return list[0];
});

/**
 * 格式化战期时间
 * @param d
 */
const formatCycleDate = (d: any): string => {
  if (!d) return "--";

  if (typeof d === "number" || (typeof d === "string" && /^\d+$/.test(d))) {
    const date = new Date(Number(d));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  }

  return String(d).split("T")[0];
};

const activeCycleTimeRange = computed<string>(() => {
  if (!activeCycle.value?.startDate || !activeCycle.value?.endDate) return "";

  return `${formatCycleDate(activeCycle.value.startDate)} ~ ${formatCycleDate(activeCycle.value.endDate)}`;
});

/**
 * 战期倒计时
 */
const activeCycleRemainingText = computed<string>(() => {
  if (!activeCycle.value) return "";
  if (activeCycle.value.status === "ended") {
    return t("dailyReport.stateOfWar.cycleEnded");
  }
  if (activeCycle.value.status === "upcoming") {
    return t("dailyReport.stateOfWar.cycleUpcoming");
  }

  return formatRemainingTime(activeCycle.value.endDate, t, {
    expiredText: t("dailyReport.stateOfWar.cycleEnded")
  });
});

/**
 * 战期内当前时间进度
 */
const activeCycleProgress = computed<number>(() => {
  if (!activeCycle.value?.startDate || !activeCycle.value?.endDate) return 100;
  if (activeCycle.value.status === "ended") return 100;
  if (activeCycle.value.status === "upcoming") return 0;

  const s = Number(activeCycle.value.startDate) || new Date(activeCycle.value.startDate).getTime();
  const e = Number(activeCycle.value.endDate) || new Date(activeCycle.value.endDate).getTime();
  const total = e - s;

  if (total <= 0) return 100;
  const elapsed = Date.now() - s;

  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
});

/**
 * 当前战期/争夺中战区列表
 * 完全对应 /stateOfWar/:seasonId/view 的战争进程与争夺中战区
 */
const activeCycleZones = computed<any[]>(() => {
  const fA = factionAKey.value;
  const fB = factionBKey.value;

  // 若当前战期存在，优先提取当前战期中的战区名单
  if (activeCycle.value) {
    const aZoneNames = activeCycle.value[fA + "Zones"] || [];
    const bZoneNames = activeCycle.value[fB + "Zones"] || [];
    const allNames = Array.from(new Set([...aZoneNames, ...bZoneNames]));

    if (allNames.length > 0) {
      return allNames.map((zName: string) => {
        const zoneObj = getZoneData(zName);
        const valA = zoneObj[fA] || 0;
        const valB = zoneObj[fB] || 0;
        const total = zoneObj.total || (valA + valB) || 1;
        const percentA = calculatePercent(valA, total);
        const percentB = calculatePercent(valB, total);
        const isTied = valA === valB;
        const leadingFaction = isTied ? 'tied' : (valA > valB ? fA : fB);

        return {
          id: (zoneObj as any).id || zName,
          name: zoneObj.name || zName,
          region: zoneObj.region || '',
          total,
          [fA]: valA,
          [fB]: valB,
          percentA,
          percentB,
          isTied,
          leadingFaction,
        };
      });
    }
  }

  // 否则从 contestedZones (争夺中战区) 中提取
  return (contestedZones.value || []).map((z: any) => {
    const valA = z[fA] || 0;
    const valB = z[fB] || 0;
    const total = z.total || (valA + valB) || 1;
    const percentA = calculatePercent(valA, total);
    const percentB = calculatePercent(valB, total);
    const isTied = valA === valB;
    const leadingFaction = isTied ? 'tied' : (valA > valB ? fA : fB);

    return {
      id: z.id || z.name,
      name: z.name,
      region: z.region || '',
      total,
      [fA]: valA,
      [fB]: valB,
      percentA,
      percentB,
      isTied,
      leadingFaction,
    };
  });
});

/**
 * 日历活动解析
 * @param eventId
 */
const getEventName = (eventId: string): string => {
  const sId = targetSeasonId.value;
  const i18nKey = `snb.calendar.${sId}.data.${eventId}.name`;

  if (te(i18nKey)) {
    return t(i18nKey);
  }

  return eventId;
};

/**
 * 获取事件描述
 * @param eventId
 */
const getEventDescription = (eventId: string): string => {
  const sId = targetSeasonId.value;
  const i18nKey = `snb.calendar.${sId}.data.${eventId}.description`;

  if (te(i18nKey)) {
    return t(i18nKey);
  }

  return "";
};

/**
 * 提取当前进行中和近期即将开始的活动
 */
const parsedCalendarEvents = computed<DailyCalendarEventItem[]>(() => {
  if (!rawCalendarData.value?.events) return [];
  const eventsDict = rawCalendarData.value.events;
  const now = Date.now();
  const seasonStartYear = currentSeason.value?.startDate
      ? new Date(currentSeason.value.startDate).getFullYear()
      : new Date().getFullYear();

  const list: DailyCalendarEventItem[] = [];

  Object.values(eventsDict).forEach((event: CalendarEvent) => {
    if (!event || !event.occurrences) return;

    (event.occurrences || []).forEach((occ: any) => {
      const year = occ.year || seasonStartYear;
      const start = new Date(year, occ.month - 1, occ.day, 0, 0, 0).getTime();
      const duration = event.duration || 1;
      const end = start + duration * 86400000 - 1;

      const isOngoing = now >= start && now <= end;
      const isUpcoming = now < start;

      // 仅纳入进行中或未来 30 天内将开启的活动
      if (isOngoing || (isUpcoming && start - now <= 30 * 86400000)) {
        const daysRemainingOrUntil = isOngoing
            ? Math.max(1, Math.ceil((end - now) / 86400000))
            : Math.max(1, Math.ceil((start - now) / 86400000));

        list.push({
          id: event.id,
          name: getEventName(event.id),
          description: getEventDescription(event.id),
          duration,
          droppeds: (event as any).droppeds,
          startMs: start,
          endMs: end,
          startDateStr: `${String(occ.month).padStart(2, "0")}-${String(occ.day).padStart(2, "0")}`,
          endDateStr: formatCycleDate(end),
          isOngoing,
          isUpcoming,
          daysRemainingOrUntil,
        });
      }
    });
  });

  // 排序：进行中的优先置顶（按剩余时间），未开启的按开启时间排序
  return list.sort((a, b) => {
    if (a.isOngoing && !b.isOngoing) return -1;
    if (!a.isOngoing && b.isOngoing) return 1;
    if (a.isOngoing && b.isOngoing) {
      return a.endMs - b.endMs;
    }

    return a.startMs - b.startMs;
  });
});

/**
 * 获取日历数据
 */
const fetchCalendarData = async (): Promise<boolean> => {
  try {
    calendarLoading.value = true;
    const res = await apis.calendarApi().get(targetSeasonId.value);

    if (res?.data?.data) {
      rawCalendarData.value = res.data.data;
    } else {
      rawCalendarData.value = null;
    }
    return true;
  } catch (err) {
    console.error("Failed to load calendar events for daily report:", err);
    rawCalendarData.value = null;
    return false;
  } finally {
    calendarLoading.value = false;
  }
};

/**
 * 获取掉宝数据
 */
const fetchDropData = async (): Promise<boolean> => {
  if (!props.showDrop) return true;
  try {
    dropLoading.value = true;
    const res = await apis.dropApi().getCurrent();
    const payload = res?.data?.data || res?.data || res;
    if (payload) {
      const activeStreams = payload.activeStreams || [];
      const rawCampaigns = payload.campaigns || [];
      activeCampaigns.value = rawCampaigns.map((c: any) => ({
        ...c,
        channels: (c.channels && c.channels.length > 0) ? c.channels : activeStreams,
      }));
    } else {
      activeCampaigns.value = [];
    }
    return true;
  } catch (err) {
    console.error("Failed to load active drops for daily report:", err);
    activeCampaigns.value = [];
    return false;
  } finally {
    dropLoading.value = false;
  }
};

/**
 * 获取本赛季最近发布的配装列表
 */
const fetchAssemblyData = async (): Promise<boolean> => {
  if (!props.showAssembly) return true;
  try {
    assemblyLoading.value = true;
    const baseParams = {
      page: 1,
      pageSize: 9,
      sortField: 'createdTime',
      sortOrder: 'desc',
      isHasPassword: false,
    } as any;
    const extractList = (result: any): any[] => {
      const d = result?.data;
      const resData = d?.data || d;
      const list = resData?.data || (Array.isArray(resData) ? resData : []);
      return Array.isArray(list) ? list : [];
    };

    let list = extractList(await apis.assemblyApi().getAssemblyList({
      ...baseParams,
      seasons: targetSeasonId.value,
    }));
    if (list.length === 0) {
      list = extractList(await apis.assemblyApi().getAssemblyList(baseParams));
    }
    seasonAssemblies.value = list.slice(0, 12);
    return true;
  } catch (err) {
    console.error("Failed to load season assemblies for daily report:", err);
    seasonAssemblies.value = [];
    return false;
  } finally {
    assemblyLoading.value = false;
  }
};

/**
 * 获取本周鉴赏家周报与评论
 */
const fetchConnoisseurData = async (): Promise<boolean> => {
  if (!props.showConnoisseur) return true;
  try {
    connoisseurLoading.value = true;
    const res = await apis.smugglersApi().getRangeTimeReport();
    const d = res?.data;
    const report = d?.data ? (Array.isArray(d.data) ? d.data[0] : d.data) : null;

    connoisseurReport.value = report || {};
    connoisseurComments.value = [];

    if (report?.id) {
      const commentRes = await apis.smugglersApi().getReportComments(report.id);
      connoisseurComments.value = commentRes?.data?.data?.data || [];
    }
    return true;
  } catch (err) {
    console.error("Failed to load connoisseur report for daily report:", err);
    connoisseurReport.value = {};
    connoisseurComments.value = [];
    return false;
  } finally {
    connoisseurLoading.value = false;
  }
};

/**
 * 刷新全部数据
 * 只有战事、日历、配装、掉宝、鉴赏家五路数据全部成功才算全量就绪，
 * 就绪后写入 data-ready 标记，并在挂件模式下派发 widget:ready 通知机器人截图
 */
const refreshAll = async () => {
  const results = await Promise.allSettled([
    warStore.getStateOfWarData(targetSeasonId.value),
    fetchCalendarData(),
    fetchAssemblyData(),
    fetchDropData(),
    fetchConnoisseurData(),
  ]);
  const allSucceeded = results.every(result =>
      result.status === 'fulfilled'
      && result.value !== false
      && result.value !== null
      && result.value !== undefined
  );

  await nextTick();
  // 留出充分时间让周报及掉宝等动态子组件完成首次 DOM 挂载
  await new Promise(resolve => setTimeout(resolve, 300));
  hasInitialLoaded.value = allSucceeded;

  if (props.isWidget && allSucceeded) {
    notifyWidgetReady({
      category: 'dailyReport',
      seasonId: targetSeasonId.value,
    });
  }
};
</script>

<template>
  <v-defaults-provider :defaults="{ VImg: { eager: true } }">
    <div class="daily-report-wrapper" :class="{ 'is-widget': isWidget }" :data-ready="hasInitialLoaded ? 'true' : 'false'">
      <v-card class="daily-report-card overflow-hidden" variant="text" tile>

      <!-- 赛季与日报总览 S -->
      <div class="daily-header position-relative mb-10 px-5 pa-sm-6">
        <div class="position-relative z-1">
          <v-row>
            <v-col cols="12" lg="6" class="d-flex ga-3">
              <div>
                <div class="d-flex align-center ga-2 flex-wrap">
                  <h2 class="text-h1 font-weight-bold text-amber tracking-wide mb-0">
                    {{ t("dailyReport.title") }}
                  </h2>
                </div>
                <p class="text-medium-emphasis mb-0">
                  {{ t("dailyReport.subtitle") }}
                </p>
              </div>
            </v-col>

            <!-- 赛季倒计时 -->
            <v-col cols="12" lg="6" class="season-banner-box">
              <AffixBoxHasTitleView :offsetTop="0" :disabled-title="true">
                <template v-slot:title>
                  <v-icon icon="mdi-timer-sand" size="20" color="amber-lighten-1"></v-icon>
                </template>
                <v-row>
                  <v-col>
                    <v-row align="center" justify="space-between" density="compact">
                      <v-col cols="12" sm="12" class="mt-2 mt-sm-0">
                        <div class="d-inline-flex align-center ga-2 font-weight-bold bg-black-opacity-50 text-h2 text-amber roun">
                          <span v-if="isSeasonEnded">{{ t('dailyReport.season.ended') }}</span>
                          <i18n-t v-else keypath="dailyReport.season.remainingDays" tag="span">
                            <template #days>
                              <span class="bg-amber px-1 rounded-lg">{{ seasonDaysRemaining }}</span>
                            </template>
                          </i18n-t>
                        </div>
                      </v-col>

                      <v-col cols="12" sm="12">
                        <div class="d-flex align-center ga-2">
                          <div>
                            <p class="text-subtitle-1 font-weight-bold text-white">{{ seasonName }}</p>
                            <p v-if="seasonDateRange" class="text-medium-emphasis">
                              {{ seasonDateRange }}
                            </p>
                          </div>
                        </div>
                      </v-col>
                    </v-row>
                  </v-col>
                  <v-col cols="5">
                    <SeasonViewWidget :data="currentSeason"></SeasonViewWidget>
                  </v-col>
                </v-row>
              </AffixBoxHasTitleView>
            </v-col>
          </v-row>
        </div>
      </div>
      <!-- 赛季与日报总览 E -->

      <!-- 内容 S -->
      <div class="px-4">
        <v-row>
          <!-- 势力战争态势 -->
          <v-col cols="12" lg="6">
            <AffixBoxHasTitleView class="section-card h-100" disabled-title>
              <template v-slot:title>
                {{ t("dailyReport.stateOfWar.title") }}
              </template>

              <!-- 阵营几比几 对决战报看板 S -->
              <div class="faction-battle-banner px-4 rounded-lg mb-4 position-relative overflow-hidden">
                <v-row align="center" justify="center" density="compact">
                  <!-- 阵营 A -->
                  <v-col cols="5" class="text-center pr-2">
                    <div class="d-flex flex-column align-center">
                      <v-avatar size="44" rounded="lg" class="faction-avatar border mb-2" :style="{ borderColor: factionAColor }">
                        <FactionIconWidget :name="factionAKey" size="36"></FactionIconWidget>
                      </v-avatar>
                      <div class="text-subtitle-2 font-weight-bold text-truncate w-100 mb-1" :style="{ color: factionAColor }">
                        <FactionNameWidget :id="factionAKey"></FactionNameWidget>
                      </div>
                      <div class="faction-score text-h4 font-weight-black" :style="{ color: factionAColor }">
                        {{ scoreFactionA }}
                      </div>
                    </div>
                  </v-col>

                  <!-- VS 标识 -->
                  <v-col cols="2" class="text-center position-relative">
                    <div class="vs-badge">
                      <img src="@/assets/images/icon-stateOfWar-vs.webp" alt="VS" class="vs-img"/>
                    </div>
                  </v-col>

                  <!-- 阵营 B -->
                  <v-col cols="5" class="text-center pl-2">
                    <div class="d-flex flex-column align-center">
                      <v-avatar size="44" rounded="lg" class="faction-avatar border mb-2" :style="{ borderColor: factionBColor }">
                        <FactionIconWidget :name="factionBKey" size="36"></FactionIconWidget>
                      </v-avatar>
                      <div class="text-subtitle-2 font-weight-bold text-truncate w-100 mb-1" :style="{ color: factionBColor }">
                        <FactionNameWidget :id="factionBKey"></FactionNameWidget>
                      </div>
                      <div class="faction-score text-h4 font-weight-black" :style="{ color: factionBColor }">
                        {{ scoreFactionB }}
                      </div>
                    </div>
                  </v-col>
                </v-row>

                <!-- 对抗比分进度条 -->
                <div class="score-ratio-bar mt-3">
                  <div class="d-flex align-center w-100 rounded-pill overflow-hidden ratio-track">
                    <div
                        class="ratio-fill-a transition-all"
                        :style="{ width: `${percentFactionA}%`, backgroundColor: factionAColor }"></div>
                    <div
                        class="ratio-fill-b transition-all"
                        :style="{ width: `${percentFactionB}%`, backgroundColor: factionBColor }"></div>
                  </div>
                  <div class="d-flex justify-space-between text-caption mt-1 font-weight-medium">
                    <span :style="{ color: factionAColor }">{{ percentFactionA }}%</span>
                    <span :style="{ color: factionBColor }">{{ percentFactionB }}%</span>
                  </div>
                </div>
              </div>
              <!-- 阵营几比几 对决战报看板 E -->

              <!-- 战争进程当前时间信息 S -->
              <div v-if="activeCycle" class="war-cycle-info bg-black-opacity-40 mb-3">
                <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-2">
                  <div class="d-flex align-center ga-2">
                    <span class="font-weight-bold text-body-2 text-white">
                      {{ t("dailyReport.stateOfWar.currentCycle", {cycle: activeCycle.cycleNumber}) }}
                    </span>
                    <span v-if="activeCycleTimeRange" class="text-medium-emphasis">
                      ({{ activeCycleTimeRange }})
                    </span>
                  </div>

                  <!-- 当前战期战况细览 (区域分布简报) -->
                  <div v-if="activeCycle.totals" class="d-flex justify-space-between align-center text-caption">
                    <v-spacer></v-spacer>
                    <div class="d-flex align-center ga-3">
                    <span :style="{ color: factionAColor }" class="font-weight-bold">
                      <FactionNameWidget :id="factionAKey"></FactionNameWidget>
                      {{ activeCycle.totals[factionAKey] || 0 }} 战区
                    </span>
                      <span class="opacity-30">|</span>
                      <span :style="{ color: factionBColor }" class="font-weight-bold">
                      <FactionNameWidget :id="factionBKey"></FactionNameWidget>
                      {{ activeCycle.totals[factionBKey] || 0 }} 战区
                    </span>
                    </div>
                  </div>
                </div>

                <!-- 争夺中战区列表  -->
                <div v-if="activeCycleZones.length > 0" class="contested-mini-list mt-3">
                  <div class="d-flex flex-column ga-2">
                    <div
                        v-for="z in activeCycleZones"
                        :key="z.id || z.name"
                        class="contested-item py-2 rounded border bg-black-opacity-30">
                      <div class="d-flex align-center justify-space-between ga-2 mb-1">
                        <div class="d-flex align-center ga-1 text-truncate mr-2">
                          <span class="font-weight-medium text-truncate"><ZoneName :id="z.name"/></span>
                          <span class="opacity-40 text-truncate"><RegionName :id="z.region"/></span>
                        </div>

                        <v-chip
                            size="x-small"
                            :style="{ borderColor: z.isTied ? '#888' : (z.leadingFaction === factionAKey ? factionAColor : factionBColor), color: z.isTied ? '#aaa' : (z.leadingFaction === factionAKey ? factionAColor : factionBColor) }"
                            variant="tonal"
                            class="font-weight-bold shrink-0">
                          <template v-if="z.isTied">
                            {{ t('stateOfWar.tied') }}
                          </template>
                          <template v-else>
                            <FactionNameWidget :id="z.leadingFaction"/>
                            {{ t('stateOfWar.leading') }}
                          </template>
                        </v-chip>
                      </div>

                      <!-- 战资数据对比与百分比 -->
                      <div class="d-flex align-center justify-space-between mb-1">
                        <span :style="{ color: factionAColor }">
                          {{ formatCompactNumber(z[factionAKey]) }} ({{ z.percentA }}%)
                        </span>
                        <span :style="{ color: factionBColor }">
                          {{ formatCompactNumber(z[factionBKey]) }} ({{ z.percentB }}%)
                        </span>
                      </div>

                      <!-- 对抗进度条 -->
                      <v-progress-linear
                          height="4"
                          rounded
                          :model-value="z.percentA"
                          :color="factionAColor"
                          :bg-color="factionBColor"
                          bg-opacity="1">
                      </v-progress-linear>
                    </div>
                  </div>
                </div>
              </div>
            </AffixBoxHasTitleView>
          </v-col>

          <!-- 近期活动 -->
          <v-col cols="12" lg="6">
            <AffixBoxHasTitleView class="section-card h-100" disabled-title>
              <template v-slot:title>
                {{ t("dailyReport.calendar.title") }}
              </template>

              <!-- 加载中状态 -->
              <div v-if="calendarLoading" class="py-8 text-center">
                <Loading size="36"></Loading>
              </div>

              <!-- 空状态 -->
              <div
                  v-else-if="parsedCalendarEvents.length === 0"
                  class="py-8 text-center text-medium-emphasis">
                <v-icon icon="mdi-calendar-blank-outline" size="40" class="mb-2 opacity-30"></v-icon>
                <p class="text-caption mb-0">{{ t("dailyReport.calendar.noEvents") }}</p>
              </div>

              <!-- 活动列表 S -->
              <div v-else class="d-flex flex-column ga-3">
                <!-- 活动卡片 -->
                <v-card
                    variant="text"
                    v-for="ev in parsedCalendarEvents.slice(0, 4)"
                    :key="ev.id + ev.startMs"
                    class="event-item-card pb-3 transition-all"
                    :class="{ 'is-active-event': ev.isOngoing }">
                  <div class="d-flex align-start justify-space-between ga-2 mb-2">
                    <div>
                      <div class="d-flex align-center ga-2 flex-wrap">
                        <span class="text-h6 font-weight-bold" :class="{'text-amber': ev.isOngoing}">
                          {{ ev.name }}
                        </span>
                        <v-chip
                            size="x-small"
                            :color="ev.isOngoing ? 'amber-darken-2' : 'grey-darken-2'"
                            variant="flat"
                            class="font-weight-bold text-black">
                          {{ ev.isOngoing ? t("dailyReport.calendar.ongoing") : t("dailyReport.calendar.upcoming") }}
                        </v-chip>
                      </div>
                      <p v-if="ev.description" class="text-medium-emphasis line-clamp-2 mt-1 mb-0">
                        {{ ev.description }}
                      </p>
                    </div>

                    <div class="text-right shrink-0">
                      <div class="font-weight-medium text-amber">
                        {{ ev.isOngoing ? t("dailyReport.season.remainingDays", {days: ev.daysRemainingOrUntil}) : t("dailyReport.calendar.startsInDays", {days: ev.daysRemainingOrUntil}) }}
                      </div>
                      <div class="text-disabled">
                        <u class="u">{{ ev.startDateStr }}</u> ~ <u class="u">{{ ev.endDateStr }}</u>
                      </div>
                    </div>
                  </div>

                  <!-- 掉落物预览 -->
                  <div v-if="ev.droppeds && Object.keys(ev.droppeds).length > 0" class="d-flex align-center">
                    <div class="d-flex align-center ga-1 flex-wrap ml-n2">
                      <ItemSlotBase
                          v-for="(dropInfo, dropId) in Object.entries(ev.droppeds).slice(0, 4)"
                          :key="dropId"
                          size="55px"
                          class="d-flex justify-center align-center mini-drop-slot">
                        <template v-if="(dropInfo[1] as any).category === 'item' && !(dropInfo[1] as any).isUnknown">
                          <ItemIconWidget :id="dropInfo[0]" :padding="0" :margin="0" :size="28"></ItemIconWidget>
                        </template>
                        <template v-else-if="(dropInfo[1] as any).category === 'material' && !(dropInfo[1] as any).isUnknown">
                          <MaterialIconWidget :id="dropInfo[0]" :padding="0" :margin="0" :size="28"></MaterialIconWidget>
                        </template>
                        <template v-else-if="(dropInfo[1] as any).category === 'cosmetic' && !(dropInfo[1] as any).isUnknown">
                          <CosmeticIconWidget :id="dropInfo[0]" :padding="0" :margin="0" :size="28"></CosmeticIconWidget>
                        </template>
                        <template v-else>
                          <v-icon size="16">mdi-help</v-icon>
                        </template>
                      </ItemSlotBase>

                      <ItemSlotBase
                          v-if="Object.keys(ev.droppeds).length > 4"
                          size="32px"
                          class="d-flex justify-center align-center text-caption font-weight-bold">
                        +{{ Object.keys(ev.droppeds).length - 4 }}
                      </ItemSlotBase>
                    </div>
                  </div>
                </v-card>
              </div>
              <!-- 活动列表 E -->
            </AffixBoxHasTitleView>
          </v-col>

          <!-- 鉴赏家 S -->
          <v-col cols="12" lg="12" v-if="showConnoisseur && Boolean(connoisseurReport?.id)" class="mt-10">
            <AffixBoxHasTitleView class="section-card h-100" disabled-title>
              <template v-slot:title>
                {{ t("dailyReport.connoisseur.title") }}
              </template>

              <!-- 周报与评论 S -->
              <div class="mb-4">
                <p class="text-subtitle-1 font-weight-bold text-amber-lighten-3 mb-1">
                  {{ connoisseurReport.title || t("smugglersReport.title") }}
                </p>
                <p class="text-medium-emphasis mb-0">
                  {{ t("smugglersReport.view.startTime") }}:
                  <TimeView :time="connoisseurReport.startTime"></TimeView>
                  ~
                  {{ t("smugglersReport.view.endTime") }}:
                  <TimeView :time="connoisseurReport.endTime"></TimeView>
                </p>
              </div>

              <SmugglersReportShowItemWidget
                  readonly
                  :data="connoisseurReport.content"></SmugglersReportShowItemWidget>

              <p class="text-h6 text-amber mb-1">{{ t("smugglersReport.view.connoisseurs") }}</p>
              <p class="opacity-60 text-caption mb-3">{{ t("smugglersReport.view.connoisseursDesc") }}</p>

              <v-row v-if="connoisseurComments.length > 0">
                <v-col cols="4" v-for="(comment, index) in connoisseurComments"
                       :key="index">
                  <v-card variant="text" width="360px" min-height="140px">
                    <v-row>
                      <v-col cols="auto">
                        <AccountCardWidget :id="comment.userId">
                          <UserAvatar :src="comment.userAvatar || ''" class="bg-black" size="50px"></UserAvatar>
                        </AccountCardWidget>
                      </v-col>
                      <v-col>
                        <AccountCardWidget :id="comment.userId">
                          <b class="u">{{ comment.username }}</b>
                        </AccountCardWidget>

                        <div class="opacity-60">
                          <TimeView :time="comment.createdTime"></TimeView>
                        </div>

                        <Textarea
                            readonly
                            class="opacity-60 mt-2"
                            :value="comment.content" v-if="comment.content" min-height="30"></Textarea>
                      </v-col>
                    </v-row>
                  </v-card>
                </v-col>
              </v-row>
              <EmptyView v-else></EmptyView>
              <!-- 周报与评论 E -->
            </AffixBoxHasTitleView>
          </v-col>
          <!-- 鉴赏家 E -->

          <!-- 本赛季配装 S -->
          <v-col cols="12" v-if="showAssembly" class="mt-10">
            <AffixBoxHasTitleView class="section-card h-100" disabled-title>
              <template v-slot:title>
                {{ t("dailyReport.assembly.title") }}
              </template>

              <!-- 加载中状态 -->
              <div v-if="assemblyLoading" class="py-8 text-center">
                <Loading size="36"></Loading>
              </div>

              <!-- 空状态 -->
              <div
                  v-else-if="seasonAssemblies.length === 0"
                  class="py-8 text-center text-medium-emphasis">
                <v-icon icon="mdi-package-variant-closed" size="40" class="mb-2 opacity-30"></v-icon>
                <p class="text-caption mb-0">{{ t("dailyReport.assembly.noAssemblies") }}</p>
              </div>

              <!-- 配装列表 S -->
              <v-row v-else density="compact" :gap="40">
                <v-col
                    v-for="assembly in seasonAssemblies"
                    :key="assembly.uuid"
                    cols="12"
                    sm="6"
                    lg="4">
                  <DailyReportAssemblyCard :item="assembly"/>
                </v-col>
              </v-row>
              <!-- 配装列表 E -->
            </AffixBoxHasTitleView>
          </v-col>
          <!-- 本赛季配装 E -->

          <!-- 当前可用掉宝 S -->
          <v-col cols="12" v-if="showDrop && activeCampaigns.length > 0" class="mt-10">
            <AffixBoxHasTitleView class="section-card h-100" disabled-title>
              <template v-slot:title>
                {{ t("dailyReport.drop.title") }}
              </template>

              <!-- 掉宝卡片列表 -->
              <div class="d-flex flex-column ga-4 mx-n5">
                <DropWidget
                    v-for="campaign in activeCampaigns"
                    :key="campaign.id || campaign.campaignId"
                    :campaign="campaign"
                    :is-active-card="true" />
              </div>
            </AffixBoxHasTitleView>
          </v-col>
          <!-- 当前可用掉宝 E -->
        </v-row>
      </div>
      <!-- 内容 E -->
    </v-card>
  </div>
  </v-defaults-provider>
</template>

<style scoped lang="less">
.daily-report-wrapper {
  width: 100%;
  margin: 0 auto;
}

.header-icon-avatar {
  border-color: rgba(255, 179, 0, 0.4) !important;
}

.season-banner-box {
  backdrop-filter: blur(8px);
}

.bg-black-opacity-50 {
  background-color: rgba(0, 0, 0, 0.5);
  border-color: rgba(255, 255, 255, 0.1) !important;
}

.bg-black-opacity-40 {
  background-color: rgba(0, 0, 0, 0.4);
  border-color: rgba(255, 255, 255, 0.06) !important;
}

.bg-black-opacity-30 {
  background-color: rgba(0, 0, 0, 0.3);
  border-color: rgba(255, 255, 255, 0.05) !important;
}

.bg-surface-variant-dark {
  background-color: #191919;
}

.faction-battle-banner {
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.6) 0%, rgba(10, 10, 10, 0.8) 100%);
  border-color: rgba(255, 255, 255, 0.08) !important;
}

.faction-avatar {
  background-color: #000;
}

.vs-badge {
  display: flex;
  justify-content: center;
  align-items: center;

  .vs-img {
    height: 48px;
    filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.8));
  }
}

.ratio-track {
  height: 8px;
  background-color: #2a2a2a;
}

.ratio-fill-a,
.ratio-fill-b {
  height: 100%;
}

.event-item-card {
  &.is-active-event {
  }
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mini-drop-slot {
  border-radius: 4px;
}


</style>
