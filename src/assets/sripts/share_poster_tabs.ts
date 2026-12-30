/**
 * 海报设置面板类型
 */
export type SharePosterPanelType = 'assembly' | 'mastery' | 'empire' | 'both' | 'ranking';

/**
 * 海报设置面板页签
 */
export type SharePosterPanelTab = 'common' | 'assembly' | 'mastery' | 'empire' | 'wheel' | 'warehouse' | 'info';

/**
 * 生成海报设置面板页签列表
 * @param type 面板类型
 * @param hasMastery 是否包含精通方案
 * @param t 国际化翻译函数
 */
export function getSharePosterPanelTabs(
    type: SharePosterPanelType,
    hasMastery: boolean,
    t: (key: string) => string
): Array<{ value: SharePosterPanelTab; label: string }> {
  if (type === 'ranking') return [];

  const list: Array<{ value: SharePosterPanelTab; label: string }> = [
    {value: 'common', label: t('assembly.share.commonSettings')}
  ];

  if (type === 'assembly' || type === 'both') {
    list.push({value: 'assembly', label: t('assembly.share.assemblySettings')});
  }
  if (type === 'mastery' || (type === 'both' && hasMastery)) {
    list.push({value: 'mastery', label: t('assembly.share.masterySettings')});
  }
  if (type === 'empire') {
    list.push({value: 'empire', label: t('assembly.share.empireSettings')});
  }
  if (type === 'both') {
    list.push({value: 'wheel', label: t('assembly.share.wheelSettings')});
    list.push({value: 'warehouse', label: t('assembly.share.warehouseSettings')});
    list.push({value: 'info', label: t('assembly.share.infoSettings')});
  }

  return list;
}
