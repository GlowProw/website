<script setup lang="ts">
import {ref, watch} from 'vue';
import {useI18n} from 'vue-i18n';
import {useDisplay} from 'vuetify/framework';

import {useNoticeStore} from '~/stores/noticeStore';

import {storage_account} from '@/assets/sripts/index';
import {
  clearSkillTreeMemory,
  getSkillTreeMemoryConfig,
  type SkillTreeMemoryType
} from '@/assets/sripts/skill_tree_memory';

const props = defineProps<{
  modelValue: boolean;
  type: SkillTreeMemoryType;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void;
  (e: 'config-changed'): void;
}>();

const {t} = useI18n();
const {mobile} = useDisplay();
const notice = useNoticeStore();
const activeTab = ref('general');

// 常规设置：节点记忆开关
const rememberSelectedNode = ref(true);

// 常规设置：游览记忆开关
const rememberViewTransform = ref(false);

/**
 * 读取当前已保存的记忆开关配置
 */
const loadCurrentSettings = () => {
  const config = getSkillTreeMemoryConfig(props.type);
  rememberSelectedNode.value = config.rememberSelectedNode;
  rememberViewTransform.value = config.rememberViewTransform;
};

watch(() => props.modelValue, (val) => {
  if (val) loadCurrentSettings();
});

watch(() => props.type, () => {
  loadCurrentSettings();
});

loadCurrentSettings();

/**
 * 切换节点记忆配置项，关闭时清除已记录的选中节点
 */
const onToggleRememberSelectedNode = (val: boolean) => {
  storage_account.updateConfiguration(props.type, 'rememberSelectedNode', Boolean(val));

  if (!val) {
    clearSkillTreeMemory(props.type, 'selectedNode');
  }

  emit('config-changed');
};

/**
 * 切换游览记忆配置项，关闭时清除已记录的画布视野
 */
const onToggleRememberViewTransform = (val: boolean) => {
  storage_account.updateConfiguration(props.type, 'rememberViewTransform', Boolean(val));

  if (!val) {
    clearSkillTreeMemory(props.type, 'viewTransform');
  }

  emit('config-changed');
};

/**
 * 保存设置并关闭弹窗
 */
const onSaveSettings = () => {
  storage_account.updateConfiguration(props.type, 'rememberSelectedNode', rememberSelectedNode.value);
  storage_account.updateConfiguration(props.type, 'rememberViewTransform', rememberViewTransform.value);

  if (!rememberSelectedNode.value) {
    clearSkillTreeMemory(props.type, 'selectedNode');
  }
  if (!rememberViewTransform.value) {
    clearSkillTreeMemory(props.type, 'viewTransform');
  }

  notice.success(t('skillTreeSetting.settingsSaved'));

  emit('config-changed');
  emit('update:modelValue', false);
};

defineOptions({name: 'SkillTreeSetting'});
</script>

<template>
  <v-dialog
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      max-width="850"
      scrollable
      :fullscreen="mobile">
    <v-card border class="skill-tree-setting-card pa-2">
      <v-card-title class="py-10 text-center rounded-lg bg-black">
        <v-icon size="80">mdi-cog</v-icon>
      </v-card-title>

      <v-card-item class="border-b pa-0 px-2 mx-n2">
        <v-tabs v-model="activeTab" color="amber" density="comfortable">
          <v-tab value="general">
            {{ t('skillTreeSetting.generalSettings') }}
          </v-tab>
        </v-tabs>
      </v-card-item>

      <v-card-text class="px-2 py-5" style="max-height: 65vh">
        <!-- 常规设置 S -->
        <div v-show="activeTab === 'general'">
          <v-card border elevation="0">
            <v-list class="bg-transparent" lines="two">
              <v-list-item>
                <v-list-item-title class="font-weight-medium">
                  {{ t('skillTreeSetting.rememberSelectedNode') }}
                </v-list-item-title>
                <v-list-item-subtitle class="text-caption opacity-70">
                  {{ t('skillTreeSetting.rememberSelectedNodeDesc') }}
                </v-list-item-subtitle>
                <template v-slot:append>
                  <v-switch
                      v-model="rememberSelectedNode"
                      color="amber"
                      hide-details
                      inset
                      @update:model-value="onToggleRememberSelectedNode">
                  </v-switch>
                </template>
              </v-list-item>

              <v-divider></v-divider>

              <v-list-item>
                <v-list-item-title class="font-weight-medium">
                  {{ t('skillTreeSetting.rememberViewTransform') }}
                </v-list-item-title>
                <v-list-item-subtitle class="text-caption opacity-70">
                  {{ t('skillTreeSetting.rememberViewTransformDesc') }}
                </v-list-item-subtitle>
                <template v-slot:append>
                  <v-switch
                      v-model="rememberViewTransform"
                      color="amber"
                      hide-details
                      inset
                      @update:model-value="onToggleRememberViewTransform">
                  </v-switch>
                </template>
              </v-list-item>
            </v-list>
          </v-card>
        </div>
        <!-- 常规设置 E -->
      </v-card-text>

      <v-card-actions class="py-3 px-6 mx-n2 mb-n2 border-t bg-surface">
        <v-spacer></v-spacer>
        <v-btn
            variant="text"
            @click="emit('update:modelValue', false)">
          {{ t('basic.button.cancel') }}
        </v-btn>
        <v-btn
            variant="flat"
            color="amber"
            @click="onSaveSettings">
          {{ t('basic.button.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="less">
.skill-tree-setting-card {
  border-radius: 12px;
}
</style>
