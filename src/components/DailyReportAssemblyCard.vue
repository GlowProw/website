<script setup lang="ts">
import {nextTick, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";

import AssemblyTouring from "@/components/AssemblyTouring.vue";
import AssemblyWidget from "@/components/AssemblyWidget.vue";

const props = defineProps<{
  item: any;
}>();

const {t} = useI18n();
const assemblyWidgetRef = ref<any>(null);

/**
 * 载入配装数据到画布视图
 */
const loadData = () => {
  if (assemblyWidgetRef.value?.onLoad && props.item) {
    assemblyWidgetRef.value
        .setSetting({
          assemblyUseVersion: props.item?.attr?.assemblyUseVersion,
          isShowItemName: props.item?.attr?.isShowItemName,
        })
        .onLoad(props.item?.assembly || {});
  }
};

onMounted(() => {
  nextTick(() => {
    requestAnimationFrame(() => {
      loadData();
    });
  });
});

watch(() => props.item, () => {
  nextTick(() => {
    requestAnimationFrame(() => {
      loadData();
    });
  });
}, {deep: true});

defineOptions({
  name: "DailyReportAssemblyCard"
});
</script>

<template>
  <v-card
      :to="`/assembly/browse/${item.uuid}/detail`"
      variant="text"
      class="daily-report-assembly-card h-100">
    <div class="daily-report-assembly-card-title" :title="String(item.name || '--')">
      {{ item.name || '--' }}
    </div>
    <div class="daily-report-assembly-card-meta">
      <span class="daily-report-assembly-card-author">
        {{ item.alternativeName || item.username || t('assembly.anonymous') }}
      </span>
      <div class="daily-report-assembly-card-stats">
        <span class="daily-report-assembly-card-stat" :title="t('dailyReport.assembly.comments')">
          <v-icon icon="mdi-comment-outline" size="18" color="amber"/>
          {{ item.commentCount || 0 }}
        </span>
        <span class="daily-report-assembly-card-stat" :title="t('dailyReport.assembly.likes')">
          <v-icon icon="mdi-heart-outline" size="18" color="red-accent-4"/>
          {{ item.likes || 0 }}
        </span>
        <span class="daily-report-assembly-card-stat" :title="t('dailyReport.assembly.views')">
          <v-icon icon="mdi-eye-outline" size="18" color="blue-grey-lighten-3"/>
          {{ item.browseCount || 0 }}
        </span>
      </div>
    </div>
    <div class="daily-report-assembly-card-preview">
      <AssemblyTouring :is-mouse-hover="true" :scale=".37">
        <AssemblyWidget
            :readonly="true"
            :perfect-display="true"
            ref="assemblyWidgetRef"/>
      </AssemblyTouring>
    </div>
  </v-card>
</template>

<style scoped lang="less">
.daily-report-assembly-card {
  background: transparent;
  transition: transform 0.2s ease;

  &-title {
    color: #ffffff;
    font-size: 1.25rem;
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &-author {
    min-width: 0;
    color: rgba(255, 255, 255, 0.6);
    font-size: 1.25rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &-stats {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  &-stat {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 1.25rem;
    color: rgba(255, 255, 255, 0.62);
  }

  &-preview {
    pointer-events: none;
    margin-left: -5px;
  }
}
</style>
