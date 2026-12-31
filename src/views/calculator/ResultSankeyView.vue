<script setup lang="ts">
import * as d3 from 'd3';
import {sankey, sankeyLinkHorizontal} from 'd3-sankey';
import {Items, Materials, Ships} from 'glow-prow-data';
import {nextTick, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";

import {useCalculatorStore} from "~/stores/calculatorStore";
import {useCDNAssetsServiceStore} from "~/stores/cdnAssetsStore";

import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import type {SNode, SLink} from "@/assets/types/views";

import AffixBoxHasTitleView from "@/components/AffixBoxHasTitleView.vue";
import EmptyView from "@/components/EmptyView.vue";
import StandardDialog from "@/components/StandardDialog.vue";

const {t, locale} = useI18n()
const {currentService: currentImageService} = useCDNAssetsServiceStore()
const store = useCalculatorStore()
const i18nReadName = useI18nReadName()

const filterDialogOpen = ref(false)

const svgContainer = ref<HTMLElement | null>(null)
const containerWidth = ref(900)
const currentZoomScale = ref(1)

let zoomBehavior: d3.ZoomBehavior<SVGSVGElement, unknown> | null = null
let svgSelection: d3.Selection<SVGSVGElement, unknown, null, undefined> | null = null
let resizeObserver: ResizeObserver | null = null

/**
 * 获取名称
 * @param {string} id
 *
 * @returns {string} 返回结果
 */
const getDisplayName = (id: string): string => {
  try {
    let nameData: any = null
    if (Materials[id]) {
      nameData = i18nReadName.material(id)
    } else if (Items[id]) {
      nameData = i18nReadName.item(id)
    } else if (Ships[id]) {
      nameData = i18nReadName.ship(id)
    } else {
      nameData = i18nReadName.material(id)
    }

    const name = nameData.name()
    if (name && typeof name === 'string' && name !== id) return name
  } catch (e) {
    // 异常回退
  }
  return id
};

/**
 * 生成图
 */
const drawSankey = () => {
  if (!svgContainer.value) return

  const data = store.sankeyData
  if (data.nodes.length === 0) return

  // 清除旧内容
  d3.select(svgContainer.value).selectAll('*').remove()
  zoomBehavior = null
  svgSelection = null

  const margin = {top: 3, right: 200, bottom: 3, left: 0}
  const width = Math.max(400, containerWidth.value - margin.left - margin.right)
  const calculatedHeight = Math.max(700, Math.min(1000, data.nodes.length * 40))
  const height = calculatedHeight - margin.top - margin.bottom

  // 根 SVG 画布
  const svgRoot = d3.select(svgContainer.value)
      .append('svg')
      .attr('width', '100%')
      .attr('height', calculatedHeight)
      .attr('viewBox', `0 0 ${width + margin.left + margin.right} ${calculatedHeight}`)
      .style('cursor', 'grab') as d3.Selection<SVGSVGElement, unknown, null, undefined>

  svgSelection = svgRoot

  // 可缩放/平移的 g 容器
  const zoomGroup = svgRoot.append('g')
      .attr('class', 'zoom-group')

  // 内容 g（带 margin）
  const svg = zoomGroup.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`)

  // 设置 D3 zoom
  zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.7, 3])
      .on('zoom', (event) => {
        zoomGroup.attr('transform', event.transform)
        currentZoomScale.value = Math.round(event.transform.k * 100)
      })

  svgRoot.call(zoomBehavior)
  // 禁用双击缩放
  svgRoot.on('dblclick.zoom', null)

  // 构建节点索引映射
  const nodeMap = new Map(data.nodes.map((n, i) => [n.id, i]))

  // 过滤有效链接
  const validLinks = data.links.filter(l =>
      nodeMap.has(l.source) && nodeMap.has(l.target) && l.source !== l.target
  )

  if (validLinks.length === 0) return

  // 创建 Sankey 布局
  const sankeyGenerator = sankey<SNode, SLink>()
      .nodeId((d: any) => d.id)
      .nodeWidth(20)
      .nodePadding(14)
      .extent([[0, 0], [width, height]])
      .nodeSort(null)

  const sankeyData = sankeyGenerator({
    nodes: data.nodes.map(n => ({...n})),
    links: validLinks.map(l => ({...l}))
  })

  // 提示工具浮窗
  // 挂在 svgContainer 上，不受 zoom 影响
  const tooltip = d3.select(svgContainer.value)
      .append('div')
      .attr('class', 'sankey-tooltip sankey-tooltip px-5 py-2')
      .style('position', 'absolute')
      .style('visibility', 'hidden')
      .style('background', 'hsl(from #000 h s l /.8)')
      .style('backdrop-filter', 'blur(30px)')
      .style('color', '#d3d3d3')
      .style('border-radius', '6px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('z-index', '10')

  const style = document.createElement('style');
  style.textContent = `
        .sankey-tooltip::before {
          content: "";
          position: absolute;
          top: 0;
          bottom: 0;
          left: 0;
          right: 0;
          border: 0.75px solid rgba(255, 255, 255, 0.8);
          transition-duration: 0.25s;
          transition-property: opacity;
          transition-timing-function: ease;
          mix-blend-mode: overlay;
          opacity: 1;
          pointer-events: none;
          border-radius: 6px;
          box-sizing: border-box;
        }
      `;
  document.head.appendChild(style);

  // 绘制链接
  svg.append('g')
      .selectAll('.sankey-link')
      .data(sankeyData.links)
      .join('path')
      .attr('class', 'sankey-link')
      .attr('d', sankeyLinkHorizontal())
      .attr('stroke', (d: any) => d.color || '#555')
      .attr('stroke-width', (d: any) => Math.max(1, d.width || 1))
      .attr('fill', 'none')
      .attr('opacity', 0.35)
      .on('mouseover', function (event: any, d: any) {
        d3.select(this).attr('opacity', 0.7)
        tooltip
            .style('visibility', 'visible')
            .html(`${getDisplayName(d.name)}: ${d.text || d.value}`)
      })
      .on('mousemove', function (event: any) {
        const [x, y] = d3.pointer(event, svgContainer.value)
        tooltip
            .style('left', `${x + 15}px`)
            .style('top', `${y - 10}px`)
      })
      .on('mouseout', function () {
        d3.select(this).attr('opacity', 0.35)
        tooltip.style('visibility', 'hidden')
      })

  // 绘制节点
  svg.append('g')
      .selectAll('.sankey-node')
      .data(sankeyData.nodes)
      .join('rect')
      .attr('class', 'sankey-node')
      .attr('x', (d: any) => d.x0)
      .attr('y', (d: any) => d.y0)
      .attr('width', (d: any) => d.x1 - d.x0)
      .attr('height', (d: any) => Math.max(1, d.y1 - d.y0))
      .attr('fill', (d: any) => d.color || '#888')
      .attr('rx', 3)
      .attr('opacity', 0.9)
      .on('mouseover', function (event: any, d: any) {
        d3.select(this).attr('opacity', 1)
        tooltip
            .style('visibility', 'visible')
            .html(`<b>${getDisplayName(d.name)}</b><br/>${d.text}`)
      })
      .on('mousemove', function (event: any) {
        const [x, y] = d3.pointer(event, svgContainer.value)
        tooltip
            .style('left', `${x + 15}px`)
            .style('top', `${y - 10}px`)
      })
      .on('mouseout', function () {
        d3.select(this).attr('opacity', 0.9)
        tooltip.style('visibility', 'hidden')
      })

  // 节点图标
  svg.append('g')
      .selectAll('.sankey-icon')
      .data(sankeyData.nodes)
      .join('image')
      .attr('class', 'sankey-icon')
      .attr('href', (d: any) => {
        let category = 'materials'
        if (Ships[d.name]) category = 'ships'
        else if (Items[d.name]) category = 'items'
        return currentImageService.url({id: d.name, category})
      })
      .attr('x', (d: any) => d.x1 + 6)
      .attr('y', (d: any) => ((d.y0 + d.y1) / 2) - 8)
      .attr('width', 16)
      .attr('height', 16)
      .on('mouseover', function (event: any, d: any) {
        let icon = '';
        let category = 'materials'
        if (Ships[d.name]) category = 'ships'
        else if (Items[d.name]) category = 'items'
        icon = currentImageService.url({id: d.name, category})

        d3.select(this).attr('opacity', 1)
        tooltip
            .style('visibility', 'visible')
            .html(`<img src="${icon}" width="100" height="100" /><p class="text-center">${getDisplayName(d.name)}</p>`)
      })
      .on('mousemove', function (event: any) {
        const [x, y] = d3.pointer(event, svgContainer.value)
        tooltip
            .style('left', `${x + 15}px`)
            .style('top', `${y - 10}px`)
      })
      .on('mouseout', function () {
        tooltip.style('visibility', 'hidden')
      })

  // 节点标签
  if (store.displaySettings.sankey.showName || store.displaySettings.sankey.showQuantity) {
    svg.append('g')
        .selectAll('.sankey-label')
        .data(sankeyData.nodes)
        .join('text')
        .attr('class', 'sankey-label')
        .attr('x', (d: any) => d.x1 + 6 + 16 + 4)
        .attr('y', (d: any) => (d.y0 + d.y1) / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'start')
        .attr('fill', '#ddd')
        .attr('font-size', '11px')
        .text((d: any) => {
          const parts: string[] = []
          if (store.displaySettings.sankey.showName) parts.push(getDisplayName(d.name))
          if (store.displaySettings.sankey.showQuantity) parts.push(d.text)
          return parts.join(' ')
        })
  }
};

/**
 * 缩放控制按钮
 */
const zoomIn = () => {
  if (zoomBehavior && svgSelection) {
    svgSelection.transition().duration(300).call(zoomBehavior.scaleBy, 1.3)
  }
};

/**
 * 缩小视图
 */
const zoomOut = () => {
  if (zoomBehavior && svgSelection) {
    svgSelection.transition().duration(300).call(zoomBehavior.scaleBy, 0.7)
  }
};

/**
 * 重置视图缩放
 */
const zoomReset = () => {
  if (zoomBehavior && svgSelection) {
    svgSelection.transition().duration(300).call(zoomBehavior.transform, d3.zoomIdentity)
  }
};

/**
 * 监听数据变化重绘
 */
watch(
    () => [store.sankeyData, store.displaySettings.sankey, store.useColorPanel, locale.value],
    () => {
      nextTick(drawSankey)
    },
    {deep: true}
)

/**
 * 容器宽度监听：挂载时启动 ResizeObserver 并首次绘制桑基图
 */
onMounted(() => {
  if (svgContainer.value) {
    resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const newWidth = entry.contentRect.width
        if (Math.abs(newWidth - containerWidth.value) > 5) {
          containerWidth.value = newWidth
          nextTick(drawSankey)
        }
      }
    })
    resizeObserver.observe(svgContainer.value)
  }
  nextTick(drawSankey)
})

/**
 * 卸载时断开 ResizeObserver
 */
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
})
</script>

<template>
  <AffixBoxHasTitleView>
    <div class="result-sankey-view">
      <v-row no-gutters align="center">
        <v-col cols="auto">
          <v-icon icon="mdi-chart-sankey" color="green" class="mb-2"/>
        </v-col>
        <v-col>
          <v-divider :thickness="4" class="mt-n1"></v-divider>
        </v-col>
        <v-col cols="auto">
          <v-btn variant="text" icon="mdi-filter" @click="filterDialogOpen = true"/>
          <StandardDialog
              v-model="filterDialogOpen"
              :title="t('calculator.results.displaySettings')"
              icon="mdi-filter"
              max-width="560">
                <v-select
                    v-model="store.useColorPanel"
                    item-value="item"
                    :items="store.color">
                  <template v-slot:item="{ props, item }">
                    <v-list-item v-bind="props" width="600">
                      <template v-slot:title>
                        <div class="color-strip my-2">
                          <div
                              v-for="(c, cIndex) in ((item as any).raw ?? item).value"
                              :key="cIndex"
                              class="color-dot"
                              :style="{ backgroundColor: c }"
                              :title="c">
                          </div>
                        </div>
                      </template>
                    </v-list-item>
                  </template>

                  <template v-slot:chip="{ item }">
                    <div class="d-flex align-center">
                      <span class="mr-2">
                        {{ t(`calculator.sankey.${((item as any).raw ?? item).name}`) }}
                      </span>
                      <div class="color-strip">
                        <div
                            v-for="(c, cIndex) in ((item as any).raw ?? item).value.slice(0, 5)"
                            :key="cIndex"
                            class="color-dot small"
                            :style="{ backgroundColor: c }"
                            :title="c">
                        </div>
                        <v-chip v-if="((item as any).raw ?? item).value.length > 5">+{{ ((item as any).raw ?? item).value.length - 5 }}</v-chip>
                      </div>
                    </div>
                  </template>

                  <template v-slot:no-data>
                    <EmptyView/>
                  </template>
                </v-select>

                <v-checkbox
                    v-model="store.displaySettings.sankey.showName"
                    :label="t('calculator.sankey.showName')"
                    density="compact"
                    hide-spin-buttons
                    hide-details
                />
                <v-checkbox
                    v-model="store.displaySettings.sankey.showQuantity"
                    :label="t('calculator.sankey.showQuantity')"
                    density="compact"
                    hide-details
                />
            <template #actions>
              <v-spacer/>
              <v-btn variant="tonal" @click="filterDialogOpen = false">{{ t('common.close') }}</v-btn>
            </template>
          </StandardDialog>
        </v-col>
      </v-row>

      <!-- 容器 -->
      <div class="sankey-container" v-if="store.sankeyData.nodes.length > 0">
        <div ref="svgContainer" class="sankey-svg-wrapper"/>

        <!-- 缩放控制 -->
        <v-divider></v-divider>
        <v-row density="compact" class="controls py-2" no-gutters>
          <v-spacer></v-spacer>

          <v-col cols="auto">
            <v-btn-group border density="compact" variant="tonal" class="btn-group-flavor">
              <v-btn icon="mdi-plus" size="small" class="px-5" @click="zoomIn"/>
              <v-divider vertical></v-divider>
              <v-btn size="small" @click="zoomReset" :title="'(' + currentZoomScale + '%)'">
                <span class="text-caption">{{ currentZoomScale }}%</span>
              </v-btn>
              <v-divider vertical></v-divider>
              <v-btn icon="mdi-minus" size="small" class="px-5" @click="zoomOut"/>
            </v-btn-group>
          </v-col>
        </v-row>
      </div>

      <!-- 空状态 -->
      <v-card border v-else class="d-flex align-center justify-center py-10 opacity-40 h-screen">
        <div class="text-center">
          <v-icon icon="mdi-chart-sankey" size="160" class="mb-3"/>
          <p class="text-body-1">{{ t('calculator.ui.emptySankey') }}</p>
        </div>
      </v-card>
    </div>

    <template v-slot:title>
      {{ t('calculator.results.sankeyView') }}
    </template>
  </AffixBoxHasTitleView>
</template>

<style scoped lang="less">
.result-sankey-view {
  .sankey-container {
    position: relative;
  }

  .sankey-svg-wrapper {
    position: relative;
    width: 100%;

    :deep(svg) {
      display: block;

      &:active {
        cursor: grabbing;
      }
    }
  }

  .controls {
    width: 100%;
  }

  .btn-group-flavor {
    backdrop-filter: blur(30px);
    background: hsl(from #000 h s l /.7);
  }
}

.color-strip {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  flex-wrap: wrap;
}

.color-dot {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  cursor: pointer;
  transition: transform 0.2s;
}

.color-dot:hover {
  transform: scale(1.1);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.color-dot.small {
  width: 18px;
  height: 18px;
  border-radius: 3px;
}

.color-more {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.6);
  margin-left: 4px;
}
</style>
