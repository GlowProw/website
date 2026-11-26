import {AbstractCommentPolicy} from "./AbstractCommentPolicy";
import type {
    CommentScopeKey,
    commentTargetType,
    CommentToolbarTool,
} from "@/assets/types/Comment";

/**
 * 图鉴模块（物品、船只、配件、终极技、材料、外观、套装、藏宝图、商品、NPC、地点、精通、敌舰）评论策略
 */
export class CodexCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "codex";

    public readonly targetTypes: readonly commentTargetType[] = [
        "item",
        "ship",
        "mod",
        "modification",
        "ultimate",
        "material",
        "cosmetic",
        "set",
        "treasureMap",
        "commoditie",
        "npc",
        "mapLocation",
        "empireSkill",
        "mastery",
        "enemy",
        "enemies",
    ];

    /**
     * 图鉴主评论工具集
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate", "lang"];
    }

    /**
     * 图鉴回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate"];
    }
}

/**
 * 船只配装方案评论策略
 */
export class AssemblyCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "assembly";

    public readonly targetTypes: readonly commentTargetType[] = ["assembly"];

    /**
     * 配装主评论工具集
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate", "lang"];
    }

    /**
     * 配装回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate"];
    }
}

/**
 * 天梯设计榜单评论策略
 */
export class RankingCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "ranking";

    public readonly targetTypes: readonly commentTargetType[] = ["rankingDesigned"];

    /**
     * 天梯主评论工具集
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate", "lang"];
    }

    /**
     * 天梯回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate"];
    }
}

/**
 * 任务详情攻略评论策略
 */
export class QuestCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "quest";

    public readonly targetTypes: readonly commentTargetType[] = ["quest"];

    /**
     * 任务主评论工具集（支持附加藏宝图与坐标点引用）
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate", "treasureMap", "mapLocation", "lang"];
    }

    /**
     * 任务回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "ship", "mod", "ultimate", "treasureMap", "mapLocation"];
    }
}

/**
 * 游戏新闻评论策略
 */
export class NewsCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "news";

    public readonly targetTypes: readonly commentTargetType[] = ["news"];

    /**
     * 新闻主评论工具集
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "lang"];
    }

    /**
     * 新闻回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote"];
    }

    /**
     * 新闻评论最大长度
     */
    public override getCommentMaxLength(): number {
        return 2000;
    }

    /**
     * 新闻回复最大长度
     */
    public override getReplyMaxLength(): number {
        return 1000;
    }
}

/**
 * 组队招募留言策略
 */
export class TeamUpCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "teamup";

    public readonly targetTypes: readonly commentTargetType[] = ["teamUp"];

    /**
     * 组队主评论工具集
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "ship", "item"];
    }

    /**
     * 组队回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "ship", "item"];
    }

    /**
     * 组队主评论最大长度
     */
    public override getCommentMaxLength(): number {
        return 1000;
    }

    /**
     * 组队回复最大长度
     */
    public override getReplyMaxLength(): number {
        return 500;
    }
}

/**
 * 走私者周报评论策略
 */
export class SmugglersCommentPolicy extends AbstractCommentPolicy {
    public readonly scopeKey: CommentScopeKey = "smugglers";

    public readonly targetTypes: readonly commentTargetType[] = ["smugglers_report"];

    /**
     * 周报主评论工具集
     */
    public override getCommentToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "commoditie", "material", "mapLocation", "lang"];
    }

    /**
     * 周报回复工具集
     */
    public override getReplyToolbar(): readonly CommentToolbarTool[] {
        return ["emote", "item", "commoditie", "material", "mapLocation"];
    }
}

const ALL_POLICIES: readonly AbstractCommentPolicy[] = [
    new CodexCommentPolicy(),
    new AssemblyCommentPolicy(),
    new RankingCommentPolicy(),
    new QuestCommentPolicy(),
    new NewsCommentPolicy(),
    new TeamUpCommentPolicy(),
    new SmugglersCommentPolicy(),
];

const DEFAULT_FALLBACK_POLICY = ALL_POLICIES[0];

/**
 * 根据评论目标类型解析对应的模块化评论策略实例
 *
 * @param targetType 目标实体类型
 * @returns 对应的具体评论策略实例
 */
export function resolveCommentPolicy(targetType: unknown): AbstractCommentPolicy {
    for (const policy of ALL_POLICIES) {
        if (policy.supportsTargetType(targetType)) {
            return policy;
        }
    }
    return DEFAULT_FALLBACK_POLICY;
}

export {AbstractCommentPolicy};
