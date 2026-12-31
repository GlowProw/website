<script setup lang="ts">
import {EmpireSkills} from "glow-prow-data/src/entity/EmpireSkills";
import {computed} from "vue";
import {useRoute} from "vue-router";

import View from "./View.vue";
import Footer from "@/components/Footer.vue";
import Header from "@/components/Header.vue";

const route = useRoute();
// 分享海报页需要 v-main 顶开固定头部，避免面包屑被遮挡；模拟器页仍保持全屏布局
const isSharePage = computed(() => route.name === 'EmpireSkillSimulationShare');
</script>

<template>
  <v-app>
    <Header></Header>
    <v-main v-if="isSharePage">
      <router-view></router-view>
    </v-main>
    <View v-else :skills="EmpireSkills"></View>
    <Footer></Footer>
  </v-app>
</template>
