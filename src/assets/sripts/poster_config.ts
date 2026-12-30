/**
 * 海报通用基础默认配置
 * 所有海报组件与海报分享页共用同一套背景、宽度等基础配置，保证不同入口生成的海报截图一致
 */
export const POSTER_BASE_DEFAULTS = {
  filename: '',
  width: 1200,
  format: 'jpg',
  quality: 1,
  background: '#000',
  isShowHeader: false,
  isShowTitle: true,
};

/**
 * 海报配置中的布尔型查询参数键名
 */
export const POSTER_BOOLEAN_QUERY_KEYS = [
  'isShowEmptySlot',
  'isShowItemName',
  'isFullName',
  'isShowWeaponIconArray',
  'isShowHeader',
  'isShowTitle',
  'isShowTabs',
  'isShowDescription',
  'isShowWheel',
  'isShowWarehouse',
  'isShowInfo',
  'isMergePoster',
  'wheelShowHeader',
  'wheelShowTitle',
  'warehouseShowHeader',
  'warehouseShowTitle',
  'infoShowHeader',
  'infoShowTitle',
  'isShowTree',
  'isShowSeasonal',
  'isShowEffects',
  'isShowSkills',
  'isShowQrCode',
] as const;

/**
 * 海报配置中的数值型查询参数键名
 */
export const POSTER_NUMBER_QUERY_KEYS = ['width', 'quality'] as const;

/**
 * 创建配装海报与模块海报的默认配置
 */
export const createAssemblyPosterDefaults = () => ({
  isShowEmptySlot: true,
  isShowItemName: true,
  isFullName: false,
  isShowWeaponIconArray: false,
  ...POSTER_BASE_DEFAULTS,
  isShowTabs: true,
  isShowDescription: true,
});

/**
 * 创建精通海报的默认配置
 * @param language 默认语言
 */
export const createMasteryPosterDefaults = (language: string = 'zh_CN') => ({
  ...POSTER_BASE_DEFAULTS,
  isShowTree: true,
  isShowSeasonal: true,
  isShowEffects: true,
  isShowQrCode: true,
  language,
  viewMode: 'full',
});

/**
 * 创建帝国技能海报的默认配置
 * @param language 默认语言
 */
export const createEmpirePosterDefaults = (language: string = 'zh_CN') => ({
  ...POSTER_BASE_DEFAULTS,
  isShowTree: true,
  isShowSkills: true,
  isShowQrCode: true,
  language,
  viewMode: 'full',
});

/**
 * 将 URL 查询参数规范化为海报配置
 * @param query 原始路由查询参数
 * @param defaults 当前海报默认配置
 * @returns 合并并校验后的海报配置
 */
export const normalizePosterQueryConfig = <T extends Record<string, any>>(
    query: Record<string, any> | null | undefined,
    defaults: T
): T => {
  const config: Record<string, any> = {...defaults};

  if (!query || typeof query !== 'object') {
    return config as T;
  }

  POSTER_BOOLEAN_QUERY_KEYS.forEach(key => {
    const value = query[key];
    if (value === undefined) return;
    if (typeof value === 'boolean') {
      config[key] = value;
      return;
    }
    if (typeof value === 'string') {
      config[key] = value === 'true' || value === '1';
    }
  });

  POSTER_NUMBER_QUERY_KEYS.forEach(key => {
    const value = query[key];
    if (value === undefined) return;
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) {
      config[key] = parsed;
    }
  });

  if (typeof query.filename === 'string' && query.filename) {
    config.filename = query.filename;
  }
  if (typeof query.format === 'string' && query.format) {
    config.format = query.format;
  }
  if (typeof query.background === 'string' && query.background) {
    config.background = query.background;
  }
  if (typeof query.language === 'string' && query.language) {
    config.language = query.language;
  }
  if (typeof query.viewMode === 'string' && query.viewMode) {
    config.viewMode = query.viewMode;
  }

  return config as T;
};
