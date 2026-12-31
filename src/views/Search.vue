<script setup lang="ts">
import {useI18n} from "vue-i18n";

import AdsWidget from "@/components/ads/google/index.vue";
import GlobalSearchCoreView from "@/components/GlobalSearchCoreView.vue";
import Silk from "@/components/Silk.vue";

const {t} = useI18n()
</script>

<template>
  <v-main>
    <v-card height="200px">
      <template v-slot:image>
        <Silk
            :speed="3"
            :scale=".7"
            :color="'#1c1c1c'"
            :noise-intensity="0.1"
            :rotation="-.6"
            class="bg-black">
        </Silk>
      </template>
      <template v-slot:default>
        <v-breadcrumbs density="compact" class="ma-0 pa-0">
          <v-container>
            <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
            <v-breadcrumbs-divider></v-breadcrumbs-divider>
            <v-breadcrumbs-item>{{ t('search.title') }}</v-breadcrumbs-item>
          </v-container>
        </v-breadcrumbs>
        <v-divider opacity=".01"></v-divider>

        <v-container class="position-relative">
          <p class="mx-1 opacity-60">{{ t('search.description') }}</p>

          <div class="position-absolute top-0 right-0 opacity-10 d-flex ga-2">
            <v-icon icon="mdi-text-search" size="120"></v-icon>
          </div>
        </v-container>
      </template>
    </v-card>
    <v-divider opacity=".06"></v-divider>

    <v-container>
      <AdsWidget class="my-5" id="none"></AdsWidget>

      <GlobalSearchCoreView></GlobalSearchCoreView>

      <AdsWidget class="my-5" id="none"></AdsWidget>
    </v-container>
  </v-main>
</template>
