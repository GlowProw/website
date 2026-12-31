<script setup lang="ts">
import {computed} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

const route = useRoute();
const {t} = useI18n();

// 根据当前路由名判断所属一级栏目
const activeTab = computed(() => {
  const routeName = String(route.name || "");
  if (routeName.startsWith("Statistics")) return "statistics";
  if (routeName.startsWith("StateOfWar")) return "stateOfWar";
  if (routeName === "News") return "news";
  return "statistics";
});

defineOptions({
  name: "StateHubTabs"
});
</script>

<template>
  <v-tabs :model-value="activeTab"
          color="amber"
          stacked
          align-tabs="start"
          density="comfortable"
          class="primary-tabs state-hub-tabs">
    <v-tab value="statistics"
           class="font-weight-bold text-subtitle-1 px-8"
           :to="{ name: 'StatisticsSeason', params: { lang: route.params.lang } }">
      {{ t('statistics.group') }}
    </v-tab>
    <v-tab value="stateOfWar"
           class="font-weight-bold text-subtitle-1 px-8"
           :to="{ name: 'StateOfWar', params: { lang: route.params.lang } }">
      {{ t('header.functions.stateOfWar.title') }}
    </v-tab>
    <v-tab value="news"
           class="font-weight-bold text-subtitle-1 px-8"
           :to="{ name: 'News', params: { lang: route.params.lang } }">
      {{ t('news.title') }}
    </v-tab>
  </v-tabs>
</template>

<style scoped lang="less">
.state-hub-tabs {
  border-bottom: none;
}
</style>
