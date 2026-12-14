<script setup lang="ts">
import RhombusWidget from "@/components/snbWidget/rhombusWidget.vue";
</script>

<template>
  <v-card width="1080px" variant="text" border class="py-16 px-16 mx-auto">
    <v-row class="d-flex align-start my-10">
      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget inactiveColor="rgb(255 255 255 / 40%)" border :size="50"/>
        </v-card>
        <div class="mt-1">
          <p class="text-h6">空</p>
          <p class="opacity-60">插槽没有安装词条</p>
        </div>
      </v-col>
      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget inactiveColor="rgb(255 255 255 / 40%)" border slot-activate :size="50"/>

        </v-card>
        <div class="mt-1">
          <p class="text-h6">精巧词条</p>
          <p class="opacity-60">自行开孔，普通数值词条</p>
        </div>
      </v-col>
      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget inactiveColor="rgb(255 255 255 / 40%)" border slot-activate slot-highlight-activate glow :size="50"/>
        </v-card>
        <div class="mt-1">
          <p class="text-h6">精巧神品词条(满级)</p>
          <p class="opacity-60">自挖孔位，词条数值达到最大值</p>
        </div>
      </v-col>

      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget border border-activate slot-activate :size="50"/>
        </v-card>
        <div class="mt-1">
          <p class="text-h6">掠夺词条(先天)</p>
          <p class="opacity-60">先天词条，词条比"精巧词条"上限提高0.5%～3%，个别更高</p>
        </div>
      </v-col>
      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget border border-activate slot-activate slot-highlight-activate glow :size="50"/>
        </v-card>
        <div class="mt-1">
          <p class="text-h6">掠夺神品词条(满级)</p>
          <p class="opacity-60">词条数值金色，数值极限</p>
        </div>
      </v-col>

      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget border border-activate slot-activate adept-activate :size="50"/>
        </v-card>
        <div class="mt-1">
          <p class="text-h6">熟稔词条</p>
          <p class="opacity-60">比"掠夺词条"上限更高，词条变成'精通xx'词条，上限提升更高，较比原先数值大约多>=25%</p>
        </div>
      </v-col>
      <v-col cols="4" class="text-center">
        <v-card class="mx-auto d-inline-flex align-center justify-center pa-10 mb-1" width="55" height="55">
          <RhombusWidget border border-activate
                         slot-activate slot-highlight-activate
                         glow
                         adept-activate
                         :glow-opacity="0.5"
                         :glow-blur="5"
                         :size="50"/>
        </v-card>
        <div class="mt-1">
          <p class="text-h6">熟稔神品词条(满级)</p>
          <p class="opacity-60">词条金色，数值满级</p>
        </div>
      </v-col>
    </v-row>

    <ul class="mt-16">
      <li>
        不同
        <RhombusWidget border border-activate
                         slot-activate slot-highlight-activate
                         adept-activate
                         :glow-opacity="0.5"
                         :glow-blur="5"
                         :size="20"/>
        <b>上限</b>有区别之分，走私犯中购买<u class="u">“深渊XX箱”</u>开出的武器/<u class="u">克拉肯箱子</u>/<u class="u">走私犯商店</u>或<u class="u">限时活动商店</u>出厂带
        <RhombusWidget border border-activate
                         slot-activate slot-highlight-activate
                         adept-activate
                         :glow-opacity="0.5"
                         :glow-blur="5"
                         :size="20"/>
        武器词条，通常词条值上限18.3%（以精通基础为例）。
      </li>
      <li>
        <u class="u">"漩涡xx箱子"</u>可以出厂
        <RhombusWidget border border-activate
                         slot-activate slot-highlight-activate
                         adept-activate
                         glow
                         :glow-opacity="0.5"
                         :glow-blur="5"
                         :size="20"/>
                         数值最高19.0%（以精通基础为例）
      </li>
      <li>
         <u class="u">"漩涡xx箱子"</u>出品，基础19.0%，扩大属性伤害通常48.0% ...
      </li>
    </ul>
  </v-card>
</template>

<style scoped lang="less">
@import "@/assets/styles/link";
</style>
