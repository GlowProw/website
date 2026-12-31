<script setup lang="ts">
import {Items, Materials, Ships} from 'glow-prow-data';
import {ref} from "vue";
import {useI18n} from "vue-i18n";

import {useCalculatorStore} from "~/stores/calculatorStore";
import {useNoticeStore} from "~/stores/noticeStore";

import {storageIntermediateTransfer, apis} from "@/assets/sripts";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {usePageHotkeys} from "@/assets/sripts/page_hotkeys";

import ExcludeMaterialPanel from "./ExcludeMaterialPanel.vue";
import ImportAssemblyDialog from "./ImportAssemblyDialog.vue";
import ResultListView from "./ResultListView.vue";
import ResultSankeyView from "./ResultSankeyView.vue";
import SaveConfigDialog from "./SaveConfigDialog.vue";
import TargetPanel from "./TargetPanel.vue";
import EmptyView from "@/components/EmptyView.vue";
import Footer from "@/components/Footer.vue";
import Header from "@/components/Header.vue";
import Silk from "@/components/Silk.vue";

const {t} = useI18n()
const store = useCalculatorStore()
const noticeStore = useNoticeStore()
const i18nReadName = useI18nReadName()

const configDialog = ref<InstanceType<typeof SaveConfigDialog> | null>(null)

const fileInput = ref<HTMLInputElement | null>(null)
const importType = ref<'json' | 'csv'>('json')

const importAssemblyDialog = ref(false)

/**
 * 获取物品、材料或船只的显示名称
 * @param {string} id 标识符
 *
 * @returns {string} 返回结果
 */
const getDisplayName = (id: string): string => {
  try {
    let nameData: any = null
    if (Materials[id]) nameData = i18nReadName.material(id)
    else if (Items[id]) nameData = i18nReadName.item(id)
    else if (Ships[id]) nameData = i18nReadName.ship(id)
    else nameData = i18nReadName.material(id)

    const name = nameData.name()
    if (name && typeof name === 'string' && name !== id) return name
  } catch (e) {
  }
  return id
};

/**
 * 导出 CSV 材料清单
 */
const onExportCSV = () => {
  store.exportCSV(
      getDisplayName,
  )
};

/**
 * 打开配置存档管理对话框
 */
const onOpenConfigDialog = () => {
  if (configDialog.value) {
    configDialog.value.dialog = true
  }
};

/**
 * 触发文件导入流程
 * @param {'json' | 'csv'} type 导入文件类型 ('json' | 'csv')
 */
const onImportTrigger = (type: 'json' | 'csv') => {
  importType.value = type
  if (fileInput.value) {
    fileInput.value.value = ''
    fileInput.value.accept = type === 'json' ? '.json' : '.csv'
    fileInput.value.click()
  }
};

/**
 * 当选择文件后执行导入
 * @param {Event} e 事件对象
 */
const onFileImport = (e: Event) => {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return
  const file = target.files[0]
  store.importFile(file, importType.value)
};

/**
 * 触发一次现有响应式量化计算
 */
const onCalculate = () => {
  if (store.targets.length <= 0) {
    noticeStore.warning(t('calculator.targets.noTargets'))
    return
  }
  // 材料结果由 store 的计算属性即时产出，读取即可复用既有计算逻辑
  void store.flatMaterials
};

/**
 * 复制当前量化计算结果
 */
const onCopyResult = async () => {
  const materials = store.flatMaterials
  if (materials.length <= 0) {
    noticeStore.warning(t('calculator.ui.emptyFlatMaterials'))
    return
  }

  const text = materials
      .map((material) => `${getDisplayName(material.id)} ×${material.totalQuantity}`)
      .join('\n')

  try {
    await navigator.clipboard.writeText(text)
    noticeStore.success(t('basic.tips.copySuccess'), {mode: 'minimal'})
  } catch (e) {
    noticeStore.error(t('basic.tips.copyFailed'))
  }
};

/**
 * 重置量化计算，清空全部目标
 */
const onResetCalculator = () => {
  store.clearTargets()
};

/**
 * 绑定计算器页面快捷键
 */
usePageHotkeys({
  calculatorCalculate: onCalculate,
  calculatorCopyResult: onCopyResult,
  calculatorReset: onResetCalculator,
})
</script>

<template>
  <v-app>
    <Header/>
    <v-main>
      <div class="calculator-background">
        <div class="calculator-pattern">
          <v-card height="200px">
            <template v-slot:image>
              <Silk
                  :speed="3"
                  :scale=".7"
                  :color="'#1c1c1c'"
                  :noise-intensity="0.1"
                  :rotation="-.6"
                  class="bg-black">
              </Silk>
            </template>
            <template v-slot:default>
              <v-breadcrumbs density="compact" class="ma-0 pa-0">
                <v-container>
                  <v-breadcrumbs-item to="/">{{ t('portal.title') }}</v-breadcrumbs-item>
                  <v-breadcrumbs-divider/>
                  <v-breadcrumbs-item>{{ t('calculator.title') }}</v-breadcrumbs-item>
                </v-container>
              </v-breadcrumbs>
              <v-divider opacity=".01"></v-divider>

              <v-container class="position-relative">
                <p class="mx-1 opacity-60">{{ t('calculator.description') }}</p>

                <div class="position-absolute top-0 right-0 opacity-10 d-flex ga-2">
                  <v-icon icon="mdi-calculator-variant" size="120"></v-icon>
                </div>
              </v-container>
            </template>
          </v-card>
          <v-divider opacity=".06"></v-divider>

          <div class="bg-black">
            <v-container class="position-relative">
              <v-row align="center">
                <v-col>
                  <!-- 视图切换 -->
                  <div>
                    <v-card-text class="pa-0">
                      <v-btn-toggle
                          v-model="store.displaySettings.viewMode"
                          mandatory
                          density="compact"
                          color="amber">
                        <v-btn value="list">
                          <v-icon icon="mdi-format-list-bulleted-type" class="mr-1" size="18"/>
                          {{ t('calculator.results.listView') }}
                        </v-btn>
                        <v-btn value="sankey">
                          <v-icon icon="mdi-chart-sankey" class="mr-1" size="18"/>
                          {{ t('calculator.results.sankeyView') }}
                        </v-btn>
                      </v-btn-toggle>
                    </v-card-text>
                  </div>
                </v-col>
                <v-spacer/>
                <v-col cols="auto">
                  <div class="d-flex ga-2">
                    <!-- 配置管理 S -->
                    <v-btn variant="tonal" color="amber" @click="onOpenConfigDialog">
                      <v-icon icon="mdi-content-save-cog" class="mr-1"/>
                      {{ t('calculator.config.title') }}
                    </v-btn>
                    <!-- 配置管理 E -->

                    <v-divider vertical inset opacity=".5"></v-divider>

                    <v-menu>
                      <template v-slot:activator="{props}">
                        <v-btn v-bind="props">
                          <v-icon>mdi-dots-vertical</v-icon>
                        </v-btn>
                      </template>
                      <v-list min-width="300">
                        <!-- 导入 -->
                        <v-list-subheader>
                          {{ t('calculator.import.title') }}
                        </v-list-subheader>
                        <v-list-item @click="onImportTrigger('json')">
                          <template v-slot:prepend>
                            <v-icon icon="mdi-code-json"/>
                          </template>
                          <v-list-item-title>{{ t('calculator.import.json') }}</v-list-item-title>
                        </v-list-item>
                        <v-list-item @click="onImportTrigger('csv')">
                          <template v-slot:prepend>
                            <v-icon icon="mdi-file-delimited"/>
                          </template>
                          <v-list-item-title>{{ t('calculator.import.csv') }}</v-list-item-title>
                        </v-list-item>
                        <v-list-item @click="importAssemblyDialog = true">
                          <template v-slot:prepend>
                            <v-icon icon="mdi-ship-wheel"/>
                          </template>
                          <v-list-item-title>{{ t('calculator.import.importBuild') }}</v-list-item-title>
                        </v-list-item>

                        <!-- 导出 -->
                        <v-list-subheader>{{ t('calculator.export.title') }}</v-list-subheader>
                        <v-list-item @click="store.exportJSON()">
                          <template v-slot:prepend>
                            <v-icon icon="mdi-code-json"/>
                          </template>
                          <v-list-item-title>{{ t('calculator.export.json') }}</v-list-item-title>
                        </v-list-item>
                        <v-list-item @click="onExportCSV()">
                          <template v-slot:prepend>
                            <v-icon icon="mdi-file-delimited"/>
                          </template>
                          <v-list-item-title>{{ t('calculator.export.csv') }}</v-list-item-title>
                        </v-list-item>
                      </v-list>
                    </v-menu>
                  </div>
                </v-col>
              </v-row>
            </v-container>
          </div>

          <v-divider></v-divider>

          <v-container>
            <v-row>
              <!-- 左侧：设置面板 -->
              <v-col cols="12" md="5" lg="4">
                <TargetPanel class="mb-4"/>
                <ExcludeMaterialPanel/>
              </v-col>

              <!-- 右侧：结果展示 -->
              <v-col cols="12" md="7" lg="8">
                <!-- 结果视图 S -->
                <ResultListView v-if="store.displaySettings.viewMode === 'list'"/>
                <ResultSankeyView v-else/>
                <!-- 结果视图 E -->
              </v-col>
            </v-row>
          </v-container>
        </div>
      </div>
    </v-main>
    <Footer/>

    <!-- 配置文件上传 -->
    <input type="file" ref="fileInput" @change="onFileImport" style="display: none"/>

    <!-- 配置对话框 -->
    <SaveConfigDialog ref="configDialog"/>

    <!-- 导入配装对话框 -->
    <ImportAssemblyDialog v-model="importAssemblyDialog"/>
  </v-app>
</template>

<style scoped lang="less">
.calculator-background {
  min-height: 100vh;
}

.calculator-pattern {
  --offset-x: 0px;
  --offset-y: 0px;
  --size: 80px;
  --color: rgba(255, 255, 255, 0.03);

  background-size: 160px 160px;
  background-repeat: repeat;
  background-position: var(--offset-x) var(--offset-y);
}

.calculator-header {
  background-color: #000;
  position: relative;
  padding-bottom: 20px;

  &:before {
    content: "";
    position: absolute;
    z-index: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 0;
    padding: 6% 0 0;
    background: url(@/assets/images/portal-banner-background.webp) 50% 0 no-repeat;
    background-size: cover;
  }
}
</style>
