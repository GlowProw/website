<script setup lang="ts">
import {useRoute} from "vue-router";

import NpcCardDetail from "@/components/snbWidget/npcCardDetail.vue";

const route = useRoute();
const id = (route.params.id as string) || '';
</script>

<template>
  <div class="npc-widget d-flex justify-center">
    <NpcCardDetail
        :id="id"
        :is-widget="true"
        :is-show-open-detail="false"
    />
  </div>
</template>

<style scoped lang="less">
.npc-widget {
  background-color: transparent;
  width: 100%;
}
.npc-widget > :first-child {
  min-width: 600px;
  max-width: none;
  width: 100%;
}
</style>
