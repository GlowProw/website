<script setup lang="ts">
import { onMounted, nextTick } from "vue";
import { useRoute } from "vue-router";
import UltimateCardDetail from "@/components/snbWidget/ultimateCardDetail.vue";
import { notifyWidgetReady } from "@/widgets/widgetNotifier";

const route = useRoute();
const id = (route.params.id as string) || '';

onMounted(() => {
  nextTick(() => {
    setTimeout(() => {
      notifyWidgetReady({ category: 'ultimate', id });
    }, 350);
  });
});
</script>

<template>
  <div class="ultimate-widget d-flex justify-center">
    <UltimateCardDetail
        :id="id"
        :is-widget="true"
        :is-show-open-detail="false"
    />
  </div>
</template>

<style scoped>
.ultimate-widget {
  background-color: transparent;
}
.ultimate-widget > :first-child {
  min-width: 600px;
  max-width: 800px;
  width: 100%;
}
</style>
