<script setup lang="ts">
const props = withDefaults(defineProps<{
  isMouseHover?: boolean;
  scale?: number;
}>(), {
  isMouseHover: false,
  scale: 0.4,
});
</script>

<template>
  <div class="assembly-touring" :class="{'assembly-touring--no-pointer': props.isMouseHover}">
    <div :style="`transform: scale(${scale})`">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="less">
.assembly-touring {
  max-height: 200px;
  cursor: pointer;
  margin-bottom: -10px;
  position: relative;
  width: 100%;

  > div {
    overflow: hidden !important;
    position: relative;
    outline: 0;
    border: 0;
    width: 300%;
    height: 300%;
    transform-origin: top left;
  }

  &--no-pointer > div {
    pointer-events: none;
  }
}
</style>
