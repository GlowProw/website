import {storage, storage_account} from '@/assets/sripts';

/**
 * 技能树页面（专精 / 帝国技能）的记忆设置与本地记忆数据读写
 */
export type SkillTreeMemoryType = 'mastery' | 'empire';

export type SkillTreeMemoryKey = 'selectedNode' | 'viewTransform';

export interface SkillTreeMemoryConfig {
  rememberSelectedNode: boolean;
  rememberViewTransform: boolean;
}

export interface SkillTreeSelectedNodeMemory {
  season?: string;
  key: string;
}

export interface SkillTreeViewTransformMemory {
  k: number;
  x: number;
  y: number;
}

const MEMORY_KEYS: Record<SkillTreeMemoryType, Record<SkillTreeMemoryKey, string>> = {
  mastery: {
    selectedNode: 'mastery.selectedNode',
    viewTransform: 'mastery.view.transform',
  },
  empire: {
    selectedNode: 'empireSkillSimulation.selectedNode',
    viewTransform: 'empireSkillSimulation.view.transform',
  },
};

/**
 * 读取页面的记忆开关配置
 */
export function getSkillTreeMemoryConfig(type: SkillTreeMemoryType): SkillTreeMemoryConfig {
  return {
    rememberSelectedNode: Boolean(storage_account.getConfigurationItem(type, 'rememberSelectedNode', {defaultValue: true})),
    rememberViewTransform: Boolean(storage_account.getConfigurationItem(type, 'rememberViewTransform', {defaultValue: false})),
  };
}

/**
 * 读取指定记忆项的本地数据
 */
export function readSkillTreeMemory<T>(type: SkillTreeMemoryType, key: SkillTreeMemoryKey): T | null {
  const res = storage.local.get(MEMORY_KEYS[type][key]);
  if (!res || res.code !== 0) return null;
  const value = res.data?.value;
  return value === undefined || value === null ? null : value as T;
}

/**
 * 写入指定记忆项的本地数据
 */
export function writeSkillTreeMemory(type: SkillTreeMemoryType, key: SkillTreeMemoryKey, value: any) {
  storage.local.set(MEMORY_KEYS[type][key], value);
}

/**
 * 清除指定记忆项的本地数据
 */
export function clearSkillTreeMemory(type: SkillTreeMemoryType, key: SkillTreeMemoryKey) {
  storage.local.rem(MEMORY_KEYS[type][key]);
}
