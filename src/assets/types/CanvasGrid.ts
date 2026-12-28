/**
 * 画布节点网格与吸附对齐相关类型定义
 */

/**
 * 节点在世界坐标下的位置
 */
export interface NodeWorldPosition {
    /**
     * 水平方向坐标
     */
    x: number;
    /**
     * 垂直方向坐标
     */
    y: number;
}

/**
 * 网格绘制与参考线绘制所需的视口参数
 */
export interface NodeGridViewport {
    /**
     * 视口宽度（CSS 像素）
     */
    width: number;
    /**
     * 视口高度（CSS 像素）
     */
    height: number;
    /**
     * 当前画布缩放比例
     */
    scale: number;
    /**
     * 视口水平平移量
     */
    offsetX: number;
    /**
     * 视口垂直平移量
     */
    offsetY: number;
}

/**
 * 节点拖拽吸附的结果
 */
export interface NodeGridSnapResult {
    /**
     * 吸附后节点应处的水平坐标
     */
    x: number;
    /**
     * 吸附后节点应处的垂直坐标
     */
    y: number;
    /**
     * 命中的垂直参考线坐标（与其它节点水平对齐）
     */
    guideXs: number[];
    /**
     * 命中的水平参考线坐标（与其它节点垂直对齐）
     */
    guideYs: number[];
}

/**
 * 节点网格行为配置
 */
export interface NodeGridOptions {
    /**
     * 网格间距（世界坐标单位）
     */
    gridSize?: number;
    /**
     * 吸附与对齐的触发阈值（屏幕像素）
     */
    snapThreshold?: number;
}
