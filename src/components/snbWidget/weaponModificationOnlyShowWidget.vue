<script setup lang="ts">
import {Item} from "glow-prow-data";
import {onMounted, ref} from "vue";

import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import ItemSlotBase from "@/components/snbWidget/ItemSlotBase.vue";
import ModDescription from "@/components/snbWidget/modDescription.vue";
import ModIconWidget from "@/components/snbWidget/modIconWidget.vue";
import ModName from "@/components/snbWidget/modName.vue";
import RhombusWidget from "@/components/snbWidget/rhombusWidget.vue";

// 模组品质图标统一走 CDN，本地不再打包这些图片
const MOD_TYPE_ICON_CATEGORY = 'modifications/slotTypeIcons'
const cdnStore = useCDNAssetsServiceStore()
const getModTypeIconUrl = (type: string) => cdnStore.currentService.image.url({
  'glow-prow': {id: type, category: MOD_TYPE_ICON_CATEGORY},
  'glow-prow-zh-cn': {id: type, category: MOD_TYPE_ICON_CATEGORY},
  'local-test': {id: type, category: MOD_TYPE_ICON_CATEGORY}
})

const props = withDefaults(defineProps<{
  itemData?: Item | null
  modData?: any[] | null
}>(), {
  itemData: null,
  modData: () => []
})

let modIconImages = ref({}),
    modStyleConfig: Record<string, string> = {
      'basic': 'rgba(208,255,208,0.14)',
      'advanced': 'rgba(187,220,255,0.14)',
      'special': 'rgba(249,235,255,0.14)',
      'mythic': 'rgba(255,183,77,0.14)'
    }

onMounted(() => {
  onReady()
})

const onReady = () => {
  modIconImages.value = {
    basic: getModTypeIconUrl('basic'),
    advanced: getModTypeIconUrl('advanced'),
    special: getModTypeIconUrl('special'),
    mythic: getModTypeIconUrl('mythic')
  };
}

defineOptions({name: 'WeaponModificationOnlyShowWidget'})
</script>

<template>
  <template v-for="(mod, modIndex) in (modData || [])" :key="modIndex">
    <div v-if="mod && mod.value && mod.value.id != null">
      <v-row no-gutters density="compact" align="start">
        <v-col cols="auto" class="d-flex justify-center align-center">
          <ItemSlotBase size="45px"
                        class="pa-1"
                        :margin="0"
                        :is-auto-size="false">
            <v-card
                class="pa-1 w-100 h-100"
                :color="`color-mix(in srgb, ${modStyleConfig[mod.type]} 5%, #000 95%)`">
              <v-img :src="modIconImages[mod.type]"/>
            </v-card>
          </ItemSlotBase>
          <ItemSlotBase size="45px"
                        :margin="0"
                        :is-auto-size="false">
            <ModIconWidget :id="mod.value.id"></ModIconWidget>
          </ItemSlotBase>
        </v-col>
        <v-col v-if="mod.value">
          <div class="w-100 text-caption">
            <ModName :id="mod.value.id" :grade="mod.value.grade"></ModName>
            <ModDescription class="opacity-50" :id="mod.value.id" :variants="mod.value.variants" :grade="mod.value.grade" :type="itemData?.type"></ModDescription>
          </div>
        </v-col>
      </v-row>
    </div>
  </template>
</template>

<style scoped lang="less">
</style>
