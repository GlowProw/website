<script setup lang="ts">
import {computed, ref} from "vue";
import {useI18n} from "vue-i18n";

import type {MediaNodeAction} from "./mediaCommands";

const props = defineProps({
  /**
   * 悬浮操作层是否显示
   */
  modelValue: {
    type: Boolean,
    default: false,
  },
  /**
   * 是否显示编辑按钮，仅在富文本编辑态开启
   */
  editable: {
    type: Boolean,
    default: false,
  },
  /**
   * 是否显示查看按钮，无效视频地址等场景可关闭
   */
  showView: {
    type: Boolean,
    default: true,
  },
  /**
   * 是否显示收起面板菜单项，仅视频节点开启
   */
  showCollapse: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'view'): void;
  (e: 'edit', event: MouseEvent): void;
  (e: 'menuAction', action: MediaNodeAction | 'collapse'): void;
}>();

const {t} = useI18n();

// 更多操作菜单展开状态
const menuOpen = ref(false);

// 菜单展开期间保持操作层可见，避免鼠标移向菜单时提前关闭
const overlayVisible = computed(() => props.modelValue || menuOpen.value);

/**
 * 派发菜单操作并收起菜单
 * @param action 操作名称
 */
const onMenuAction = (action: MediaNodeAction | 'collapse') => {
  menuOpen.value = false;
  emit('menuAction', action);
};

/**
 * 同步操作层显隐，关闭时一并收起菜单
 * @param value 目标显隐状态
 */
const onOverlayUpdate = (value: boolean) => {
  if (!value) menuOpen.value = false;
  emit('update:modelValue', value);
};
</script>

<template>
  <!-- 媒体悬浮操作层 S -->
  <v-overlay
      :model-value="overlayVisible"
      contained
      scrim="#000"
      :opacity="0.45"
      class="align-center justify-center media-hover-overlay"
      @update:model-value="onOverlayUpdate">
    <!-- 操作图标组 S -->
    <div class="media-hover-actions d-flex align-center justify-center ga-3">
      <v-btn
          v-if="showView"
          icon="mdi-eye-outline"
          variant="tonal"
          size="large"
          color="white"
          :title="t('mediaViewer.view')"
          :aria-label="t('mediaViewer.view')"
          @click.stop="emit('view')">
      </v-btn>
      <v-btn
          v-if="editable"
          icon="mdi-pencil"
          variant="flat"
          size="large"
          color="amber"
          :title="t('basic.button.edit')"
          :aria-label="t('basic.button.edit')"
          @click.stop="emit('edit', $event)">
      </v-btn>

      <!-- 更多操作菜单 S -->
      <v-menu v-if="editable" v-model="menuOpen" location="bottom end" :offset="8">
        <template v-slot:activator="{ props: menuProps }">
          <v-btn
              v-bind="menuProps"
              icon="mdi-dots-vertical"
              variant="tonal"
              size="large"
              color="white"
              :title="t('mediaHover.more')"
              :aria-label="t('mediaHover.more')"
              @click.stop>
          </v-btn>
        </template>
        <v-list density="compact" min-width="200" border rounded="lg" class="pa-1">
          <template v-if="showCollapse">
            <v-list-item
                rounded="lg"
                prepend-icon="mdi-eye-off-outline"
                @click.stop="onMenuAction('collapse')">
              <v-list-item-title>{{ t('mediaHover.collapse') }}</v-list-item-title>
            </v-list-item>
            <v-divider class="my-1"></v-divider>
          </template>

          <v-list-item
              rounded="lg"
              prepend-icon="mdi-arrow-up"
              @click.stop="onMenuAction('moveUp')">
            <v-list-item-title>{{ t('mediaHover.moveUp') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
              rounded="lg"
              prepend-icon="mdi-arrow-down"
              @click.stop="onMenuAction('moveDown')">
            <v-list-item-title>{{ t('mediaHover.moveDown') }}</v-list-item-title>
          </v-list-item>

          <v-divider class="my-1"></v-divider>

          <v-list-item
              rounded="lg"
              prepend-icon="mdi-plus"
              @click.stop="onMenuAction('insertEmptyBefore')">
            <v-list-item-title>{{ t('mediaHover.insertEmptyBefore') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
              rounded="lg"
              prepend-icon="mdi-plus"
              @click.stop="onMenuAction('insertEmptyAfter')">
            <v-list-item-title>{{ t('mediaHover.insertEmptyAfter') }}</v-list-item-title>
          </v-list-item>

          <v-divider class="my-1"></v-divider>

          <v-list-item
              rounded="lg"
              prepend-icon="mdi-delete-outline"
              base-color="error"
              @click.stop="onMenuAction('delete')">
            <v-list-item-title>{{ t('mediaHover.delete') }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
      <!-- 更多操作菜单 E -->
    </div>
    <!-- 操作图标组 E -->
  </v-overlay>
  <!-- 媒体悬浮操作层 E -->
</template>

<style lang="less">
.media-hover-overlay {
  border-radius: inherit;

  .v-overlay__scrim {
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
  }
}

.media-hover-actions {
  .v-btn {
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);

    &:focus-visible {
      outline: 2px solid #fbbf21;
      outline-offset: 2px;
    }
  }
}
</style>
