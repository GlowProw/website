<script setup lang="ts">
import * as d3 from 'd3';
import {type Mastery, type SeasonMasteryTree, type MasteryEdge, Masterys} from 'glow-prow-data';
import {onMounted, onUnmounted, ref, watch, computed} from 'vue';
import {useI18n} from 'vue-i18n';
import {useRouter} from 'vue-router';

import {useCDNAssetsServiceStore} from '~/stores/cdnAssetsStore';

import {useI18nReadName} from '@/assets/sripts/i18n_read_name';
import {useNodeGrid} from '@/assets/sripts/use_node_grid';
import type {NodeGridSnapResult} from '@/assets/types/CanvasGrid';
import type {DebugContextMenu} from '@/assets/types/Mastery';

const {t} = useI18n();
const router = useRouter();
const cdnStore = useCDNAssetsServiceStore();
const i18nReadName = useI18nReadName();
const nodeGrid = useNodeGrid();

const props = withDefaults(defineProps<{
  nodes?: Record<string, Mastery>;
  edges?: MasteryEdge[];
  selectedNode?: Mastery | null;
  selectedNodeIds?: Set<string>;
  targetKey?: string;
  targetNode?: Mastery | null;
  regularPointsSpent?: number;
  scaleExtent?: [number, number];
  isDebug?: boolean;
  getNodeIconUrl?: (skill: string) => string;
  getSkillName?: (skillKey: string, nodeKey?: string) => string;
  isNodeActive?: (id: string) => boolean;
  isNodeAvailable?: (id: string) => boolean;
  initialScale?: number;
  initialTx?: number;
  initialTy?: number;
  initialTransform?: { k: number; x: number; y: number } | null;
  dpr?: number;
  readonly?: boolean;
  draggable?: boolean;
  zoomable?: boolean;
  openInMasteryView?: boolean;
  centerOnNodeClick?: boolean;
  seasonId?: string;
  dimInactive?: boolean;
  isolateTarget?: boolean;
}>(), {
  isDebug: false,
  readonly: false,
  draggable: true,
  zoomable: true,
  openInMasteryView: false,
  centerOnNodeClick: false,
  dimInactive: false,
  isolateTarget: false,
  initialTransform: null,
  edges: () => [],
  scaleExtent: () => [0.3, 3.0] as [number, number],
  selectedNode: null,
  selectedNodeIds: () => new Set<string>(),
  regularPointsSpent: 0,
  isNodeActive: () => false,
  isNodeAvailable: () => true,
});

// 默认图标解析器
const defaultGetNodeIconUrl = (skill: string): string => {
  if (!skill) return '';
  return cdnStore.currentService.url({
    'glow-prow': {
      id: skill,
      category: 'mastery',
    },
    'glow-prow-zh-cn': {
      id: skill,
      category: 'mastery',
    }
  });
};

const effectiveGetNodeIconUrl = (skill: string): string => {
  if (props.getNodeIconUrl) return props.getNodeIconUrl(skill);
  return defaultGetNodeIconUrl(skill);
};

// 默认技能名解析器
const defaultGetSkillName = (skillKey: string, nodeKey?: string): string => {
  if (!skillKey) return nodeKey || '';
  const item = i18nReadName.mastery(skillKey);
  return (item?.name() as string) || skillKey || nodeKey || '';
};

const effectiveGetSkillName = (skillKey: string, nodeKey?: string): string => {
  if (props.getSkillName) return props.getSkillName(skillKey, nodeKey);
  return defaultGetSkillName(skillKey, nodeKey);
};

// 节点集解析：优先使用传入的 nodes，若未传入则根据目标节点/赛季智能匹配全量树
const effectiveNodes = computed<Record<string, Mastery>>(() => {
  if (props.nodes && Object.keys(props.nodes).length > 0) {
    return props.nodes;
  }
  const sId = props.seasonId ||
    props.targetNode?.season ||
    (props.targetNode as any)?.bySeason?.id ||
    props.selectedNode?.season ||
    (props.selectedNode as any)?.bySeason?.id;

  if (sId && (Masterys as any)[sId]?.nodes) {
    return (Masterys as any)[sId].nodes;
  }

  if (props.targetKey) {
    for (const tree of Object.values(Masterys)) {
      if (tree && (tree as any).nodes) {
        for (const [k, n] of Object.entries((tree as any).nodes)) {
          if (k === props.targetKey || (n as any).id === props.targetKey) {
            return (tree as any).nodes;
          }
        }
      }
    }
  }

  const defaultTree = (Masterys as any)['crimsonWaters'] || (Masterys as any)['shatteredSeas'] || Object.values(Masterys)[0];
  return (defaultTree as any)?.nodes || {};
});

// 显式指定的目标节点（仅由 targetNode / targetKey 驱动，不受点击选中影响）
const explicitTargetNode = computed<Mastery | null>(() => {
  if (props.targetNode) return props.targetNode;
  if (props.targetKey) {
    const nodes = effectiveNodes.value;
    for (const [k, n] of Object.entries(nodes)) {
      if (k === props.targetKey || n.id === props.targetKey) {
        return n;
      }
    }
  }
  return null;
});

// 目标节点解析
const effectiveTargetNode = computed<Mastery | null>(() => {
  if (explicitTargetNode.value) return explicitTargetNode.value;
  if (props.selectedNode) return props.selectedNode;
  return null;
});

// 需要自动居中的目标节点：显式 target 始终居中，点击选中节点仅在开启 centerOnNodeClick 时居中
const autoCenterNode = computed<Mastery | null>(() => {
  if (explicitTargetNode.value) return explicitTargetNode.value;
  if (props.centerOnNodeClick && props.selectedNode) return props.selectedNode;
  return null;
});

// 自动从 nodes.requisite 生成连线 (若外部未传入 edges)
const resolvedEdges = computed<MasteryEdge[]>(() => {
  if (props.edges && props.edges.length > 0) return props.edges;
  const edges: MasteryEdge[] = [];
  const edgeSet = new Set<string>();
  const nodeMap = effectiveNodes.value;
  for (const [nodeKey, node] of Object.entries(nodeMap)) {
    if (node.requisite && node.requisite.length > 0) {
      for (const reqKey of node.requisite) {
        const resolvedSource = nodeMap[reqKey]
          ? reqKey
          : Object.keys(nodeMap).find(k => nodeMap[k].id === reqKey) || reqKey;
        const edgeId = `${resolvedSource}->${nodeKey}`;
        if (!edgeSet.has(edgeId) && nodeMap[resolvedSource]) {
          edgeSet.add(edgeId);
          edges.push({ id: edgeId, source: resolvedSource, target: nodeKey });
        }
      }
    }
  }
  return edges;
});

const emit = defineEmits<{
  (e: 'select-node', node: Mastery | null): void;
  (e: 'node-click', node: Mastery): void;
  (e: 'toggle-activation', nodeId: string): void;
  (e: 'update:transform', transform: { k: number; x: number; y: number }): void;
  (e: 'debug-add-node', position: { x: number; y: number }): void;
  (e: 'debug-insert-node', payload: { parentKey: string; childKey: string; position: { x: number; y: number } }): void;
  (e: 'debug-delete-node', node: Mastery): void;
  (e: 'debug-toggle-requisite', payload: { node: Mastery; requisiteKey: string }): void;
}>();

const containerRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

// 视口变换
const currentTransform = ref(d3.zoomIdentity.translate(0, 0).scale(0.85));

// D3 缩放行为
let zoomBehavior: d3.ZoomBehavior<HTMLCanvasElement, unknown> | null = null;

// 交互状态
const hoveredNode = ref<Mastery | null>(null);
const isDraggingNode = ref(false);
let draggedNode: Mastery | null = null;
// 拖拽中命中的对齐参考线，松手即清空
let draggedGuides: NodeGridSnapResult | null = null;
let mouseDownPos = { x: 0, y: 0 };
let hasMovedSignificantly = false;

// 图标缓存
const imageCache = new Map<string, HTMLImageElement>();

/**
 * 获取并缓存图片资源
 *
 * @param {string} url 图片地址
 * @returns {HTMLImageElement | null} 返回结果
 */
const getImage = (url: string): HTMLImageElement | null => {
  if (!url) return null;
  if (imageCache.has(url)) {
    const img = imageCache.get(url)!;
    return img.complete && img.naturalWidth !== 0 ? img : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    requestRender();
  };
  img.onerror = () => {
    // 忽略加载错误
  };
  img.src = url;
  imageCache.set(url, img);
  return img.complete && img.naturalWidth !== 0 ? img : null;
};

// 动画与渲染队列
let animFrameId: number | null = null;

/**
 * 请求下一帧重绘画布
 */
const requestRender = () => {
  if (animFrameId) return;
  animFrameId = requestAnimationFrame(() => {
    animFrameId = null;
    render();
  });
};

// 颜色渐变缓存
const gradientCache = new Map<string, CanvasGradient>();

/**
 * 生成分类渐变背景
 *
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {string} category 分类标识
 * @param {number} y 纵坐标
 * @param {number} r 半径
 * @returns {CanvasGradient} 返回结果
 */
const getCategoryGradient = (ctx: CanvasRenderingContext2D, category: string, y: number, r: number): CanvasGradient => {
  const key = `${category}_${Math.round(y)}_${r}`;
  let grad = gradientCache.get(key);
  if (!grad) {
    grad = ctx.createLinearGradient(0, y - r, 0, y + r);
    switch (category) {
      case 'defensive':
        grad.addColorStop(0, '#0c1824');
        grad.addColorStop(0.56, '#142536');
        grad.addColorStop(1, '#1d344b');
        break;
      case 'offensive':
        grad.addColorStop(0, '#220b12');
        grad.addColorStop(0.56, '#36121c');
        grad.addColorStop(1, '#4e1a28');
        break;
      case 'impetus':
        grad.addColorStop(0, '#241b09');
        grad.addColorStop(0.56, '#382b10');
        grad.addColorStop(1, '#503d16');
        break;
      default:
        grad.addColorStop(0, '#0b1b10');
        grad.addColorStop(0.56, '#142c1b');
        grad.addColorStop(1, '#1e3f28');
        break;
    }
    gradientCache.set(key, grad);
  }
  return grad;
};

/**
 * 核心 Canvas 绘制函数
 */
const render = () => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = props.dpr ?? (window.devicePixelRatio || 1);
  const width = canvas.width / dpr;
  const height = canvas.height / dpr;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 应用当前视口变换
  const t = currentTransform.value;
  ctx.scale(dpr, dpr);
  ctx.translate(t.x, t.y);
  ctx.scale(t.k, t.k);

  // 调试编辑模式铺一层网格，拖拽节点时按网格与其它节点对齐
  if (props.isDebug) {
    nodeGrid.drawGrid(ctx, {width, height, scale: t.k, offsetX: t.x, offsetY: t.y});
  }

  const activeIds = props.selectedNodeIds;
  const nodeMap = effectiveNodes.value;

  // 批量绘制连线
  // 分别存储三种状态的路径，减少 stroke 状态切换
  const activeEdges: MasteryEdge[] = [];
  const availableEdges: MasteryEdge[] = [];
  const lockedEdges: MasteryEdge[] = [];

  const edgesList = resolvedEdges.value;
  for (let i = 0; i < edgesList.length; i++) {
    const e = edgesList[i];
    const sourceNode = nodeMap[e.source];
    const targetNode = nodeMap[e.target];
    if (!sourceNode || !targetNode) continue;

    const sourceActive = props.isNodeActive(e.source);
    const targetActive = props.isNodeActive(e.target);

    if (sourceActive && targetActive) {
      activeEdges.push(e);
    } else if (sourceActive || targetActive) {
      // 仅当未激活一侧节点可用时连线才显示为可用亮线，点数不足时作为锁定暗线
      const inactiveKey = sourceActive ? e.target : e.source;
      if (props.isNodeAvailable(inactiveKey)) {
        availableEdges.push(e);
      } else {
        lockedEdges.push(e);
      }
    } else {
      lockedEdges.push(e);
    }
  }

  // 绘制锁定连线
  if (lockedEdges.length > 0) {
    ctx.save();
    if (props.isolateTarget) {
      ctx.globalAlpha = 0.25;
    } else if (props.dimInactive) {
      ctx.globalAlpha = 0.3;
    }
    ctx.beginPath();
    for (const e of lockedEdges) {
      const s = nodeMap[e.source].position;
      const tg = nodeMap[e.target].position;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tg.x, tg.y);
    }
    ctx.strokeStyle = 'rgba(70, 70, 70, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // 绘制可用前置相连线
  if (availableEdges.length > 0) {
    ctx.save();
    if (props.isolateTarget) {
      ctx.globalAlpha = 0.25;
    } else if (props.dimInactive) {
      ctx.globalAlpha = 0.1;
    }
    ctx.beginPath();
    for (const e of availableEdges) {
      const s = nodeMap[e.source].position;
      const tg = nodeMap[e.target].position;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tg.x, tg.y);
    }
    ctx.strokeStyle = '#999999';
    if (props.dimInactive) ctx.strokeStyle = 'rgba(70, 70, 70, 0.45)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();
  }

  // 绘制已激活点亮连线
  if (activeEdges.length > 0) {
    ctx.save();
    if (props.isolateTarget) {
      ctx.globalAlpha = 0.35;
    }
    ctx.beginPath();
    for (const e of activeEdges) {
      const s = nodeMap[e.source].position;
      const tg = nodeMap[e.target].position;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tg.x, tg.y);
    }
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = 'rgba(255, 215, 0, 0.6)';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();
  }

  // 绘制节点
  const nodesList = Object.values(nodeMap);
  for (let i = 0; i < nodesList.length; i++) {
    const node = nodesList[i];
    const {x, y} = node.position;
    const isActive = props.isNodeActive(node.key || node.id);
    const isAvailable = props.isNodeAvailable(node.key || node.id);
    const isTarget = Boolean(
      (props.targetKey && (props.targetKey === node.key || props.targetKey === node.id)) ||
      (props.targetNode && (props.targetNode.key === node.key || props.targetNode.id === node.id)) ||
      (effectiveTargetNode.value && (effectiveTargetNode.value.key === node.key || effectiveTargetNode.value.id === node.id))
    );
    const isSelected = Boolean(
      (props.selectedNode && (props.selectedNode.key === node.key || props.selectedNode.id === node.id && !node.key)) ||
      isTarget
    );
    const isHovered = Boolean(hoveredNode.value && (hoveredNode.value.key === node.key || hoveredNode.value.id === node.id && !node.key));
    // 仅在已激活、可用或目标节点上悬停才呈现高亮
    const isHoverActive = isHovered && (isActive || isAvailable || isTarget);

    ctx.save();
    if (props.isolateTarget) {
      if (!isTarget) {
        ctx.globalAlpha = 0.35;
      } else {
        ctx.globalAlpha = 1.0;
      }
    } else if (props.dimInactive && !isActive && !isSelected && !isHovered) {
      ctx.globalAlpha = 0.15;
    }
    ctx.translate(x, y);

    const grad = getCategoryGradient(ctx, node.category, 0, 27);

    if (node.role === 'seasonalPerk') {
      // 赛季特长节点 (菱形)
      const size = 27;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size, 0);
      ctx.closePath();

      ctx.fillStyle = grad;
      ctx.fill();

      if (isActive) {
        ctx.strokeStyle = isSelected ? '#ffe57f' : '#ffd700';
        ctx.lineWidth = isSelected ? 3.2 : 2.6;
        ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
        ctx.shadowBlur = isSelected ? 12 : 8;
      } else if (isAvailable) {
        ctx.strokeStyle = isSelected ? '#ffffff' : (isHoverActive ? '#fff275' : '#806016');
        ctx.lineWidth = isSelected ? 2.8 : (isHoverActive ? 2.6 : 2.0);
        ctx.shadowColor = isSelected ? 'rgba(255, 255, 255, 0.6)' : (isHoverActive ? '#ffd700' : 'transparent');
        ctx.shadowBlur = isSelected ? 8 : (isHoverActive ? 10 : 0);
      } else {
        ctx.strokeStyle = isSelected ? '#777777' : '#555555';
        ctx.lineWidth = isSelected ? 2.0 : 1.5;
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
      ctx.stroke();

      // 选中焦点指示外环（未激活时显示白色/浅灰色环，已激活时显示金光环，避免误导为已激活）
      if (isSelected) {
        ctx.beginPath();
        const selSize = size + 4;
        ctx.moveTo(0, -selSize);
        ctx.lineTo(selSize, 0);
        ctx.lineTo(0, selSize);
        ctx.lineTo(-selSize, 0);
        ctx.closePath();
        if (props.isolateTarget && isTarget) {
          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = 2.2;
          ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
          ctx.shadowBlur = 10;
        } else {
          ctx.strokeStyle = isActive ? 'rgba(255, 215, 0, 0.65)' : (isAvailable ? 'rgba(255, 255, 255, 0.65)' : 'rgba(180, 180, 180, 0.5)');
          ctx.lineWidth = 1.5;
        }
        ctx.stroke();
      }

      // 描边后立刻重置阴影，避免影响后续图标和文本
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // 中心图标 (内边 5px)
      const iconUrl = effectiveGetNodeIconUrl((node as any).skill || node.id);
      const img = getImage(iconUrl);
      if (img) {
        const iconSize = 17;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, iconSize, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, -iconSize, -iconSize, iconSize * 2, iconSize * 2);
        ctx.restore();
      }

      // 点数门槛角标
      ctx.beginPath();
      ctx.arc(18, 18, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();
      ctx.strokeStyle = '#806016';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(node.cost), 18, 18.5);

    } else if (node.role === 'keyBuff') {
      // 关键核心节点 (双层金边大圆)
      const rOuter = 27;
      const rInner = 23;
      const iconR = rInner - 5; // 18，内边 5px

      // 外层圆底色：仅激活时呈现金褐色，未激活时根据可用性呈现黑灰底色
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#3a2b05' : (isAvailable ? '#222222' : '#181818');
      ctx.fill();

      if (isActive) {
        ctx.strokeStyle = isSelected ? '#ffe57f' : '#ffd700';
        ctx.lineWidth = isSelected ? 3.4 : 2.8;
        ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
        ctx.shadowBlur = isSelected ? 14 : 10;
      } else if (isAvailable) {
        ctx.strokeStyle = isSelected ? '#ffffff' : (isHoverActive ? '#fff275' : '#ffffff');
        ctx.lineWidth = isSelected ? 2.6 : (isHoverActive ? 2.8 : 1.8);
        ctx.shadowColor = isSelected ? 'rgba(255, 255, 255, 0.6)' : (isHoverActive ? '#ffd700' : 'transparent');
        ctx.shadowBlur = isSelected ? 8 : (isHoverActive ? 10 : 0);
      } else {
        ctx.strokeStyle = isSelected ? '#888888' : '#555555';
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
      ctx.stroke();

      // 选中外层细焦点环
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(0, 0, rOuter + 4, 0, Math.PI * 2);
        if (props.isolateTarget && isTarget) {
          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = 2.2;
          ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
          ctx.shadowBlur = 10;
        } else {
          ctx.strokeStyle = isActive ? 'rgba(255, 215, 0, 0.65)' : (isAvailable ? 'rgba(255, 255, 255, 0.65)' : 'rgba(180, 180, 180, 0.5)');
          ctx.lineWidth = 1.5;
        }
        ctx.stroke();
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // 内层分类渐变圆
      ctx.beginPath();
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isActive ? '#735914' : (isAvailable ? '#444444' : '#2e2e2e');
      ctx.lineWidth = 1;
      ctx.stroke();

      // 中心图标 (内边 5px，圆形裁剪)
      const iconUrl = effectiveGetNodeIconUrl((node as any).skill || node.id);
      const img = getImage(iconUrl);
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, iconR, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, -iconR, -iconR, iconR * 2, iconR * 2);
        ctx.restore();
      }

    } else {
      // 普通属性节点
      const r = 20;
      const innerR = r - 5; // 15，内边 5px

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      if (isActive) {
        ctx.strokeStyle = isSelected ? '#ffe57f' : '#ffd700';
        ctx.lineWidth = isSelected ? 3.0 : 2.6;
        ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
        ctx.shadowBlur = isSelected ? 12 : 8;
      } else if (isAvailable) {
        ctx.strokeStyle = isSelected ? '#ffffff' : (isHoverActive ? '#fff275' : '#ffffff');
        ctx.lineWidth = isSelected ? 2.4 : (isHoverActive ? 2.6 : 1.8);
        ctx.shadowColor = isSelected ? 'rgba(255, 255, 255, 0.6)' : (isHoverActive ? '#ffd700' : 'transparent');
        ctx.shadowBlur = isSelected ? 8 : (isHoverActive ? 10 : 0);
      } else {
        ctx.strokeStyle = isSelected ? '#888888' : '#555555';
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
      ctx.stroke();

      // 选中外层细焦点环
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
        if (props.isolateTarget && isTarget) {
          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = 2.2;
          ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
          ctx.shadowBlur = 10;
        } else {
          ctx.strokeStyle = isActive ? 'rgba(255, 215, 0, 0.65)' : (isAvailable ? 'rgba(255, 255, 255, 0.65)' : 'rgba(180, 180, 180, 0.5)');
          ctx.lineWidth = 1.5;
        }
        ctx.stroke();
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // 中心图标 (内边 5px，圆形裁剪)
      const iconUrl = effectiveGetNodeIconUrl((node as any).skill || node.id);
      const img = getImage(iconUrl);
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, -innerR, -innerR, innerR * 2, innerR * 2);
        ctx.restore();
      }
    }

    // 节点下方显示名称
    const skillName = effectiveGetSkillName((node as any).skill || node.id, node.key);
    if (skillName) {
      const bottomY = (node.role === 'keyBuff' || node.role === 'seasonalPerk') ? 28 : 20;
      const textY = bottomY + 10;

      ctx.save();
      // 确保绝对不发光
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      ctx.font = '500 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      let textColor = 'rgba(215, 215, 215, 0.9)';
      if (isActive) {
        textColor = isSelected ? '#ffe57f' : '#ffd700';
      } else if (isAvailable) {
        textColor = isSelected ? '#ffffff' : (isHoverActive ? '#fff275' : '#ffffff');
      } else {
        textColor = isSelected ? 'rgba(205, 205, 205, 0.85)' : 'rgba(165, 165, 165, 0.7)';
      }

      // 轻微深色底描边提高对比度，绝无发光
      ctx.strokeStyle = 'rgba(15, 15, 15, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.strokeText(skillName, 0, textY);

      ctx.fillStyle = textColor;
      ctx.fillText(skillName, 0, textY);
      ctx.restore();
    }

    ctx.restore();
  }

  // 对齐参考线画在节点之上，松手后自然消失
  if (props.isDebug && draggedGuides) {
    nodeGrid.drawGuides(ctx, {width, height, scale: t.k, offsetX: t.x, offsetY: t.y}, draggedGuides);
  }

  ctx.restore();
};

/**
 * 屏幕坐标转画布世界坐标
 *
 * @param {number} clientX 客户端 X 坐标
 * @param {number} clientY 客户端 Y 坐标
 */
const screenToWorld = (clientX: number, clientY: number) => {
  const canvas = canvasRef.value;
  if (!canvas) return { wx: 0, wy: 0 };
  const rect = canvas.getBoundingClientRect();
  const t = currentTransform.value;
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const wx = (x - t.x) / t.k;
  const wy = (y - t.y) / t.k;
  return { wx, wy };
};

/**
 * 命中检测
 *
 * @param {number} wx 世界坐标 X
 * @param {number} wy 世界坐标 Y
 * @returns {Mastery | null} 返回结果
 */
const findNodeAtWorld = (wx: number, wy: number): Mastery | null => {
  if (props.isolateTarget) {
    const target = effectiveTargetNode.value;
    if (!target || !target.position) return null;
    const r = target.role === 'keyBuff' ? 31 : (target.role === 'seasonalPerk' ? 31 : 23);
    const dist = Math.hypot(wx - target.position.x, wy - target.position.y);
    return dist <= r ? target : null;
  }
  const nodes = Object.values(effectiveNodes.value);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    const r = node.role === 'keyBuff' ? 31 : (node.role === 'seasonalPerk' ? 31 : 23);
    const dist = Math.hypot(wx - node.position.x, wy - node.position.y);
    if (dist <= r) {
      return node;
    }
  }
  return null;
};

/**
 * 点到线段的距离（世界坐标），同时返回投影是否落在线段内部及投影坐标
 *
 * @param {number} px px
 * @param {number} py py
 * @param {number} x1 x1
 * @param {number} y1 y1
 * @param {number} x2 x2
 * @param {number} y2 y2
 */
const distanceToSegment = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return {dist: Math.hypot(px - x1, py - y1), inside: false, cx: x1, cy: y1};
  let u = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  u = Math.max(0, Math.min(1, u));
  const cx = x1 + u * dx;
  const cy = y1 + u * dy;
  return {dist: Math.hypot(px - cx, py - cy), inside: u > 0 && u < 1, cx, cy};
};

/**
 * 命中某条连线（用于在两节点之间插入新节点）
 *
 * @param {number} wx 世界坐标 X
 * @param {number} wy 世界坐标 Y
 * @returns {MasteryEdge | null} 返回结果
 */
const findEdgeAtWorld = (wx: number, wy: number): MasteryEdge | null => {
  const threshold = 10 / currentTransform.value.k; // 屏幕约 10px
  const nodeClearance = 26; // 避开节点圆附近，让节点命中优先
  let best: MasteryEdge | null = null;
  let bestDist = threshold;
  for (const edge of resolvedEdges.value) {
    const s = effectiveNodes.value[edge.source];
    const tg = effectiveNodes.value[edge.target];
    if (!s || !tg) continue;
    const seg = distanceToSegment(wx, wy, s.position.x, s.position.y, tg.position.x, tg.position.y);
    if (!seg.inside) continue;
    // 投影点不能太靠近任一端点节点
    const nearEndpoint = Math.hypot(seg.cx - s.position.x, seg.cy - s.position.y) < nodeClearance
        || Math.hypot(seg.cx - tg.position.x, seg.cy - tg.position.y) < nodeClearance;
    if (nearEndpoint) continue;
    if (seg.dist < bestDist) {
      bestDist = seg.dist;
      best = edge;
    }
  }
  return best;
};

/**
 * 事件监听与交互
 *
 * @param {MouseEvent} event 事件对象
 */
const onMouseDown = (event: MouseEvent) => {
  mouseDownPos = { x: event.clientX, y: event.clientY };
  hasMovedSignificantly = false;

  if (props.readonly) return;

  const { wx, wy } = screenToWorld(event.clientX, event.clientY);
  const hit = findNodeAtWorld(wx, wy);

  if (props.isDebug && hit && event.button === 0) {
    isDraggingNode.value = true;
    draggedNode = hit;
  }
};

/**
 * 处理画布鼠标移动事件
 *
 * @param {MouseEvent} event 事件对象
 */
const onMouseMove = (event: MouseEvent) => {
  if (Math.hypot(event.clientX - mouseDownPos.x, event.clientY - mouseDownPos.y) > 4) {
    hasMovedSignificantly = true;
  }

  const { wx, wy } = screenToWorld(event.clientX, event.clientY);

  if (isDraggingNode.value && draggedNode) {
    const snapTargets = Object.values(effectiveNodes.value)
        .filter(node => node !== draggedNode)
        .map(node => ({x: node.position.x, y: node.position.y}));
    const snapped = nodeGrid.resolveSnap({x: wx, y: wy}, snapTargets, currentTransform.value.k);
    draggedNode.position.x = snapped.x;
    draggedNode.position.y = snapped.y;
    draggedGuides = snapped;
    requestRender();
    return;
  }

  const hit = findNodeAtWorld(wx, wy);
  if (hit !== hoveredNode.value) {
    hoveredNode.value = hit;
    if (canvasRef.value) {
      canvasRef.value.style.cursor = hit ? 'pointer' : (props.draggable ? 'grab' : 'default');
    }
    requestRender();
  }
};

/**
 * 处理画布鼠标松开事件
 *
 * @param {MouseEvent} event 事件对象
 */
const onMouseUp = (event: MouseEvent) => {
  if (isDraggingNode.value) {
    isDraggingNode.value = false;
    draggedNode = null;
    draggedGuides = null;
    requestRender();
  }
};

/**
 * 处理画布鼠标离开事件
 */
const onMouseLeave = () => {
  if (hoveredNode.value) {
    hoveredNode.value = null;
    if (canvasRef.value) {
      canvasRef.value.style.cursor = props.draggable ? 'grab' : 'default';
    }
    requestRender();
  }
};

/**
 * 处理画布点击事件
 *
 * @param {MouseEvent} event 事件对象
 */
const onClick = (event: MouseEvent) => {
  // 如果是大幅度拖动平移，忽略点击
  if (hasMovedSignificantly) return;

  const { wx, wy } = screenToWorld(event.clientX, event.clientY);
  const hit = findNodeAtWorld(wx, wy);

  if (hit) {
    emit('node-click', hit);
    emit('select-node', hit);

    if (props.openInMasteryView) {
      const seasonId = (hit as any).bySeason?.id || (hit.season as any)?.id || (hit.season as any) || props.seasonId || 'crimsonWaters';
      const locateId = hit.id || hit.key;
      router.push({
        path: '/mastery',
        query: {
          season: seasonId,
          locate: locateId,
        }
      });
      return;
    }

    if (!props.readonly) {
      // 单击即切换激活：
      // - 常规节点：已激活或与起点相连可达时直接加/退点；未相连激活节点时，沿最短路径连接激活
      // - 赛季特长：点数达标即激活/取消，同一条件(tier)下只能选中一个，互斥由控制器保证
      const nodeId = hit.key || hit.id;
      emit('toggle-activation', nodeId);
    }

    if (props.centerOnNodeClick) {
      locateNode(hit, props.readonly ? 0 : 500);
    }
  } else {
    if (!props.readonly) {
      emit('select-node', null);
    }
  }
  requestRender();
};

const contextMenu = ref<DebugContextMenu | null>(null);

// 菜单定位
const menuStyle = computed(() => {
  const m = contextMenu.value;
  if (!m) return {};
  const menuW = 240;
  const menuH = 300;
  const left = Math.max(8, Math.min(m.sx, window.innerWidth - menuW - 8));
  const top = Math.max(8, Math.min(m.sy, window.innerHeight - menuH - 8));
  return { left: `${left}px`, top: `${top}px` };
});

// 当前选中的另一个节点能否作为右键节点的前置
const menuParentNode = computed<Mastery | null>(() => {
  const m = contextMenu.value;
  if (!m?.node || !props.selectedNode) return null;
  if (props.selectedNode.key === m.node.key) return null;
  return props.selectedNode;
});

// 前置关系是否已存在
const menuParentLinked = computed<boolean>(() => {
  const m = contextMenu.value;
  const parent = menuParentNode.value;
  if (!m?.node || !parent) return false;
  return (m.node.requisite || []).some(r => r === parent.key || r === parent.id);
});

// localNodes 为浅拷贝普通对象（缺 Mastery 的 _entityType），这里按最小结构接收
const menuNodeName = (node: { key: string; id: string } | null) => {
  if (!node) return '';
  return props.getSkillName?.(node.id, node.key) || node.key || node.id;
};

// 「设为前置 / 取消连线」菜单项文案（避免在模板属性中拼接字符串）
const menuParentLabel = computed(() => {
  const name = menuNodeName(menuParentNode.value);
  return menuParentLinked.value
      ? t('mastery.debug.removeParentLink', { name })
      : t('mastery.debug.setAsParent', { name });
});

// 命中连线时，「在两节点之间插入节点」菜单项文案
const menuEdgeLabel = computed(() => {
  const edge = contextMenu.value?.edge;
  if (!edge) return '';
  const s = props.nodes[edge.source];
  const tg = props.nodes[edge.target];
  return t('mastery.debug.insertBetween', {
    from: menuNodeName(s || null),
    to: menuNodeName(tg || null)
  });
});

// 选中节点 A 后右键节点 B：在 A 与 B 之间插入节点的菜单项文案
const menuInsertBetweenLabel = computed(() => {
  const m = contextMenu.value;
  const parent = menuParentNode.value;
  if (!m?.node || !parent) return '';
  return t('mastery.debug.insertBetween', {
    from: menuNodeName(parent),
    to: menuNodeName(m.node)
  });
});

/**
 * 处理画布右键菜单事件
 *
 * @param {MouseEvent} event 事件对象
 */
const onContextMenu = (event: MouseEvent) => {
  if (!props.isDebug || props.isolateTarget) return;
  event.preventDefault();

  const { wx, wy } = screenToWorld(event.clientX, event.clientY);
  const hit = findNodeAtWorld(wx, wy);
  // 节点优先；未命中节点时检测连线
  const hitEdge = hit ? null : findEdgeAtWorld(wx, wy);
  // 右键不改变当前选中节点：保留「先选中 A，再右键 B」的菜单入口（在 A/B 间插入、设为前置）；
  // 需要编辑 B 时由「编辑节点」菜单项负责选中
  contextMenu.value = { sx: event.clientX, sy: event.clientY, wx, wy, node: hit, edge: hitEdge };
};

/**
 * 关闭画布右键菜单
 */
const closeContextMenu = () => {
  contextMenu.value = null;
};

/**
 * 仅响应主键（左键）点击外部关闭：右键呼出菜单的同一手势可能因节点卡片等元素
 * 即时挂载而产生余波 click（button=2），不能让它把刚打开的菜单关掉
 *
 * @param {MouseEvent} event 事件对象
 */
const onDocumentClickForMenu = (event: MouseEvent) => {
  if (event.button === 0) closeContextMenu();
};

/**
 * 处理菜单编辑节点
 */
const onMenuEditNode = () => {
  const m = contextMenu.value;
  // 右键时不抢占选中，点「编辑节点」才选中并打开调试卡片
  if (m?.node) emit('select-node', m.node as Mastery);
  closeContextMenu();
};

/**
 * 处理菜单新增节点
 */
const onMenuAddNode = () => {
  const m = contextMenu.value;
  emit('debug-add-node', { x: m?.wx ?? 0, y: m?.wy ?? 0 });
  closeContextMenu();
};

/**
 * 在命中连线上插入：分割 source → target 连线
 */
const onMenuInsertOnEdge = () => {
  const m = contextMenu.value;
  if (m?.edge) {
    emit('debug-insert-node', {
      parentKey: m.edge.source,
      childKey: m.edge.target,
      position: { x: m.wx, y: m.wy }
    });
  }
  closeContextMenu();
};

/**
 * 在已选中节点与右键节点之间插入
 */
const onMenuInsertBetweenSelected = () => {
  const m = contextMenu.value;
  const parent = menuParentNode.value;
  if (m?.node && parent) {
    emit('debug-insert-node', {
      parentKey: parent.key,
      childKey: m.node.key,
      position: { x: m.wx, y: m.wy }
    });
  }
  closeContextMenu();
};

/**
 * 处理菜单删除节点
 */
const onMenuDeleteNode = () => {
  const m = contextMenu.value;
  if (m?.node) emit('debug-delete-node', m.node as Mastery);
  closeContextMenu();
};

/**
 * 处理菜单切换前置关系
 */
const onMenuToggleRequisite = () => {
  const m = contextMenu.value;
  const parent = menuParentNode.value;
  if (m?.node && parent) {
    emit('debug-toggle-requisite', { node: m.node as Mastery, requisiteKey: parent.key });
  }
  closeContextMenu();
};

/**
 * 处理文档键盘快捷键
 *
 * @param {KeyboardEvent} event 事件对象
 */
const onDocumentKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') closeContextMenu();
};

// 菜单打开时：点击其它区域 / 缩放平移 即关闭
watch(contextMenu, (val) => {
  if (val) {
    // bubble 阶段监听：菜单 v-card 上有 @click.stop，点菜单内部不会冒泡到这里；
    // 切勿用 capture，否则会先于菜单项 handler 执行、提前清空 contextMenu 导致点击失效
    document.addEventListener('click', onDocumentClickForMenu);
    document.addEventListener('keydown', onDocumentKeydown);
  } else {
    document.removeEventListener('click', onDocumentClickForMenu);
    document.removeEventListener('keydown', onDocumentKeydown);
  }
});

// 画布平移/缩放时关闭菜单
watch(currentTransform, () => {
  if (contextMenu.value) closeContextMenu();
});

// 此时尺寸为 0，切换页签变为可见时通过 ResizeObserver 补偿一次尺寸计算
let resizeObserver: ResizeObserver | null = null;
let hasInitiallySized = false;

/**
 * 尺寸自适应
 */
const resizeCanvas = () => {
  const container = containerRef.value;
  const canvas = canvasRef.value;
  if (!container || !canvas) return;

  const width = container.clientWidth || container.offsetWidth;
  const height = container.clientHeight || container.offsetHeight;
  if (!width || !height) return;

  const dpr = props.dpr ?? (window.devicePixelRatio || 1);

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  // 首次获得有效尺寸时应用初始视野（记忆视野优先，其次定位目标节点或重置居中）
  if (!hasInitiallySized) {
    hasInitiallySized = true;
    if (props.initialTransform) {
      setTransform(props.initialTransform.k, props.initialTransform.x, props.initialTransform.y, 0);
    } else if (autoCenterNode.value) {
      locateNode(autoCenterNode.value, 0);
    } else {
      resetView(0);
    }
    return;
  }

  requestRender();
};

/**
 * 控制方法
 *
 * @param {number} k k
 * @param {number} x x
 * @param {number} y 纵坐标
 * @param {number} duration 动画时长
 */
const setTransform = (k: number, x: number, y: number, duration = 300) => {
  const canvas = canvasRef.value;
  if (!canvas) return;

  const newTransform = d3.zoomIdentity.translate(x, y).scale(k);

  if (!zoomBehavior || props.readonly || duration === 0) {
    currentTransform.value = newTransform;
    emit('update:transform', { k, x: Math.round(x), y: Math.round(y) });
    // 即便只读/无过渡，只要挂载了缩放行为（draggable），也需同步 d3 内部状态，
    // 否则首次滚轮/拖拽会从 d3 初始的 identity 状态起跳导致画面跳变
    if (zoomBehavior) {
      d3.select(canvas).call(zoomBehavior.transform as any, newTransform);
    }
    requestRender();
    return;
  }

  d3.select(canvas)
      .transition()
      .duration(duration)
      .call(zoomBehavior.transform as any, newTransform);
};

/**
 * 平滑设置画布缩放比例
 *
 * @param {number} targetK 目标缩放比例
 * @param {number} duration 动画时长
 */
const setScale = (targetK: number, duration = 300) => {
  const canvas = canvasRef.value;
  if (!canvas || !zoomBehavior) return;

  const clamped = Math.max(props.scaleExtent[0], Math.min(props.scaleExtent[1], targetK));
  d3.select(canvas)
      .transition()
      .duration(duration)
      .call(zoomBehavior.scaleTo as any, clamped);
};

/**
 * 按步长缩放画布
 *
 * @param {number} delta 缩放步长
 */
const zoomStep = (delta: number) => {
  const currentK = currentTransform.value.k;
  const targetK = Math.max(props.scaleExtent[0], Math.min(props.scaleExtent[1], currentK + delta));
  setScale(targetK, 250);
};

/**
 * 重置视图至居中状态
 * @param {number} duration 过渡动画时长（毫秒），缺省时按只读属性平滑过渡
 */
const resetView = (duration?: number) => {
  const container = containerRef.value;
  if (!container) return;
  const width = container.clientWidth || container.offsetWidth;
  const height = container.clientHeight || container.offsetHeight;
  const cx = width / 2;
  const cy = height / 2;
  const targetK = props.initialScale ?? 1.5;
  const targetX = props.initialTx ?? cx;
  const targetY = props.initialTy ?? cy;
  const actualDuration = duration !== undefined ? duration : (props.readonly ? 0 : 500);
  setTransform(targetK, targetX, targetY, actualDuration);
};

/**
 * 定位并聚焦指定技能节点
 *
 * @param {Mastery} node 节点数据
 * @param {number} duration 动画时长
 */
const locateNode = (node: Mastery, duration = 500) => {
  const container = containerRef.value;
  if (!container || !node || !node.position) return;
  const width = container.clientWidth || container.offsetWidth;
  const height = container.clientHeight || container.offsetHeight;
  if (width === 0 || height === 0) return;
  const cx = width / 2;
  const cy = height / 2;
  const targetScale = props.initialScale ?? (props.readonly ? 1.4 : 2.0);

  const newX = -node.position.x * targetScale + cx;
  const newY = -node.position.y * targetScale + cy;

  setTransform(targetScale, newX, newY, duration);
};

/**
 * 预加载全部专精图标
 *
 * @returns {Promise<void>} 返回结果
 */
const preloadAllIcons = async (): Promise<void> => {
  const urls: string[] = [];
  for (const node of Object.values(effectiveNodes.value || {})) {
    const iconUrl = effectiveGetNodeIconUrl((node as any).skill || node.id);
    if (iconUrl && !urls.includes(iconUrl)) {
      urls.push(iconUrl);
    }
  }

  await Promise.all(urls.map(url => {
    if (imageCache.has(url)) {
      const existing = imageCache.get(url)!;
      if (existing.complete && existing.naturalWidth !== 0) return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageCache.set(url, img);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = url;
    });
  }));

  requestRender();
};

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;

  resizeCanvas();

  // 拖拽/缩放能力由 draggable 独立控制（只读页同样允许平移画布查看）
  if (props.draggable) {
    zoomBehavior = d3.zoom<HTMLCanvasElement, unknown>()
        .scaleExtent(props.scaleExtent)
        .filter((event: MouseEvent) => {
          if (isDraggingNode.value) return false;
          // 允许滚轮缩放需受 zoomable 控制
          if (event.type === 'wheel' && !props.zoomable) return false;
          // 允许拖拽平移需受 draggable 控制
          if (event.type !== 'wheel' && !props.draggable) return false;
          // 允许滚轮与左键拖动画布
          return (!event.ctrlKey || event.type === 'wheel') && !event.button;
        })
        .on('zoom', ({ transform: t }) => {
          currentTransform.value = t;
          emit('update:transform', { k: t.k, x: Math.round(t.x), y: Math.round(t.y) });
          requestRender();
        });

    d3.select(canvas).call(zoomBehavior as any);
    d3.select(canvas).call(zoomBehavior.transform as any, currentTransform.value);
  } else {
    const targetK = props.initialScale ?? 1.0;
    const targetX = props.initialTx ?? 0;
    const targetY = props.initialTy ?? 0;
    currentTransform.value = d3.zoomIdentity.translate(targetX, targetY).scale(targetK);
  }

  // 初始视野：优先应用记忆视野，其次定位目标节点或重置居中
  if (props.initialTransform) {
    setTransform(props.initialTransform.k, props.initialTransform.x, props.initialTransform.y, 0);
  } else if (autoCenterNode.value) {
    locateNode(autoCenterNode.value, 0);
  } else {
    resetView(0);
  }

  window.addEventListener('resize', resizeCanvas);

  // 观察容器尺寸：处理挂载于 v-show/display:none 容器、切为可见时的尺寸补偿
  if (typeof ResizeObserver !== 'undefined' && containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
      if (!props.initialTransform && autoCenterNode.value) {
        locateNode(autoCenterNode.value, 0);
      }
    });
    resizeObserver.observe(containerRef.value);
  }
});

onUnmounted(() => {
  window.removeEventListener('resize', resizeCanvas);
  resizeObserver?.disconnect();
  resizeObserver = null;
  document.removeEventListener('click', onDocumentClickForMenu);
  document.removeEventListener('keydown', onDocumentKeydown);
  if (animFrameId) cancelAnimationFrame(animFrameId);
});

// 响应属性变化重绘
watch([effectiveNodes, resolvedEdges, () => props.selectedNodeIds, () => props.selectedNode, () => props.regularPointsSpent, () => props.targetKey, () => props.targetNode], () => {
  requestRender();
}, { deep: true });

watch([() => props.targetKey, () => props.targetNode, explicitTargetNode], () => {
  if (explicitTargetNode.value) {
    locateNode(explicitTargetNode.value, props.readonly ? 0 : 500);
  }
});

watch(() => props.selectedNode, (node) => {
  if (props.centerOnNodeClick && node) {
    locateNode(node, props.readonly ? 0 : 500);
  }
});

watch([() => props.initialScale, () => props.initialTx, () => props.initialTy], () => {
  if (autoCenterNode.value) {
    locateNode(autoCenterNode.value, 0);
  } else {
    resetView(0);
  }
});

defineExpose({
  setTransform,
  setScale,
  zoomStep,
  resetView,
  locateNode,
  requestRender,
  preloadAllIcons,
  canvasRef,
  effectiveNodes,
});
</script>

<template>
  <div class="mastery-canvas-container" ref="containerRef">
    <canvas
        ref="canvasRef"
        class="mastery-canvas"
        :class="{ 'is-draggable': draggable }"
        @mousedown="onMouseDown"
        @mousemove="onMouseMove"
        @mouseup="onMouseUp"
        @mouseleave="onMouseLeave"
        @click="onClick"
        @contextmenu="onContextMenu"
    ></canvas>

    <!-- Debug 右键菜单（传送到 body，fixed 定位避免被容器裁切） -->
    <Teleport to="body">
      <v-card
          v-if="contextMenu && isDebug"
          class="mastery-debug-menu"
          :style="menuStyle"
          @click.stop
          @contextmenu.prevent.stop="closeContextMenu">
        <v-list density="compact" nav>
          <!-- 命中连线：在两节点之间插入 -->
          <v-list-item
              v-if="contextMenu.edge"
              prepend-icon="mdi-call-split"
              :title="menuEdgeLabel"
              @click="onMenuInsertOnEdge"
          ></v-list-item>

          <v-list-item
              v-if="contextMenu.node"
              :prepend-icon="'mdi-pencil-outline'"
              :title="t('mastery.debug.editNode')"
              @click="onMenuEditNode"
          ></v-list-item>

          <!-- 选中另一节点后右键节点：在二者之间插入 -->
          <v-list-item
              v-if="contextMenu.node && menuParentNode"
              prepend-icon="mdi-call-split"
              :title="menuInsertBetweenLabel"
              @click="onMenuInsertBetweenSelected"
          ></v-list-item>

          <v-list-item
              prepend-icon="mdi-plus-circle-outline"
              :title="t('mastery.debug.addNodeHere')"
              @click="onMenuAddNode"
          ></v-list-item>
          <v-list-item
              v-if="contextMenu.node && menuParentNode"
              :prepend-icon="menuParentLinked ? 'mdi-link-variant-off' : 'mdi-arrow-up-bold-outline'"
              :title="menuParentLabel"
              @click="onMenuToggleRequisite"
          ></v-list-item>
          <v-divider v-if="contextMenu.node"></v-divider>
          <v-list-item
              v-if="contextMenu.node"
              prepend-icon="mdi-delete-outline"
              :title="t('mastery.debug.deleteNode')"
              class="text-error"
              @click="onMenuDeleteNode"
          ></v-list-item>
        </v-list>
      </v-card>
    </Teleport>
  </div>
</template>

<style scoped lang="less">
.mastery-canvas-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: transparent;
}

.mastery-canvas {
  width: 100%;
  height: 100%;
  display: block;
  user-select: none;
}

.mastery-canvas.is-draggable {
  cursor: grab;
}

.mastery-canvas.is-draggable:active {
  cursor: grabbing;
}

.mastery-debug-menu {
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
