import {toRaw} from "vue";
import {normalizeAssemblyPayload, resolveShip} from "@/assets/sripts/assembly_calc";

/**
 * 递归判断模块数据是否包含有效内容（排除空对象、空数组、全 null 槽位）
 */
export const hasMeaningfulModuleData = (val: any): boolean => {
  if (val === null || val === undefined || val === '') return false;
  if (Array.isArray(val)) {
    return val.some((item) => hasMeaningfulModuleData(item));
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    if (keys.length === 0) return false;
    return keys.some((k) => {
      // 版本标记等元信息不算有效数据
      if (k === 'version' || k === 'v' || k.startsWith('__')) return false;
      return hasMeaningfulModuleData(val[k]);
    });
  }
  return Boolean(val);
};

/**
 * 判断配装模块标签页是否开启（仅当显式关闭 isShowTab 时视为关闭）
 */
export const isAssemblyModuleTabEnabled = (moduleData: any): boolean => {
  if (!moduleData) return false;
  const raw = toRaw(moduleData);
  return raw.attr?.isShowTab !== false && raw.isShowTab !== false;
};

/**
 * 判断配装详情是否公开可见（未公开时海报不展示模块内容）
 */
export const isAssemblyVisible = (assemblyDetailData: any): boolean => {
  return !!toRaw(assemblyDetailData)?.isVisibility;
};

/**
 * 判断配装是否可以生成轮盘海报（轮盘模块开启且存在有效物品）
 */
export const hasAssemblyWheelData = (assemblyDetailData: any): boolean => {
  const wheel = toRaw(assemblyDetailData)?.wheel;
  if (!isAssemblyModuleTabEnabled(wheel)) return false;
  return hasMeaningfulModuleData(toRaw(wheel?.data));
};

/**
 * 判断配装是否可以生成船仓海报（船仓模块开启且存在有效物品）
 */
export const hasAssemblyWarehouseData = (assemblyDetailData: any): boolean => {
  const warehouse = toRaw(assemblyDetailData)?.warehouse;
  if (!isAssemblyModuleTabEnabled(warehouse)) return false;
  return hasMeaningfulModuleData(toRaw(warehouse?.data));
};

/**
 * 判断配装是否可以生成配装信息海报（存在船只数据即可计算属性）
 */
export const hasAssemblyInfoData = (assemblyDetailData: any): boolean => {
  const payload = normalizeAssemblyPayload(toRaw(assemblyDetailData));
  return !!resolveShip(payload?.shipSlot);
};
