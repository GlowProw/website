<script setup lang="ts">
import {computed} from "vue";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";

const props = defineProps<{ id: string }>(),
    {ultimate} = useI18nReadName()

let getDescription = computed(() => {
  return `${ultimate(props.id).description() || '-'}`
})

defineOptions({
  name: "UltimateDescription"
})
</script>

<template>
  <span>{{ getDescription }}</span>
</template>

<style scoped lang="less">

</style>
