<template>
  <v-app>
    <Header></Header>
    <v-main v-if="isSharePage">
      <router-view></router-view>
    </v-main>
    <router-view v-else></router-view>
    <Footer></Footer>
  </v-app>
</template>

<script setup lang="ts">
import {computed} from "vue";
import {useRoute} from "vue-router";
import Header from "@/components/Header.vue";
import Footer from "@/components/Footer.vue";

const route = useRoute();
// 分享海报页需要 v-main 顶开固定头部，避免面包屑被遮挡；模拟器页仍保持全屏布局
const isSharePage = computed(() => route.name === 'MasteryShare');
</script>

<style scoped>
</style>
