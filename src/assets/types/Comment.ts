import {CaptchaParams} from "@/assets/types/Captcha";

/**
 * 评论排序规则
 */
export type CommentSortType = "composite" | "latest" | "hot";

/**
 * 评论所属功能区间标识
 */
export type CommentScopeKey =
    | "codex"
    | "assembly"
    | "ranking"
    | "quest"
    | "news"
    | "teamup"
    | "smugglers";

/**
 * 评论编辑器允许开放的工具栏项标识
 */
export type CommentToolbarTool =
    | "link"
    | "img"
    | "video"
    | "emote"
    | "item"
    | "ship"
    | "mod"
    | "ultimate"
    | "material"
    | "cosmetic"
    | "set"
    | "treasureMap"
    | "commoditie"
    | "mapLocation"
    | "lang";

/**
 * 后端区间策略同步的前端约束配置结构
 */
export interface CommentScopeMetadata {
    /**
     * 功能区间标识
     */
    scopeKey: CommentScopeKey;
    /**
     * 区间支持的目标类型列表
     */
    targetTypes: readonly commentTargetType[];
    /**
     * 主评论输入与展示约束
     */
    comment: {
        toolbar: readonly CommentToolbarTool[];
        maxLength: number;
    };
    /**
     * 嵌套回复输入与展示约束
     */
    reply: {
        toolbar: readonly CommentToolbarTool[];
        maxLength: number;
    };
}

/**
 * 主评论实体结构
 */
export interface Comment {
    id: string;
    content: string;
    userId: string;
    userName?: string;
    username?: string;
    userAvatar?: string;
    createTime?: string;
    createdTime?: string;
    likeCount?: number;
    replyCount?: number;
    isLiked?: boolean;
    spam?: number;
    reviewStatus?: number;
    likeLoading?: boolean;
    deleteLoading?: boolean;
    isEdit?: boolean;
    editContent?: string;
    loading?: boolean;
    showReplyInput?: boolean;
    replyContent?: string;
    replyPushLoading?: boolean;
    showReplies?: boolean;
    repliesLoading?: boolean;
    replies?: CommentReply[];
    previewReplies?: CommentReply[];
    paginatedReplies?: CommentReply[];
    isExpandedAll?: boolean;
    replyPage?: number;
    replyPageSize?: number;
    replyTotalPages?: number;
    repliesTotalCount?: number;
}

/**
 * 嵌套评论回复实体结构
 */
export interface CommentReply {
    id: string;
    commentId: string;
    userId: string;
    username?: string;
    userAvatar?: string;
    content: string;
    createdTime: string;
    updatedTime?: string;
    spam?: number;
    reviewStatus?: number;
    likeCount?: number;
    isLiked?: boolean;
    likeLoading?: boolean;
    deleteLoading?: boolean;
    isEdit?: boolean;
    editContent?: string;
    loading?: boolean;
}

/**
 * 评论列表查询请求参数
 */
export interface CommentListParams {
    targetId: string | number | null | unknown;
    targetType: string | number | null | unknown;
    scopeKey?: CommentScopeKey;
    page?: number;
    pageSize?: number;
    sort?: CommentSortType;
}

/**
 * 回复列表查询请求参数
 */
export interface ReplyListParams {
    id: string;
    scopeKey?: CommentScopeKey;
    sort?: "hot" | "latest" | "asc";
    page?: number;
    pageSize?: number;
}

/**
 * 创建回复请求参数
 */
export interface CreateReplyParams {
    commentId: string;
    content: string;
    scopeKey?: CommentScopeKey;
}

/**
 * 更新回复请求参数
 */
export interface UpdateReplyParams {
    content: string;
    scopeKey?: CommentScopeKey;
}

/**
 * 创建主评论请求参数
 */
export interface CreateCommentParams {
    targetId: string | number | null | unknown;
    targetType: string | number | null | unknown;
    content: string;
    captcha: CaptchaParams;
    scopeKey?: CommentScopeKey;
}

/**
 * 更新主评论请求参数
 */
export interface UpdateCommentParams {
    content: string;
    scopeKey?: CommentScopeKey;
}

/**
 * 支持挂载评论的目标实体分类
 */
export type commentTargetType =
    | "assembly"
    | "item"
    | "commoditie"
    | "ship"
    | "ultimate"
    | "mod"
    | "modification"
    | "material"
    | "set"
    | "treasureMap"
    | "npc"
    | "mapLocation"
    | "cosmetic"
    | "empireSkill"
    | "mastery"
    | "quest"
    | "rankingDesigned"
    | "enemy"
    | "enemies"
    | "news"
    | "teamUp"
    | "smugglers_report";
