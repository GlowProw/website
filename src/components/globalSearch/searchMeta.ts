/**
 * 搜索类型与路由地址映射
 */
export const TYPE_TO_LIST_PATH: Record<string, string> = {
  item: '/codex/items',
  ship: '/codex/ships',
  commoditie: '/codex/commodities',
  commodity: '/codex/commodities',
  material: '/codex/materials',
  modification: '/codex/modifications',
  cosmetic: '/codex/cosmetics',
  ultimate: '/codex/ultimates',
  mapLocation: '/codex/mapLocations',
  treasureMap: '/codex/treasureMaps',
  set: '/codex/sets',
  sets: '/codex/sets',
  mastery: '/codex/masterys',
  masterys: '/codex/masterys',
  npc: '/codex/npcs',
  enemy: '/codex/enemies',
}

/**
 * 搜索类型与 i18n 标题键映射
 */
export const TYPE_TO_I18N_KEY: Record<string, string> = {
  item: 'codex.items.title',
  ship: 'codex.ships.title',
  commoditie: 'codex.commodities.title',
  commodity: 'codex.commodities.title',
  material: 'codex.materials.title',
  modification: 'codex.modifications.title',
  cosmetic: 'codex.cosmetics.title',
  ultimate: 'codex.ultimates.title',
  mapLocation: 'codex.mapLocations.title',
  treasureMap: 'codex.treasureMaps.title',
  set: 'codex.sets.title',
  sets: 'codex.sets.title',
  mastery: 'codex.masterys.title',
  masterys: 'codex.masterys.title',
  npc: 'codex.npcs.title',
  enemy: 'codex.enemies.title',
  route: 'search.routeType',
}

/**
 * 搜索支持的全部实体类型
 */
export const SEARCH_ALL_TYPES = [
  'item',
  'ship',
  'commoditie',
  'material',
  'modification',
  'cosmetic',
  'ultimate',
  'mapLocation',
  'set',
  'mastery',
  'enemy',
  'route',
]
