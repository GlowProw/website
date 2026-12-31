<script setup lang="ts">
import {useRoute} from "vue-router";

import TreasureMapCardDetail from "@/components/snbWidget/treasureMapCardDetail.vue";

const route = useRoute();
const id = (route.params.id as string) || '';
</script>

<template>
  <div class="treasure-map-widget d-flex justify-center">
    <TreasureMapCardDetail
        :id="id"
        :is-widget="true"
        :is-show-open-detail="false"
    />
  </div>
</template>

<style scoped lang="less">
.treasure-map-widget {
  background-color: transparent;
  width: 100%;
}
.treasure-map-widget > :first-child {
  min-width: 600px;
  max-width: none;
  width: 100%;
}
</style>
