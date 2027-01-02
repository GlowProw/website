<script setup lang="ts">
import {Quests, Questlog} from "glow-prow-data";
import {computed} from "vue";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import QuestIconWidget from "@/components/snbWidget/questIconWidget.vue";
import QuestName from "@/components/snbWidget/questName.vue";

const props = withDefaults(defineProps<{ id: string, isWidget?: boolean }>(), {
  isWidget: false,
}),
    allQuestsMap = Quests as Record<string, Questlog>;

const quest = computed(() => allQuestsMap[props.id] || null);

const subsequentQuests = computed(() => {
  if (!quest.value?.id) return [];
  const currentId = quest.value.id;
  return Object.values(allQuestsMap).filter(q => {
    if (!q.introduction) return false;
    return q.introduction.some(item => (typeof item === 'string' ? item : item.id) === currentId);
  });
});

defineOptions({
  name: 'QuestSubsequentWidget'
})
</script>

<template>
  <template v-if="subsequentQuests.length > 0">
    <div>
      <slot></slot>
    </div>
    <v-row class="ga-6 mb-2" justify="center">
      <v-card v-for="(sub, index) in subsequentQuests"
              :key="index"
              class="bg-transparent"
              :width="isWidget ? undefined : 90">
        <ItemSlotBase size="90px">
          <QuestIconWidget :id="sub.id"></QuestIconWidget>
        </ItemSlotBase>
        <div class="mt-1 text-center" :class="isWidget ? 'text-wrap text-break' : 'singe-line'">
          <QuestName :id="sub.id"></QuestName>
        </div>
      </v-card>
    </v-row>
  </template>
</template>

<style scoped lang="less">
</style>
