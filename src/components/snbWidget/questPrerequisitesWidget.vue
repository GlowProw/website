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

const prerequisiteQuests = computed(() => {
  if (!quest.value?.introduction?.length) return [];
  return quest.value.introduction
      .map(item => typeof item === 'string' ? allQuestsMap[item] : item)
      .filter((q): q is Questlog => !!q);
});

defineOptions({
  name: 'QuestPrerequisitesWidget'
})
</script>

<template>
  <template v-if="prerequisiteQuests.length > 0">
    <div>
      <slot></slot>
    </div>
    <v-row class="ga-6 mb-2" justify="center">
      <v-card v-for="(req, index) in prerequisiteQuests"
              :key="index"
              class="bg-transparent"
              :width="isWidget ? undefined : 90">
        <ItemSlotBase size="90px">
          <QuestIconWidget :id="req.id"></QuestIconWidget>
        </ItemSlotBase>
        <div class="mt-1 text-center" :class="isWidget ? 'text-wrap text-break' : 'singe-line'">
          <QuestName :id="req.id"></QuestName>
        </div>
      </v-card>
    </v-row>
  </template>
</template>

<style scoped lang="less">
</style>
