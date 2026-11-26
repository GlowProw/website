import type {
    CommentScopeKey,
    CommentScopeMetadata,
    commentTargetType,
    CommentToolbarTool,
} from "@/assets/types/Comment";

/**
 * 前端评论与回复区间策略抽象基类
 *
 * 与后端 AbstractCommentPolicy 保持同构继承关系：
 * 各业务评论区通过继承本基类覆写主评论与嵌套回复的工具栏集合及字数上限，
 * 同时向 CommentWidget 与 scoped API 提供统一的区间路由前缀与编辑器能力边界。
 */
export abstract class AbstractCommentPolicy {
    /**
     * 功能区间唯一标识
     */
    public abstract readonly scopeKey: CommentScopeKey;

    /**
     * 该区间管辖的目标实体类型列表
     */
    public abstract readonly targetTypes: readonly commentTargetType[];

    /**
     * 主评论允许开放的工具栏项列表
     */
    public abstract getCommentToolbar(): readonly CommentToolbarTool[];

    /**
     * 嵌套回复允许开放的工具栏项列表（默认移除多语言切换、外链、图片与视频）
     */
    public getReplyToolbar(): readonly CommentToolbarTool[] {
        return this.getCommentToolbar().filter(
            (tool) => tool !== "lang" && tool !== "link" && tool !== "img" && tool !== "video"
        );
    }

    /**
     * 主评论最大允许输入字符数
     */
    public getCommentMaxLength(): number {
        return 5000;
    }

    /**
     * 嵌套回复最大允许输入字符数
     */
    public getReplyMaxLength(): number {
        return 2000;
    }

    /**
     * 判断当前策略是否匹配指定的目标类型
     *
     * @param targetType 目标实体类型
     */
    public supportsTargetType(targetType: unknown): boolean {
        if (!targetType) return false;
        return this.targetTypes.includes(String(targetType).trim() as commentTargetType);
    }

    /**
     * 生成供组件绑定的标准化区间配置对象
     */
    public toMetadata(): CommentScopeMetadata {
        return {
            scopeKey: this.scopeKey,
            targetTypes: this.targetTypes,
            comment: {
                toolbar: this.getCommentToolbar(),
                maxLength: this.getCommentMaxLength(),
            },
            reply: {
                toolbar: this.getReplyToolbar(),
                maxLength: this.getReplyMaxLength(),
            },
        };
    }
}
