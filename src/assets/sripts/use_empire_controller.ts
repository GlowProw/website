import {computed, ref, watch, type Ref} from 'vue';
import {useI18n} from 'vue-i18n';
import {useRoute, useRouter} from 'vue-router';
import {useDisplay} from 'vuetify/framework';
import LZString from 'lz-string';
import {useAppStore} from '~/stores/appStore';
import {useNoticeStore} from '~/stores/noticeStore';
import {getAppOrigin, storage} from '@/assets/sripts';
import {
  clearSkillTreeMemory,
  getSkillTreeMemoryConfig,
  readSkillTreeMemory,
  writeSkillTreeMemory,
  type SkillTreeSelectedNodeMemory,
  type SkillTreeViewTransformMemory
} from '@/assets/sripts/skill_tree_memory';
import {EmpireSkills} from 'glow-prow-data/src/entity/EmpireSkills';
import type {SearchItem} from '@/assets/types/App';
import type {EmpireSavedBuild} from '@/assets/types/Empire';

export function useEmpireController(props: { skills?: Record<string, any> }) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const {t, te, locale} = useI18n();
  const {mobile} = useDisplay();

  const isDebug = computed(() => appStore.isDebug);
  const skillsData: any = props.skills || EmpireSkills;
  const svgScaleExtent: [number, number] = [0.35, 4];

  const scaleExtent = computed(() => [
    svgScaleExtent[0],
    1,
    svgScaleExtent[1],
  ]);

  const svgTransform = ref({k: 1, x: 0, y: 0});
  const model = ref(false);
  const selectShowKey = ref<string | null>(null);

  const searchQuery = ref<string | null>(null);
  const searchItems = ref<SearchItem[]>([]);
  const foundNodes = ref<SearchItem[]>([]);
  const skillPointsInput = ref<Record<string, number>>({});

  // 待聚焦定位的目标节点 Key
  const locateTargetKey = ref<string | null>(null);

  // 游览记忆：进入页面时恢复上次记录的画布平移与缩放
  const initialTransform = ref<SkillTreeViewTransformMemory | null>(null);
  if (getSkillTreeMemoryConfig('empire').rememberViewTransform) {
    const savedTransform = readSkillTreeMemory<SkillTreeViewTransformMemory>('empire', 'viewTransform');
    if (savedTransform && [savedTransform.k, savedTransform.x, savedTransform.y].every(v => Number.isFinite(v))) {
      initialTransform.value = {
        k: savedTransform.k,
        x: savedTransform.x,
        y: savedTransform.y
      };
    }
  }

  // 节点记忆：选中节点变化时写入本地存储（节点记忆关闭时清除记录）
  watch(selectShowKey, (key) => {
    if (!getSkillTreeMemoryConfig('empire').rememberSelectedNode) return;
    if (key) {
      writeSkillTreeMemory('empire', 'selectedNode', {key});
    } else {
      clearSkillTreeMemory('empire', 'selectedNode');
    }
  });

  // 游览记忆：画布平移/缩放变化后写入本地存储
  let transformMemoryTimer: ReturnType<typeof setTimeout> | null = null;
  watch(svgTransform, (val) => {
    if (!val || !Number.isFinite(val.k) || !getSkillTreeMemoryConfig('empire').rememberViewTransform) return;
    if (transformMemoryTimer) clearTimeout(transformMemoryTimer);
    transformMemoryTimer = setTimeout(() => {
      writeSkillTreeMemory('empire', 'viewTransform', {
        k: Number(val.k.toFixed(4)),
        x: Math.round(val.x),
        y: Math.round(val.y)
      });
    }, 200);
  }, {deep: true});

  /**
   * 恢复上次选中的节点（节点记忆开启且地址栏未指定 key 时）
   */
  function restoreRememberedState() {
    if (!getSkillTreeMemoryConfig('empire').rememberSelectedNode) return;
    const qKey = route.query.key as string;
    if (qKey && qKey !== 'undefined') return;
    const saved = readSkillTreeMemory<SkillTreeSelectedNodeMemory>('empire', 'selectedNode');
    if (saved?.key && skillsData[saved.key]) {
      selectShowKey.value = saved.key;
      model.value = true;
    }
  }

  /**
   * 模拟点是否可用
   */
  const getIsSkillPointPossible = (key: string) => {
    const skill = skillsData[key];
    if (!skill) return false;

    const requisite = skill.requisite || [];
    if (requisite.includes('root')) {
      return true;
    }

    let checkResultCount = 0;
    requisite.forEach((i: string) => {
      if (skillPointsInput.value[i]) {
        checkResultCount += 1;
      }
    });

    return checkResultCount === requisite.length;
  };

  /**
   * 设置模拟点数
   */
  const onSetSkillPoint = (key: string, type = 'add') => {
    const skill = skillsData[key];
    if (!skill) return;
    const {stage} = skill;
    const currentValue = skillPointsInput.value[key] || 0;

    if (!stage) return;

    switch (type) {
      case 'add':
        if (currentValue < stage) skillPointsInput.value[key] = currentValue + 1;
        break;
      case 'rem':
        if (currentValue > 0) skillPointsInput.value[key] = currentValue - 1;
        break;
    }
  };

  /**
   * 聚焦节点
   */
  const onMoveNode = (key: string) => {
    if (!key || key === 'root') return;
    locateTargetKey.value = key;
    selectShowKey.value = key;
    model.value = true;
  };

  const categoryName = (key: string) => {
    const keyPath = `snb.factions.${key}.name`;
    return te(keyPath) ? t(keyPath) : key;
  };

  // 提示信息统一走全局
  const notify = (message: string, color: 'success' | 'error' | 'info' | 'warning' = 'warning') => {
    const notice = useNoticeStore();
    notice[color](message, {mode: 'minimal'});
  };

  // 已投入的总点数与已激活节点数
  const totalPoints = computed(() =>
      Object.values(skillPointsInput.value).reduce((sum, val) => sum + (Number(val) > 0 ? Number(val) : 0), 0)
  );
  const activatedNodesCount = computed(() =>
      Object.values(skillPointsInput.value).filter(val => Number(val) > 0).length
  );

  const showShareDialog = ref(false);
  const showSaveDialog = ref(false);

  /**
   * 生成帝国技能加点的分享码，仅保留已投入点数的节点
   */
  function generateShareCode(): string {
    const points: Record<string, number> = {};
    Object.entries(skillPointsInput.value).forEach(([key, val]) => {
      if (val > 0) points[key] = val;
    });
    return LZString.compressToEncodedURIComponent(JSON.stringify({v: 1, p: points}));
  }

  /**
   * 生成当前加点方案的分享链接
   */
  function getShareUrl(): string {
    const code = generateShareCode();
    const origin = getAppOrigin();
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/empire-skill-simulation';
    const url = new URL(pathname, origin);
    url.searchParams.delete('key');
    url.searchParams.set('share', code);
    return url.toString();
  }

  /**
   * 复制帝国技能加点分享链接到剪贴板
   */
  async function copyShareUrl(): Promise<boolean> {
    const url = getShareUrl();
    const {copyTextToClipboard} = await import('@/assets/sripts/clipboard');
    const ok = await copyTextToClipboard(url);
    if (ok) {
      notify(t('empireSkillSimulation.shareDialog.copySuccess'), 'success');
      return true;
    }
    notify(t('empireSkillSimulation.shareDialog.copyFailed'), 'error');
    return false;
  }

  /**
   * 解析分享码或分享链接并恢复加点方案
   *
   * @param input 分享链接或压缩分享码
   */
  function loadFromShareCode(input: string): boolean {
    if (!input) return false;
    let code = input.trim();
    // 允许用户直接粘贴包含 ?share= 或 &share= 的链接
    if (code.includes('share=')) {
      const match = code.match(/[?&]share=([^&#]+)/);
      if (match && match[1]) {
        code = decodeURIComponent(match[1]);
      }
    }

    try {
      let raw = LZString.decompressFromEncodedURIComponent(code);
      if (!raw) {
        raw = LZString.decompressFromBase64(code) || LZString.decompress(code) || code;
      }
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.p && typeof parsed.p === 'object' && !Array.isArray(parsed.p)) {
        const nextPoints: Record<string, number> = {};
        Object.entries(parsed.p as Record<string, unknown>).forEach(([key, val]) => {
          const skill = skillsData[key];
          const stage = Number(skill?.stage) || 0;
          const points = Math.floor(Number(val));
          if (!skill || stage <= 0 || !Number.isFinite(points) || points <= 0) return;
          nextPoints[key] = Math.min(points, stage);
        });
        skillPointsInput.value = nextPoints;
        notify(t('empireSkillSimulation.shareDialog.importSuccess'), 'success');
        return true;
      }
    } catch (err) {
      console.error('Failed to parse empire share code:', err);
    }
    notify(t('empireSkillSimulation.shareDialog.importFailed'), 'error');
    return false;
  }

  /**
   * 从地址栏 share 参数导入加点方案
   */
  function initFromUrlParams() {
    const qShare = route.query.share as string;
    if (qShare && qShare !== 'undefined') {
      loadFromShareCode(qShare);
    }
  }

  const SAVE_STORAGE_KEY = 'empireSkillSimulation.savedBuilds';
  const savedBuilds = ref<EmpireSavedBuild[]>([]);

  /**
   * 读取本地保存的加点方案
   */
  function _loadSavedBuilds() {
    try {
      const res = storage.local.get(SAVE_STORAGE_KEY);
      if (res && res.code === 0 && res.data && Array.isArray(res.data.value)) {
        savedBuilds.value = res.data.value;
        return;
      }
      savedBuilds.value = [];
    } catch {
      savedBuilds.value = [];
    }
  }

  /**
   * 持久化保存的加点方案到本地存储
   */
  function _persistSavedBuilds() {
    storage.local.set(SAVE_STORAGE_KEY, savedBuilds.value);
  }

  /**
   * 保存当前加点方案，同名方案则覆盖更新
   *
   * @param name 方案名称
   */
  function saveBuild(name: string): boolean {
    if (!name.trim()) return false;
    const code = generateShareCode();
    const now = Date.now();
    const points = totalPoints.value;
    const nodes = activatedNodesCount.value;

    const existing = savedBuilds.value.find(b => b.name === name.trim());
    if (existing) {
      existing.code = code;
      existing.points = points;
      existing.nodes = nodes;
      existing.updatedAt = now;
    } else {
      savedBuilds.value.unshift({
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim(),
        points,
        nodes,
        code,
        createdAt: now,
        updatedAt: now
      });
    }
    _persistSavedBuilds();
    notify(t('empireSkillSimulation.saveDialog.saveSuccess', {name: name.trim()}), 'success');
    return true;
  }

  /**
   * 删除指定已保存方案
   *
   * @param id 方案唯一标识
   */
  function deleteBuild(id: string) {
    savedBuilds.value = savedBuilds.value.filter(b => b.id !== id);
    _persistSavedBuilds();
  }

  /**
   * 加载已保存的方案
   *
   * @param build 目标方案
   */
  function loadBuild(build: EmpireSavedBuild) {
    loadFromShareCode(build.code);
  }

  _loadSavedBuilds();

  return {
    route,
    router,
    appStore,
    t,
    te,
    locale,
    mobile,
    isDebug,
    skillsData,
    svgScaleExtent,
    scaleExtent,
    svgTransform,
    model,
    selectShowKey,
    searchQuery,
    searchItems,
    foundNodes,
    skillPointsInput,
    locateTargetKey,
    initialTransform,
    restoreRememberedState,
    totalPoints,
    activatedNodesCount,
    showShareDialog,
    showSaveDialog,
    savedBuilds,
    getIsSkillPointPossible,
    onSetSkillPoint,
    onMoveNode,
    categoryName,
    generateShareCode,
    getShareUrl,
    copyShareUrl,
    loadFromShareCode,
    initFromUrlParams,
    saveBuild,
    deleteBuild,
    loadBuild
  };
}
