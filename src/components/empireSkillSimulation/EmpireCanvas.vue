<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue';
import * as d3 from 'd3';
import {useI18n} from 'vue-i18n';
import {useAssetsStore} from '~/stores/assetsStore';
import {useCDNAssetsServiceStore} from '~/stores/cdnAssetsStore';
import StylizedLineBackground from '@/components/StylizedLineBackground.vue';
import type {HierarchyNodeData} from '@/assets/types/Codex';
import type {NodeGridSnapResult} from '@/assets/types/CanvasGrid';
import {useNodeGrid} from '@/assets/sripts/use_node_grid';

const props = withDefaults(defineProps<{
  skills: Record<string, any>;
  selectedKey?: string | null;
  skillPointsInput: Record<string, number>;
  scaleExtent: [number, number];
  isDebug?: boolean;
  getIsSkillPointPossible?: (key: string) => boolean;
}>(), {
  selectedKey: null,
  isDebug: false,
});

const emit = defineEmits<{
  (e: 'select-node', key: string | null): void;
  (e: 'update:transform', transform: { k: number; x: number; y: number }): void;
  (e: 'update:node-position', payload: { key: string; x: number; y: number }): void;
  (e: 'debug-notice', payload: { type: 'warning'; message: string }): void;
}>();

const {t, te, locale} = useI18n();
const {currentService: currentImageService} = useCDNAssetsServiceStore();
const {serializationMap} = useAssetsStore();
const nodeGrid = useNodeGrid();

// @ts-ignore
const factionImages = import.meta.glob('@glow-prow-assets/factions/*.webp', {eager: true});
const factionLocalMap = serializationMap(factionImages);

const canvasContainerRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

const svgTransform = ref({k: 1, x: 0, y: 0});
// 首次拿到画布尺寸后才会初始化视野
let hasInitializedView = false;
// 节点半径，同时用于命中检测与连线箭头留白
const nodeRadius = 24;
const hoveredNode = ref<d3.HierarchyNode<HierarchyNodeData> | null>(null);
const isDraggingNode = ref(false);
let draggedNode: d3.HierarchyPointNode<HierarchyNodeData> | null = null;
// 拖拽中命中的对齐参考线，松手即清空
let draggedGuides: NodeGridSnapResult | null = null;
let mouseDownPos = {x: 0, y: 0};
let hasMovedSignificantly = false;

let root: d3.HierarchyNode<HierarchyNodeData> | null = null;
let zoom: d3.ZoomBehavior<HTMLCanvasElement, unknown> | null = null;
let extraLinksData: { source: string; target: string }[] = [];
let categoryGroupsData: [string, d3.HierarchyPointNode<HierarchyNodeData>[]][] = [];
let nodesById = new Map<string, d3.HierarchyPointNode<HierarchyNodeData>>();

// 阵营图标缓存
const factionImageCache = new Map<string, HTMLImageElement>();
const factionConvertDictionary: Record<string, string> = {
  "theHelmEmpire": "theHelm",
  "rogues": "pirates"
};

function getFactionImage(factionType: string): HTMLImageElement | null {
  if (!factionType || factionType === 'root') return null;
  const key = factionConvertDictionary[factionType] || factionType;
  if (factionImageCache.has(key)) {
    const img = factionImageCache.get(key)!;
    return img.complete && img.naturalWidth !== 0 ? img : null;
  }
  const raw = factionLocalMap[key];
  const localSrc = (typeof raw === 'object' && raw?.default) ? raw.default : (typeof raw === 'string' ? raw : '');
  const url = localSrc || currentImageService.url({
    'glow-prow': {
      id: key,
      category: 'factions'
    }
  }, 'glow-prow');
  if (!url) return null;

  const img = new Image();
  img.onload = () => requestRender();
  img.src = url;
  factionImageCache.set(key, img);
  return img.complete && img.naturalWidth !== 0 ? img : null;
}

// 各阵营节点内部的竖向渐变，未登记的阵营走中性暗色
const factionGradientStops: Record<string, [string, string, string]> = {
  theHelm: ['#0c1824', '#16283a', '#1f3a52'],
  theHelmEmpire: ['#0c1824', '#16283a', '#1f3a52'],
  compagnieRoyale: ['#121026', '#1f1c44', '#2c2a5f'],
  clanOfFara: ['#0b1e14', '#143024', '#1d4432'],
  seaPeople: ['#082021', '#0f3436', '#164a4c'],
  dominionOfRempah: ['#230d18', '#3a1626', '#522036'],
  dutchMerchantCompany: ['#241809', '#3a2911', '#523b17'],
  confederationOfUngwana: ['#1e1a08', '#322b0e', '#463e15'],
};

// 阵营渐变缓存，避免每帧重建
const factionGradientCache = new Map<string, CanvasGradient>();

/**
 * 取阵营对应的节点内部渐变
 *
 * @param ctx 画布上下文
 * @param factionType 阵营 key
 */
function getFactionGradient(ctx: CanvasRenderingContext2D, factionType: string): CanvasGradient {
  const cacheKey = factionType || 'default';
  const cached = factionGradientCache.get(cacheKey);
  if (cached) return cached;

  const stops = factionGradientStops[cacheKey] || ['#141821', '#1f2531', '#2a3342'];
  const grad = ctx.createLinearGradient(0, -nodeRadius, 0, nodeRadius);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.56, stops[1]);
  grad.addColorStop(1, stops[2]);
  factionGradientCache.set(cacheKey, grad);
  return grad;
}

// 中心枢纽节点半径，比普通节点略大以突出汇聚点
const rootNodeRadius = 32;

/**
 * 绘制中心枢纽节点
 *
 * @param ctx 画布上下文
 */
function drawRootNode(ctx: CanvasRenderingContext2D) {
  ctx.save();

  // 仅保留外圈描边，中间保持透明
  ctx.beginPath();
  ctx.arc(0, 0, rootNodeRadius, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(255, 208, 92, 0.55)';
  ctx.shadowBlur = 14;
  ctx.stroke();

  ctx.restore();
}

/**
 * 把日期值格式化成数据文件使用的 YYYY-MM-DD
 *
 * @param value 日期对象或日期字符串
 */
function formatDate(value: any): string {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  return '';
}

let animFrameId: number | null = null;

function requestRender() {
  if (animFrameId) return;
  animFrameId = requestAnimationFrame(() => {
    animFrameId = null;
    renderCanvas();
  });
}

function screenToWorld(clientX: number, clientY: number) {
  const canvas = canvasRef.value;
  if (!canvas) return {wx: 0, wy: 0};
  const rect = canvas.getBoundingClientRect();
  const screenX = clientX - rect.left;
  const screenY = clientY - rect.top;
  const k = svgTransform.value.k || 1;
  const wx = (screenX - svgTransform.value.x) / k;
  const wy = (screenY - svgTransform.value.y) / k;
  return {wx, wy};
}

function findNodeAtWorld(wx: number, wy: number): d3.HierarchyPointNode<HierarchyNodeData> | null {
  if (!root) return null;
  const descendants = root.descendants().filter(d => d.id !== 'root') as d3.HierarchyPointNode<HierarchyNodeData>[];
  for (let i = descendants.length - 1; i >= 0; i--) {
    const n = descendants[i];
    const dist = Math.hypot(wx - n.y, wy - n.x);
    if (dist <= nodeRadius + 4) {
      return n;
    }
  }
  return null;
}

function onMouseDown(event: MouseEvent) {
  mouseDownPos = {x: event.clientX, y: event.clientY};
  hasMovedSignificantly = false;

  const {wx, wy} = screenToWorld(event.clientX, event.clientY);
  const hit = findNodeAtWorld(wx, wy);

  if (props.isDebug && hit && event.button === 0) {
    isDraggingNode.value = true;
    draggedNode = hit;
  }
}

function onMouseMove(event: MouseEvent) {
  if (Math.hypot(event.clientX - mouseDownPos.x, event.clientY - mouseDownPos.y) > 4) {
    hasMovedSignificantly = true;
  }

  const {wx, wy} = screenToWorld(event.clientX, event.clientY);

  if (isDraggingNode.value && draggedNode) {
    // 帝国技能树的节点用 y 表示横向、x 表示纵向，传入对齐坐标时需要换位
    const snapTargets = ((root?.descendants() || []) as d3.HierarchyPointNode<HierarchyNodeData>[])
        .filter(node => node !== draggedNode && node.id !== 'root')
        .map(node => ({x: node.y, y: node.x}));
    const snapped = nodeGrid.resolveSnap({x: wx, y: wy}, snapTargets, svgTransform.value.k || 1);
    draggedNode.y = snapped.x;
    draggedNode.x = snapped.y;
    draggedGuides = snapped;
    emit('update:node-position', {key: draggedNode.id, x: snapped.x, y: snapped.y});
    requestRender();
    return;
  }

  const hit = findNodeAtWorld(wx, wy);
  if (hit !== hoveredNode.value) {
    hoveredNode.value = hit;
    if (canvasRef.value) {
      canvasRef.value.style.cursor = hit ? 'pointer' : 'default';
    }
    requestRender();
  }
}

function onMouseUp() {
  if (isDraggingNode.value) {
    isDraggingNode.value = false;
    draggedNode = null;
    draggedGuides = null;
    requestRender();
  }
}

function onClick(event: MouseEvent) {
  if (hasMovedSignificantly) return;

  const {wx, wy} = screenToWorld(event.clientX, event.clientY);
  const hit = findNodeAtWorld(wx, wy);

  if (hit) {
    const {key} = hit.data.data;
    emit('select-node', key || null);
    locateNode(hit);
  } else {
    emit('select-node', null);
  }
  requestRender();
}

// 右键菜单状态，仅调试模式使用
const contextMenu = ref<{ sx: number; sy: number; node: d3.HierarchyPointNode<HierarchyNodeData> | null } | null>(null);

// 菜单定位，避免超出视口
const menuStyle = computed(() => {
  const m = contextMenu.value;
  if (!m) return {};
  const menuW = 240;
  const menuH = 140;
  const left = Math.max(8, Math.min(m.sx, window.innerWidth - menuW - 8));
  const top = Math.max(8, Math.min(m.sy, window.innerHeight - menuH - 8));
  return {left: `${left}px`, top: `${top}px`};
});

// 当前选中的另一个节点能否作为右键节点的前置
const menuParentKey = computed<string | null>(() => {
  const m = contextMenu.value;
  const selected = props.selectedKey;
  if (!m?.node || !selected || selected === m.node.id) return null;
  return props.skills[selected] ? selected : null;
});

// 前置关系是否已存在
const menuParentLinked = computed<boolean>(() => {
  const m = contextMenu.value;
  const parentKey = menuParentKey.value;
  if (!m?.node || !parentKey) return false;
  return (props.skills[m.node.id]?.requisite || []).includes(parentKey);
});

// 「设为前置 / 取消连线」菜单项文案
const menuParentLabel = computed(() => {
  const parentKey = menuParentKey.value;
  if (!parentKey) return '';
  const name = t(`snb.empireSkills.${props.skills[parentKey]?.id || parentKey}.name`);
  return menuParentLinked.value
      ? t('empireSkillSimulation.removeParentLink', {name})
      : t('empireSkillSimulation.setAsParent', {name});
});

/**
 * 打开节点右键菜单
 */
function onContextMenu(event: MouseEvent) {
  if (!props.isDebug) return;
  event.preventDefault();

  const {wx, wy} = screenToWorld(event.clientX, event.clientY);
  const hit = findNodeAtWorld(wx, wy);
  // 右键不改变当前选中节点，保留「先选中 A，再右键 B」的连线入口
  contextMenu.value = {sx: event.clientX, sy: event.clientY, node: hit};
}

/**
 * 关闭节点右键菜单
 */
function closeContextMenu() {
  contextMenu.value = null;
}

/**
 * 仅响应左键点击外部关闭，避免呼出菜单的右键手势立刻把菜单关掉
 *
 * @param event 鼠标事件
 */
function onDocumentClickForMenu(event: MouseEvent) {
  if (event.button === 0) closeContextMenu();
}

/**
 * Esc 关闭右键菜单
 *
 * @param event 键盘事件
 */
function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeContextMenu();
}

/**
 * 选中右键节点并打开调试面板
 */
function onMenuEditNode() {
  const m = contextMenu.value;
  if (m?.node) emit('select-node', m.node.data.data.key || m.node.id);
  closeContextMenu();
}

/**
 * 判断某个节点是否直接或间接依赖目标节点，用来阻止循环前置
 *
 * @param key 待检查的节点 key
 * @param targetKey 目标节点 key
 * @param visited 已访问节点，避免坏数据造成死循环
 */
function isRequisiteDependent(key: string, targetKey: string, visited = new Set<string>()): boolean {
  if (key === targetKey) return true;
  if (visited.has(key)) return false;
  visited.add(key);
  const requisite: string[] = props.skills[key]?.requisite || [];
  return requisite.some(reqKey => isRequisiteDependent(reqKey, targetKey, visited));
}

/**
 * 切换「当前选中节点」作为右键节点前置的关系，从而调整连线方向
 */
function onMenuToggleRequisite() {
  const m = contextMenu.value;
  const parentKey = menuParentKey.value;
  if (!m?.node || !parentKey) return;
  const skill = props.skills[m.node.id];
  if (!skill) return;

  const requisite: string[] = Array.isArray(skill.requisite) ? [...skill.requisite] : [];
  const index = requisite.indexOf(parentKey);
  if (index >= 0) {
    requisite.splice(index, 1);
  } else {
    if (isRequisiteDependent(parentKey, m.node.id)) {
      const name = t(`snb.empireSkills.${props.skills[parentKey]?.id || parentKey}.name`);
      emit('debug-notice', {type: 'warning', message: t('empireSkillSimulation.requisiteCycle', {name})});
      closeContextMenu();
      return;
    }
    requisite.push(parentKey);
  }
  skill.requisite = requisite;
  closeContextMenu();
  drawTree();
}

watch(contextMenu, (val) => {
  if (val) {
    document.addEventListener('click', onDocumentClickForMenu);
    document.addEventListener('keydown', onDocumentKeydown);
  } else {
    document.removeEventListener('click', onDocumentClickForMenu);
    document.removeEventListener('keydown', onDocumentKeydown);
  }
});

// 画布平移/缩放时关闭菜单
watch(svgTransform, () => {
  if (contextMenu.value) closeContextMenu();
});

function renderCanvas() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const width = canvas.width / dpr;
  const height = canvas.height / dpr;
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(dpr, dpr);

  const tForm = svgTransform.value;
  ctx.translate(tForm.x, tForm.y);
  ctx.scale(tForm.k, tForm.k);

  // 调试编辑模式铺一层网格，拖拽节点时按网格与其它节点对齐
  if (props.isDebug) {
    nodeGrid.drawGrid(ctx, {width, height, scale: tForm.k, offsetX: tForm.x, offsetY: tForm.y});
  }

  if (!root) {
    ctx.restore();
    return;
  }

  // 绘制背景分类大标题水印
  ctx.save();
  ctx.font = 'bold 96px sans-serif';
  ctx.fillStyle = 'rgba(171, 178, 191, 0.12)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (const [factionKey, nodes] of categoryGroupsData) {
    if (factionKey === 'root' || nodes.length === 0) continue;
    let minX = Infinity;
    let minY = Infinity;
    for (const n of nodes) {
      if (n.y < minX) minX = n.y;
      if (n.x < minY) minY = n.x;
    }
    const factionTitle = te(`codex.types.${factionKey}`) ? t(`codex.types.${factionKey}`) : factionKey;
    ctx.fillText(factionTitle, minX - 40, minY + 30);
  }
  ctx.restore();

  // 绘制树连线，统一走直线且不描箭头
  const links = root.links();

  for (const l of links) {
    const s = l.source as d3.HierarchyPointNode<HierarchyNodeData>;
    const tNode = l.target as d3.HierarchyPointNode<HierarchyNodeData>;

    const isCompleted = (props.skillPointsInput[s.id] || 0) > 0;

    ctx.save();
    ctx.beginPath();
    if (s.id === 'root') {
      // 连到 root 的线停在圆环边缘，不穿入透明中心
      const dx = tNode.y - s.y;
      const dy = tNode.x - s.x;
      const len = Math.hypot(dx, dy) || 1;
      ctx.moveTo(s.y + (dx / len) * rootNodeRadius, s.x + (dy / len) * rootNodeRadius);
    } else {
      ctx.moveTo(s.y, s.x);
    }
    ctx.lineTo(tNode.y, tNode.x);
    ctx.strokeStyle = isCompleted ? '#d9ae57' : '#565b60';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 绘制额外连线 (extraLinks)
  for (const el of extraLinksData) {
    const s = nodesById.get(el.source);
    const tNode = nodesById.get(el.target);
    if (!s || !tNode) continue;

    const isCompleted = (props.skillPointsInput[s.id] || 0) > 0;

    ctx.save();
    ctx.beginPath();
    if (s.id === 'root') {
      const dx = tNode.y - s.y;
      const dy = tNode.x - s.x;
      const len = Math.hypot(dx, dy) || 1;
      ctx.moveTo(s.y + (dx / len) * rootNodeRadius, s.x + (dy / len) * rootNodeRadius);
    } else {
      ctx.moveTo(s.y, s.x);
    }
    ctx.lineTo(tNode.y, tNode.x);
    ctx.strokeStyle = isCompleted ? '#d9ae57' : '#565b60';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 绘制中心枢纽节点，所有分支连线汇聚于此
  drawRootNode(ctx);

  // 绘制技能节点
  const descendants = root.descendants().filter(d => d.id !== 'root') as d3.HierarchyPointNode<HierarchyNodeData>[];

  for (const d of descendants) {
    const skillKey = d.data.data.key;
    const currentPoints = props.skillPointsInput[d.id] || 0;
    const maxStage = d.data.data.stage || 1;
    const isActive = currentPoints > 0;
    const isAvailable = props.getIsSkillPointPossible?.(skillKey) ?? false;
    const isHighlighted = props.selectedKey === skillKey;
    const isHovered = hoveredNode.value?.id === d.id;
    // 只有可选与已激活的节点在悬停时高亮，避免锁定节点看起来可用
    const isHoverActive = isHovered && (isActive || isAvailable);

    ctx.save();
    ctx.translate(d.y, d.x);

    ctx.beginPath();
    ctx.arc(0, 0, nodeRadius, 0, Math.PI * 2);
    ctx.fillStyle = getFactionGradient(ctx, d.data.data.type);
    ctx.fill();

    if (isActive) {
      ctx.strokeStyle = isHighlighted ? '#ffe57f' : '#ffd700';
      ctx.lineWidth = isHighlighted ? 3.2 : 2.6;
      ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
      ctx.shadowBlur = isHighlighted ? 14 : 9;
    } else if (isAvailable) {
      ctx.strokeStyle = isHighlighted ? '#ffffff' : (isHoverActive ? '#fff275' : '#ffffff');
      ctx.lineWidth = isHighlighted ? 2.6 : (isHoverActive ? 2.8 : 1.8);
      ctx.shadowColor = isHighlighted ? 'rgba(255, 255, 255, 0.6)' : (isHoverActive ? '#ffd700' : 'transparent');
      ctx.shadowBlur = isHighlighted ? 8 : (isHoverActive ? 10 : 0);
    } else {
      ctx.strokeStyle = isHighlighted ? '#888888' : '#555555';
      ctx.lineWidth = isHighlighted ? 1.8 : 1.2;
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }
    ctx.stroke();

    // 选中外层细焦点环，和激活状态的金边区分开
    if (isHighlighted) {
      ctx.beginPath();
      ctx.arc(0, 0, nodeRadius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = isActive ? 'rgba(255, 215, 0, 0.65)' : (isAvailable ? 'rgba(255, 255, 255, 0.65)' : 'rgba(180, 180, 180, 0.5)');
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // 阵营徽记裁进圆形，铺满节点内部
    const innerR = nodeRadius - 4;
    const fImg = getFactionImage(d.data.data.type);
    if (fImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(fImg, -innerR, -innerR, innerR * 2, innerR * 2);
      ctx.restore();
    }

    // 节点文字说明
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const skillTitle = t(`snb.empireSkills.${d.data.data.id}.name`);
    const progressText = `(${currentPoints}/${maxStage})`;
    const labelY = nodeRadius + 10;

    if (isActive) {
      ctx.fillStyle = isHighlighted ? '#ffe57f' : '#ffd700';
    } else if (isAvailable) {
      ctx.fillStyle = isHighlighted ? '#ffffff' : (isHoverActive ? '#fff275' : '#ffecb3');
    } else {
      ctx.fillStyle = isHighlighted ? '#cccccc' : '#abb2bf';
    }

    // 深色描边保证文字压在网格与连线上依然清晰
    ctx.strokeStyle = 'rgba(15, 15, 15, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(skillTitle, 0, labelY);
    ctx.fillText(skillTitle, 0, labelY);

    // 进度单独换行显示在技能名下方
    ctx.strokeText(progressText, 0, labelY + 14);
    ctx.fillText(progressText, 0, labelY + 14);
    ctx.restore();
  }

  // 对齐参考线画在节点之上，松手后自然消失
  if (props.isDebug && draggedGuides) {
    nodeGrid.drawGuides(ctx, {width, height, scale: tForm.k, offsetX: tForm.x, offsetY: tForm.y}, draggedGuides);
  }

  ctx.restore();
}

function locateNode(node: d3.HierarchyNode<HierarchyNodeData>) {
  if (!canvasRef.value || node.x === undefined || node.y === undefined) return;

  const containerRect = canvasRef.value.getBoundingClientRect();
  const svgWidth = containerRect.width;
  const svgHeight = containerRect.height;
  const targetScale = 1.8;

  const newX = -node.y * targetScale + svgWidth / 2;
  const newY = -node.x * targetScale + svgHeight / 2;

  if (zoom && canvasRef.value) {
    d3.select(canvasRef.value)
        .transition()
        .duration(450)
        .call(zoom.transform as any, d3.zoomIdentity.translate(newX, newY).scale(targetScale));
  }
}

function locateNodeByKey(key: string) {
  if (!root || !key || key === 'root') return;
  const node = root.descendants().find(d => d.id === key);
  if (node) {
    locateNode(node);
  }
}

function setSvgScale(scale: number) {
  if (!canvasRef.value || !zoom) return;
  const targetScale = Math.max(props.scaleExtent[0], Math.min(props.scaleExtent[1], scale));
  d3.select(canvasRef.value)
      .transition()
      .duration(450)
      .call(zoom.scaleTo as any, targetScale);
}

function zoomStep(delta: number) {
  if (!canvasRef.value || !zoom) return;
  d3.select(canvasRef.value)
      .transition()
      .duration(300)
      .call(zoom.scaleBy as any, delta > 0 ? 1.25 : 0.8);
}

function resizeCanvas() {
  const container = canvasContainerRef.value;
  const canvas = canvasRef.value;
  if (!container || !canvas) return;

  const rect = container.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;

  requestRender();
}

function drawTree() {
  if (!canvasRef.value || !props.skills) return;

  const containerRect = canvasRef.value.getBoundingClientRect();
  const dynamicWidth = containerRect.width || 800;
  const dynamicHeight = containerRect.height || 600;

  const flatData: HierarchyNodeData[] = [];
  const extraLinks: { source: string; target: string }[] = [];
  const validSkillKeys = new Set(Object.keys(props.skills));
  const categoryMap = new Map();

  flatData.push({id: 'root', parentId: null, data: {id: 'root', requisite: [], type: 'root', key: 'root'}});

  for (const [key, skill] of Object.entries(props.skills)) {
    if (key === 'root') continue;

    let primaryParent: string | null = null;
    if (skill.requisite && skill.requisite.length > 0) {
      for (const reqKey of skill.requisite) {
        if (validSkillKeys.has(reqKey)) {
          if (!primaryParent) {
            primaryParent = reqKey;
          } else {
            extraLinks.push({source: reqKey, target: key});
          }
        }
      }
    }

    flatData.push({
      id: key,
      skillPointValue: 0,
      parentId: primaryParent || 'root',
      data: {...skill, key: key}
    });

    if (skill.type) {
      if (!categoryMap.has(skill.type)) {
        categoryMap.set(skill.type, []);
      }
      categoryMap.get(skill.type).push(key);
    }
  }

  root = d3.stratify<HierarchyNodeData>()
      .id(d => d.id)
      .parentId(d => d.parentId)(flatData);

  const treeLayout = d3.tree<HierarchyNodeData>()
      .size([dynamicHeight, dynamicWidth])
      .nodeSize([90, 180]);

  treeLayout(root);

  // 数据里已存坐标的节点以记录值为准，方便调完位置覆盖回数据
  for (const node of root.descendants() as d3.HierarchyPointNode<HierarchyNodeData>[]) {
    const raw = node.data.data;
    if (node.id === 'root' || typeof raw?.x !== 'number' || typeof raw?.y !== 'number') continue;
    node.y = raw.x;
    node.x = raw.y;
  }

  // 根节点固定在原点，作为各条分支的汇聚中心
  const rootPoint = root as d3.HierarchyPointNode<HierarchyNodeData>;
  rootPoint.x = 0;
  rootPoint.y = 0;

  extraLinksData = extraLinks;
  nodesById = new Map((root.descendants() as d3.HierarchyPointNode<HierarchyNodeData>[]).map(d => [d.id, d]));
  categoryGroupsData = d3.groups(
      root.descendants().filter(d => d.data.data.type) as d3.HierarchyPointNode<HierarchyNodeData>[],
      d => d.data.data.type
  );

  // 首次拿到画布尺寸后，按整棵树的范围把视野缩放到能完整看到
  const canvas = canvasRef.value;
  if (!hasInitializedView && canvas) {
    const dpr = window.devicePixelRatio || 1;
    const viewW = canvas.width / dpr;
    const viewH = canvas.height / dpr;
    const points = root.descendants() as d3.HierarchyPointNode<HierarchyNodeData>[];
    if (viewW > 0 && viewH > 0 && points.length) {
      hasInitializedView = true;
      const minX = Math.min(...points.map(p => p.y));
      const maxX = Math.max(...points.map(p => p.y));
      const minY = Math.min(...points.map(p => p.x));
      const maxY = Math.max(...points.map(p => p.x));
      const pad = 140;
      // 顶部搜索栏与底部工具栏会盖住画布，留出安全边距避免节点被遮住
      const padTop = 130;
      const padBottom = 70;
      const usableH = Math.max(viewH - padTop - padBottom, 200);
      const scale = Math.min(viewW / (maxX - minX + pad * 2), usableH / (maxY - minY + pad * 2));
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;
      svgTransform.value = {
        k: scale,
        x: viewW / 2 - centerX * scale,
        y: padTop + usableH / 2 - centerY * scale
      };
      emit('update:transform', svgTransform.value);
    }
  }

  if (canvas) {
    zoom = d3.zoom<HTMLCanvasElement, unknown>()
        .scaleExtent(props.scaleExtent)
        .filter((event: MouseEvent) => {
          if (isDraggingNode.value) return false;
          return (!event.ctrlKey || event.type === 'wheel') && !event.button;
        })
        .on("zoom", ({transform}) => {
          svgTransform.value = transform;
          emit('update:transform', transform);
          requestRender();
        });

    d3.select(canvas).call(zoom as any);

    // 让 d3 的内部变换与初始化视野保持一致，避免首次缩放时跳回原点
    if (hasInitializedView) {
      const t = svgTransform.value;
      d3.select(canvas).call(zoom.transform as any, d3.zoomIdentity.translate(t.x, t.y).scale(t.k));
    }
  }

  requestRender();
}

function getNodeCoords(key: string) {
  if (!root) return null;
  return root.descendants().find(d => d.id === key) || null;
}

/**
 * 直接改写节点在画布上的坐标
 *
 * @param key 节点 key
 * @param x 水平坐标
 * @param y 垂直坐标
 */
function setNodePosition(key: string, x: number, y: number) {
  if (!root) return;
  const node = root.descendants().find(d => d.id === key) as d3.HierarchyPointNode<HierarchyNodeData> | undefined;
  if (!node) return;
  node.y = x;
  node.x = y;
  emit('update:node-position', {key, x, y});
  requestRender();
}

/**
 * 导出全部节点的原始字段与当前坐标，直接覆盖数据文件里的节点数据即可生效
 */
function exportDebugConfig(): Record<string, any> | null {
  if (!root) return null;
  const exported: Record<string, any> = {};
  for (const d of root.descendants() as d3.HierarchyPointNode<HierarchyNodeData>[]) {
    if (d.id === 'root') continue;
    const raw = d.data.data;
    const entry: Record<string, any> = {
      id: raw.id,
      requisite: [...(raw.requisite || [])],
      faction: raw.faction,
      stage: raw.stage,
      requiredCost: raw.requiredCost,
      dateAdded: formatDate(raw.dateAdded),
      lastUpdated: formatDate(raw.lastUpdated),
      season: raw.bySeason?.id ?? raw.season,
      type: raw.type,
      x: Math.round(d.y),
      y: Math.round(d.x)
    };
    // 空属性对象不写回，保持数据文件干净
    if (raw.attr && Object.keys(raw.attr).length > 0) entry.attr = raw.attr;
    exported[d.id] = entry;
  }
  return exported;
}

function getAllDescendants() {
  if (!root) return [];
  return root.descendants().filter(d => d.id !== 'root');
}

watch(locale, () => {
  drawTree();
});

watch(() => props.skillPointsInput, () => {
  requestRender();
}, {deep: true});

watch(() => props.selectedKey, () => {
  requestRender();
});

watch(() => props.skills, () => {
  drawTree();
}, {deep: true});

onMounted(() => {
  resizeCanvas();
  drawTree();

  window.addEventListener('resize', () => {
    resizeCanvas();
    drawTree();
  });
});

onUnmounted(() => {
  window.removeEventListener('resize', resizeCanvas);
  document.removeEventListener('click', onDocumentClickForMenu);
  document.removeEventListener('keydown', onDocumentKeydown);
  if (animFrameId) cancelAnimationFrame(animFrameId);
});

defineExpose({
  locateNodeByKey,
  setSvgScale,
  zoomStep,
  requestRender,
  drawTree,
  getNodeCoords,
  setNodePosition,
  exportDebugConfig,
  getAllDescendants,
  svgTransform
});
</script>

<template>
  <div class="position-relative h-100 w-100 overflow-hidden" ref="canvasContainerRef">
    <StylizedLineBackground
        class="skill-tree-line-bg"
        :offset-x="svgTransform.x"
        :offset-y="svgTransform.y">
      <canvas
          ref="canvasRef"
          class="skill-tree-canvas"
          @mousedown="onMouseDown"
          @mousemove="onMouseMove"
          @mouseup="onMouseUp"
          @click="onClick"
          @contextmenu="onContextMenu"
      ></canvas>
    </StylizedLineBackground>

    <!-- Debug 右键菜单 S -->
    <Teleport to="body">
      <v-card
          v-if="contextMenu && isDebug"
          class="empireCanvas-contextMenu"
          :style="menuStyle"
          @click.stop
          @contextmenu.prevent.stop="closeContextMenu">
        <v-list density="compact" nav>
          <v-list-item
              v-if="contextMenu.node"
              prepend-icon="mdi-pencil-outline"
              :title="t('empireSkillSimulation.editNode')"
              @click="onMenuEditNode"></v-list-item>
          <v-list-item
              v-if="contextMenu.node && menuParentKey"
              :prepend-icon="menuParentLinked ? 'mdi-link-variant-off' : 'mdi-arrow-up-bold-outline'"
              :title="menuParentLabel"
              @click="onMenuToggleRequisite"></v-list-item>
        </v-list>
      </v-card>
    </Teleport>
    <!-- Debug 右键菜单 E -->
  </div>
</template>

<style scoped lang="less">
.skill-tree-line-bg {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.skill-tree-canvas {
  width: 100%;
  height: 100%;
  display: block;
  user-select: none;
}

.empireCanvas-contextMenu {
  position: fixed;
  z-index: 2000;
  width: 220px;
  border-radius: 8px;
  background-color: rgb(var(--v-theme-surface));
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
  user-select: none;
}
</style>
