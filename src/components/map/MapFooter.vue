<template>
  <div class="map-footer d-flex align-center">
    <div class="map-footer-source text-caption d-flex align-center">
      <v-icon size="12" class="mr-2">mdi-information-outline</v-icon>
      <span>map tiles by</span>
      <HtmlLink class="ml-1" :is-icon="false" :is-iframe-show="false" href="https://mapgenie.io">mapgenie</HtmlLink>
    </div>
    <v-spacer></v-spacer>
    <div class="map-footer-coords text-caption d-flex align-center">
      <span class="u">{{ hoveedCoordinate.longitude?.toFixed(6) }}</span>
      <v-divider vertical class="mx-1"></v-divider>
      <span class="u">{{ hoveedCoordinate.latitude?.toFixed(6) }}</span>
      <template v-if="isDebug">
        <v-divider vertical inset class="mx-5"></v-divider>
        <div class="text-caption opacity-50">
          <span>{{ clickedCoordinate.longitude?.toFixed(6) }}</span>
          <v-divider vertical class="mx-1"></v-divider>
          <span>{{ clickedCoordinate.latitude?.toFixed(6) }}</span>
        </div>
      </template>
      <v-icon size="12" class="ml-2">mdi-map-marker</v-icon>
    </div>
  </div>
</template>

<script setup lang="ts">
import HtmlLink from "@/components/HtmlLink.vue";

defineProps<{
  hoveedCoordinate: { longitude: number; latitude: number };
  clickedCoordinate: { longitude: number; latitude: number };
  isDebug: boolean;
}>();

defineOptions({name: 'MapFooter'});
</script>

<style scoped lang="less">
@import "@/assets/styles/page-layout";

.map-footer {
  .page-layout-footer();

  &-source {
    flex: 0 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &-coords {
    flex: 0 0 auto;
    white-space: nowrap;
  }
}
</style>
