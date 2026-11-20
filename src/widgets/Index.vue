<template>
  <div class="glow-prow-widget-root" id="glow-prow-widget-root">
    <router-view v-slot="{ Component }">
      <component :is="Component" @vue:mounted="handleComponentMounted" />
    </router-view>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { notifyWidgetReady } from '@/widgets/widgetNotifier';

const route = useRoute();

const triggerReadyNotification = () => {
  nextTick(() => {
    // 检查并等待组件内所有 img 标签完成加载
    const root = document.getElementById('glow-prow-widget-root');
    const images = root ? Array.from(root.querySelectorAll('img')) : [];

    const imagePromises = images.map(img => {
      if ((img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth !== 0) {
        return Promise.resolve();
      }
      return new Promise(resolve => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
        // 单张图片最长等待 3.5 秒防挂死
        setTimeout(resolve, 3500);
      });
    });

    Promise.all(imagePromises).finally(() => {
      // 留出首帧渲染与 CSS 动画完成时间
      requestAnimationFrame(() => {
        setTimeout(() => {
          notifyWidgetReady({
            path: route.path,
            params: route.params,
            name: String(route.name || ''),
          });
        }, 300);
      });
    });
  });
};

const handleComponentMounted = () => {
  triggerReadyNotification();
};

onMounted(() => {
  triggerReadyNotification();
});

watch(
  () => route.fullPath,
  () => {
    triggerReadyNotification();
  }
);
</script>

<style scoped>
.glow-prow-widget-root {
  width: 100%;
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  background-color: transparent;
}
</style>
