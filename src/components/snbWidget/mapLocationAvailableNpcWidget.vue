<script setup lang="ts">
import {Npc, Npcs} from "glow-prow-data";
import {computed} from "vue";

import EmptyView from "@/components/EmptyView.vue";
import HorizontalScrollList from "@/components/HorizontalScrollList.vue";
import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import NpcIconWidget from "@/components/snbWidget/npcIconWidget.vue";
import NpcName from "@/components/snbWidget/npcName.vue";

const props = defineProps<{ id: string, category: string }>(),
    npcs = computed(() =>
        Object.values(Npcs)
            .filter((i: Npc) => {
              let anyoneOutpost = (i.location as any).includes('anyoneOutpost') && props.category == 'outpost'
              let anyoneDen = (i.location as any).includes('anyoneDen') && props.category == 'den'
              return (i.location as any).indexOf(props.id) >= 0 || anyoneOutpost || anyoneDen
            }) || []
    )

defineExpose({
  npcs
})

defineOptions({
  name: 'MapLocationAvailableNpcWidget'
})
</script>

<template>
  <HorizontalScrollList :btn-size="30" :is-indicator="false" v-if="npcs && npcs.length > 0">
    <div class="d-inline-flex ga-4">
      <template v-for="(i, index) in npcs" :key="index">
        <v-card class="bg-transparent" max-width="120px" variant="text" :class="{'ml-5': index == 0, 'mr-5': index == npcs.length - 1}">
          <ItemSlotBase size="110px" :padding="0" :margin="0" class="mx-auto">
            <NpcIconWidget :data="i"></NpcIconWidget>
          </ItemSlotBase>
          <div class="mt-1 text-center singe-line">
            <NpcName :data="i"></NpcName>
          </div>
        </v-card>
      </template>
    </div>
  </HorizontalScrollList>
  <EmptyView v-else></EmptyView>
</template>

<style scoped lang="less">

</style>
