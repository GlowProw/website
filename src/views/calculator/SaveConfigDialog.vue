<script setup lang="ts">
import {ref} from "vue";
import {useI18n} from "vue-i18n";

import {useCalculatorStore} from "~/stores/calculatorStore";

import {formatDateInUserTimezone} from "@/assets/sripts";

import StandardDialog from "@/components/StandardDialog.vue";

const {t} = useI18n()
const store = useCalculatorStore()

const dialog = ref(false)
const configName = ref('')

/**
 * 处理保存配置
 */
const onSave = () => {
  if (!configName.value.trim()) return
  store.saveConfig(configName.value.trim())
  configName.value = ''
};

/**
 * 加载指定配置
 *
 * @param {string} uid 唯一标识
 */
const onLoad = (uid: string) => {
  store.loadConfig(uid)
  dialog.value = false
};

/**
 * 确认后删除指定配置
 * @param {string} uid 配置唯一标识
 */
const onDelete = async (uid: string) => {
  const {confirmDialog} = await import('@/assets/sripts/confirm_dialog')
  if (!(await confirmDialog(t('comment.deleteWarning')))) return
  store.deleteConfig(uid)
};

/**
 * 格式化时间戳为日期字符串
 *
 * @param {number} timestamp 时间戳
 */
const formatDate = (timestamp: number) => {
  return formatDateInUserTimezone(timestamp)
};

defineExpose({dialog})
</script>

<template>
  <StandardDialog
      v-model="dialog"
      :title="t('calculator.config.title')"
      icon="mdi-content-save-cog"
      max-width="560"
      scrollable>
    <!-- 保存新配置 -->
    <v-row density="compact" align="center">
      <v-col>
        <v-text-field
            v-model="configName"
            :placeholder="t('calculator.config.name')"
            :label="t('calculator.config.save')"
            density="compact"
            variant="outlined"
            hide-details
            maxlength="50"
            counter="50"
            @keyup.enter="onSave"
        />
      </v-col>
      <v-col cols="auto">
        <v-btn
            color="amber"
            variant="tonal"
            @click="onSave"
            :disabled="!configName.trim()">
          <v-icon icon="mdi-content-save" class="mr-1"/>
          {{ t('basic.button.save') }}
        </v-btn>
      </v-col>
    </v-row>

    <v-divider class="my-4"/>

    <!-- 已保存列表 -->
    <p class="text-subtitle-2 mb-2 font-weight-bold">{{ t('calculator.config.savedConfigs') }}</p>

    <div v-if="store.savedConfigs.length === 0" class="text-center py-6 opacity-50">
      <v-icon icon="mdi-folder-open" size="40" class="mb-2"/>
      <p class="text-body-2">{{ t('calculator.config.noSavedConfigs') }}</p>
    </div>

    <v-list v-else density="compact">
      <v-list-item
          v-for="config in store.savedConfigs"
          :key="config.uid">
        <v-list-item-title class="font-weight-medium">
          {{ config.name }}
        </v-list-item-title>
        <v-list-item-subtitle class="text-caption">
          {{ formatDate(config.createdAt) }} ·
          {{ config.targets.length }} {{ t('calculator.targets.title') }} ·
          {{ config.excludedMaterials.length }} {{ t('calculator.exclude.title') }}
        </v-list-item-subtitle>

        <template v-slot:append>
          <div class="d-flex ga-1">
            <v-btn
                density="compact"
                icon="mdi-download"
                variant="text"
                color="success"
                size="small"
                @click="onLoad(config.uid)"
                :title="t('calculator.config.load')"
            />
            <v-btn
                density="compact"
                icon="mdi-delete"
                variant="text"
                color="error"
                size="small"
                @click="onDelete(config.uid)"
                :title="t('calculator.config.delete')"
            />
          </div>
        </template>
      </v-list-item>
    </v-list>

    <template #actions>
      <v-spacer/>
      <v-btn variant="tonal" @click="dialog = false">{{ t('basic.button.cancel') }}</v-btn>
    </template>
  </StandardDialog>
</template>
