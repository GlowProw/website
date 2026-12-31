<script setup lang="ts">
import {useRoute} from "vue-router";

import CommoditieCardDetail from "@/components/snbWidget/commoditieCardDetail.vue";

const route = useRoute();
const id = (route.params.id as string) || '';
</script>

<template>
  <div class="commoditie-widget d-flex justify-center">
    <CommoditieCardDetail
        :id="id"
        :is-widget="true"
        :is-show-description="true"
        :is-show-open-detail="false"
    />
  </div>
</template>

<style scoped lang="less">
.commoditie-widget {
  background-color: transparent;
  width: 100%;
}
.commoditie-widget > :first-child {
  min-width: 600px;
  max-width: none;
  width: 100%;
}
</style>
