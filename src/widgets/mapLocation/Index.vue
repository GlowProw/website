<script setup lang="ts">
import { onMounted, nextTick } from "vue";
import { useRoute } from "vue-router";
import MapLocationCardDetail from "@/components/snbWidget/mapLocationCardDetail.vue";
import { notifyWidgetReady } from "@/widgets/widgetNotifier";

const route = useRoute();
const id = (route.params.id as string) || '';

onMounted(() => {
  nextTick(() => {
    setTimeout(() => {
      notifyWidgetReady({ category: 'mapLocation', id });
    }, 350);
  });
});
</script>

<template>
  <div class="mapLocation-widget d-flex justify-center">
    <MapLocationCardDetail
        :id="id"
        :is-widget="true"
        :is-show-open-detail="false"
    />
  </div>
</template>

<style scoped>
.mapLocation-widget {
  background-color: transparent;
  width: 100%;
}
.mapLocation-widget > :first-child {
  min-width: 600px;
  max-width: none;
  width: 100%;
}
</style>
