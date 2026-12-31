<script setup lang="ts">
import Footer from "@/components/Footer.vue";
import Header from "@/components/Header.vue";

defineOptions({
  name: "StateOfWarIndex"
});
</script>

<template>
  <v-app id="state-of-war">
    <Header></Header>
    <v-main>
      <router-view></router-view>
    </v-main>
    <Footer></Footer>
  </v-app>
</template>
