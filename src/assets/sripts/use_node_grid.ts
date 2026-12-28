import type {
    NodeGridOptions,
    NodeGridSnapResult,
    NodeGridViewport,
    NodeWorldPosition
} from '@/assets/types/CanvasGrid';

// 默认网格间距（世界坐标单位）
const defaultGridSize = 20;
// 默认吸附阈值（屏幕像素）
const defaultSnapThreshold = 6;
// 网格线在屏幕上的最小间距，低于该值时按倍数放大网格
const minScreenGap = 8;
// 每多少条网格线加粗绘制一条主线
const majorLineStep = 5;

/**
 * 节点网格辅助，提供网格绘制、拖拽吸附以及与其它节点的水平/垂直对齐参考线
 *
 * @param options 网格间距与吸附阈值配置
 */
export function useNodeGrid(options: NodeGridOptions = {}) {
    const gridSize = options.gridSize ?? defaultGridSize;
    const snapThreshold = options.snapThreshold ?? defaultSnapThreshold;

    /**
     * 根据视口平移与缩放换算出可见区域的世界坐标范围
     *
     * @param viewport 当前视口尺寸与变换参数
     */
    function resolveVisibleRect(viewport: NodeGridViewport) {
        const scale = viewport.scale || 1;
        return {
            left: -viewport.offsetX / scale,
            top: -viewport.offsetY / scale,
            right: (viewport.width - viewport.offsetX) / scale,
            bottom: (viewport.height - viewport.offsetY) / scale,
        };
    }

    /**
     * 把坐标吸附到最近的网格交叉点
     *
     * @param value 待吸附的坐标值
     */
    function snapToGrid(value: number): number {
        return Math.round(value / gridSize) * gridSize;
    }

    /**
     * 计算拖拽节点吸附后的坐标，与其它节点对齐优先，其次才落到网格上
     *
     * @param position 指针所在的世界坐标
     * @param targets 参与对齐的其它节点坐标
     * @param scale 当前画布缩放比例
     */
    function resolveSnap(position: NodeWorldPosition, targets: NodeWorldPosition[], scale = 1): NodeGridSnapResult {
        // 阈值按缩放换算回世界坐标，保证手感在任意缩放下一致
        const threshold = snapThreshold / (scale || 1);
        const guideXs: number[] = [];
        const guideYs: number[] = [];

        let alignedX: number | null = null;
        let alignedY: number | null = null;
        let nearestX = threshold;
        let nearestY = threshold;

        for (const target of targets) {
            const dx = Math.abs(target.x - position.x);
            if (dx <= nearestX) {
                nearestX = dx;
                alignedX = target.x;
            }
            const dy = Math.abs(target.y - position.y);
            if (dy <= nearestY) {
                nearestY = dy;
                alignedY = target.y;
            }
        }

        const x = alignedX ?? snapToGrid(position.x);
        const y = alignedY ?? snapToGrid(position.y);

        if (alignedX !== null) {
            guideXs.push(alignedX);
        }
        if (alignedY !== null) {
            guideYs.push(alignedY);
        }

        // 吸附后与其它节点严丝合缝重合的情况也补上参考线，方便看到对齐关系
        for (const target of targets) {
            if (Math.abs(target.x - x) < 0.5 && !guideXs.includes(target.x)) {
                guideXs.push(target.x);
            }
            if (Math.abs(target.y - y) < 0.5 && !guideYs.includes(target.y)) {
                guideYs.push(target.y);
            }
        }

        return {x, y, guideXs, guideYs};
    }

    /**
     * 绘制网格背景，调用前上下文需已应用 dpr 缩放与视口变换
     *
     * @param ctx 画布上下文
     * @param viewport 当前视口尺寸与变换参数
     */
    function drawGrid(ctx: CanvasRenderingContext2D, viewport: NodeGridViewport) {
        const rect = resolveVisibleRect(viewport);
        const scale = viewport.scale || 1;

        // 缩小到网格线过密时成倍放大间距，避免画面糊成一片
        let step = gridSize;
        while (step * scale < minScreenGap) {
            step *= 2;
        }

        const startX = Math.floor(rect.left / step) * step;
        const startY = Math.floor(rect.top / step) * step;

        const strokeLines = (isMajor: boolean) => {
            ctx.beginPath();
            for (let x = startX; x <= rect.right; x += step) {
                if ((Math.round(x / step) % majorLineStep === 0) !== isMajor) continue;
                ctx.moveTo(x, rect.top);
                ctx.lineTo(x, rect.bottom);
            }
            for (let y = startY; y <= rect.bottom; y += step) {
                if ((Math.round(y / step) % majorLineStep === 0) !== isMajor) continue;
                ctx.moveTo(rect.left, y);
                ctx.lineTo(rect.right, y);
            }
            ctx.strokeStyle = isMajor ? 'rgba(150, 170, 185, 0.16)' : 'rgba(150, 170, 185, 0.07)';
            ctx.lineWidth = (isMajor ? 1 : 0.8) / scale;
            ctx.stroke();
        };

        ctx.save();
        ctx.setLineDash([]);
        strokeLines(false);
        strokeLines(true);

        // 原点坐标轴，方便对照节点导出的坐标值
        ctx.beginPath();
        ctx.moveTo(0, rect.top);
        ctx.lineTo(0, rect.bottom);
        ctx.moveTo(rect.left, 0);
        ctx.lineTo(rect.right, 0);
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.2)';
        ctx.lineWidth = 1 / scale;
        ctx.stroke();
        ctx.restore();
    }

    /**
     * 绘制拖拽过程中命中的对齐参考线，调用前上下文需与网格保持同一变换
     *
     * @param ctx 画布上下文
     * @param viewport 当前视口尺寸与变换参数
     * @param result 吸附计算结果
     */
    function drawGuides(ctx: CanvasRenderingContext2D, viewport: NodeGridViewport, result: NodeGridSnapResult) {
        if (result.guideXs.length === 0 && result.guideYs.length === 0) return;

        const rect = resolveVisibleRect(viewport);
        const scale = viewport.scale || 1;

        ctx.save();
        ctx.beginPath();
        for (const x of result.guideXs) {
            ctx.moveTo(x, rect.top);
            ctx.lineTo(x, rect.bottom);
        }
        for (const y of result.guideYs) {
            ctx.moveTo(rect.left, y);
            ctx.lineTo(rect.right, y);
        }
        ctx.setLineDash([6 / scale, 5 / scale]);
        ctx.strokeStyle = 'rgba(79, 195, 247, 0.85)';
        ctx.lineWidth = 1.4 / scale;
        ctx.stroke();
        ctx.restore();
    }

    return {
        resolveSnap,
        drawGrid,
        drawGuides,
    };
}
