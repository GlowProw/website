import {ApiError} from "@/assets/types/Api";
import {useHttpToken} from "@/assets/sripts/http_util";
import {createApiBase} from "@/assets/sripts/api/api-util";
import {resolveCommentPolicy} from "@/assets/sripts/comment_policies";
import {
    CommentListParams,
    CommentScopeKey,
    CreateCommentParams,
    UpdateCommentParams,
    ReplyListParams,
    CreateReplyParams,
    UpdateReplyParams,
} from "@/assets/types/Comment";

/**
 * 根据功能区间标识或目标实体类型构建对应的模块化评论接口前缀
 *
 * @param scopeKey 显式指定的区间键名
 * @param targetType 目标实体类型
 */
function buildCommentBasePath(scopeKey?: CommentScopeKey, targetType?: unknown): string {
    const resolvedScope = scopeKey || (targetType ? resolveCommentPolicy(targetType).scopeKey : undefined);
    return resolvedScope ? `comment/scope/${resolvedScope}` : "comment";
}

/**
 * 模块化评论与回复接口服务
 */
export function useCommentApi() {
    const http = useHttpToken();
    const {handleError, handleResponse} = createApiBase();

    /**
     * 获取指定目标下的主评论分页列表（同时返回服务端确认的区间策略元数据）
     */
    const getComments = async (params: CommentListParams) => {
        try {
            const base = buildCommentBasePath(params.scopeKey, params.targetType);
            const result = await http.get(`${base}/comments`, {
                params: {
                    targetId: params.targetId,
                    targetType: params.targetType,
                    sort: params.sort,
                    page: params.page,
                    pageSize: params.pageSize,
                },
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 获取某条主评论下的嵌套回复分页列表
     */
    const getReplies = async (params: ReplyListParams) => {
        try {
            const base = buildCommentBasePath(params.scopeKey);
            const result = await http.get(`${base}/replies`, {
                params: {
                    id: params.id,
                    sort: params.sort,
                    page: params.page,
                    pageSize: params.pageSize,
                },
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 在对应功能区间下发布主评论
     */
    const createComment = async (data: CreateCommentParams) => {
        try {
            const base = buildCommentBasePath(data.scopeKey, data.targetType);
            const {scopeKey: _scopeKey, ...payload} = data;
            const result = await http.post(base, {
                data: payload,
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 在对应功能区间下发布嵌套回复
     */
    const createReply = async (data: CreateReplyParams) => {
        try {
            const base = buildCommentBasePath(data.scopeKey);
            const {scopeKey: _scopeKey, ...payload} = data;
            const result = await http.post(`${base}/reply`, {
                data: payload,
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 编辑主评论内容
     */
    const editComment = async (commentId: string, data: UpdateCommentParams) => {
        try {
            const base = buildCommentBasePath(data.scopeKey);
            const result = await http.post(`${base}/edit`, {
                data: {
                    id: commentId,
                    content: data.content,
                },
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 编辑嵌套回复内容
     */
    const editReply = async (replyId: string, data: UpdateReplyParams) => {
        try {
            const base = buildCommentBasePath(data.scopeKey);
            const result = await http.post(`${base}/reply/edit`, {
                data: {
                    id: replyId,
                    content: data.content,
                },
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 删除主评论
     */
    const deleteComment = async (commentId: string, scopeKey?: CommentScopeKey) => {
        try {
            const base = buildCommentBasePath(scopeKey);
            const result = await http.post(`${base}/delete`, {
                data: {
                    id: commentId,
                },
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    /**
     * 删除嵌套回复
     */
    const deleteReply = async (replyId: string, scopeKey?: CommentScopeKey) => {
        try {
            const base = buildCommentBasePath(scopeKey);
            const result = await http.post(`${base}/reply/delete`, {
                data: {
                    id: replyId,
                },
            });
            return handleResponse(result);
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error);
        }
    };

    return {
        getComments,
        getReplies,
        createComment,
        createReply,
        editComment,
        editReply,
        deleteComment,
        deleteReply,
    };
}
