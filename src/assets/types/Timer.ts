/**
 * 定时刷新配置
 */

/**
 * 间隔时间单位
 */
export type RefreshTimerUnit = 'second' | 'minute';

/**
 * 执行次数模式
 */
export type RefreshTimerCountMode = 'forever' | '1' | '10' | '100' | 'custom';

/**
 * 定时刷新设置
 */
export interface RefreshTimerSettings {
  // 间隔时间数值
  interval: number;
  // 间隔时间单位
  unit: RefreshTimerUnit;
  // 执行次数模式
  countMode: RefreshTimerCountMode;
  // 自定义执行次数
  customCount: number;
}

/**
 * 定时刷新变更事件载荷
 */
export interface RefreshTimerChangePayload {
  settings: RefreshTimerSettings;
  playing: boolean;
}

/**
 * 定时刷新控件属性
 */
export interface RefreshTimerProps {
  /**
   * 存储标识，用于按页面/组件隔离定时器配置
   */
  id: string;
  /**
   * 双向绑定的定时器设置
   */
  modelValue?: RefreshTimerSettings;
  /**
   * 双向绑定的播放状态
   */
  playing?: boolean;
  /**
   * 是否禁用定时器操作
   */
  disabled?: boolean;
  /**
   * 按钮组样式变体
   */
  variant?: 'elevated' | 'flat' | 'tonal' | 'outlined' | 'plain' | 'text';
  /**
   * 按钮组密度
   */
  density?: 'default' | 'comfortable' | 'compact';
  /**
   * 按钮组尺寸
   */
  size?: 'x-small' | 'small' | 'default' | 'large' | 'x-large';
  /**
   * 按钮组颜色
   */
  color?: string;
  /**
   * 按钮组圆角
   */
  rounded?: string | number | boolean;
  /**
   * 是否在按钮之间显示分隔线
   */
  divided?: boolean;
}
