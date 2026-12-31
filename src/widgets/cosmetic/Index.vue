<script setup lang="ts">
import {useRoute} from "vue-router";

import CosmeticCardDetail from "@/components/snbWidget/cosmeticCardDetail.vue";

const route = useRoute();
const id = (route.params.id as string) || '';
</script>

<template>
  <div class="cosmetic-widget d-flex justify-center">
    <CosmeticCardDetail
        :id="id"
        :is-widget="true"
        :is-show-description="true"
        :is-show-open-detail="false"
    />
  </div>
</template>

<style scoped lang="less">
.cosmetic-widget {
  background-color: transparent;
  width: 100%;
}
.cosmetic-widget > :first-child {
  min-width: 600px;
  max-width: none;
  width: 100%;
}
</style>
