<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";

import {useLikeStore} from "~/stores/likeStore";
import {useNoticeStore} from "~/stores/noticeStore";
import {useAuthStore} from "~/stores/userAccountStore";

import {resolveCommentPolicy} from "@/assets/sripts/comment_policies";
import {handleApiError} from "@/assets/sripts/error_handler";
import {useI18nReadName} from "@/assets/sripts/i18n_read_name";
import {apis, copyTextToClipboard} from "@/assets/sripts/index";
import {useIntersectionObserver} from "@/assets/sripts/intersection_observer";
import {notifyReviewResult} from "@/assets/sripts/review";
import type {
  Comment,
  CommentReply,
  CommentSortType,
  commentTargetType,
  CommentToolbarTool,
} from "@/assets/types/Comment";

import AccountCardWidget from "./AccountCardWidget.vue";
import UserAvatar from "./UserAvatar.vue";
import AffixContainerView from "@/components/AffixContainerView.vue";
import Captcha from "@/components/captcha/index.vue";
import EmptyView from "@/components/EmptyView.vue";
import Textarea from "@/components/textarea/index.vue";
import TimeView from "@/components/TimeView.vue";

const route = useRoute(),
    authStore = useAuthStore(),
    likeStore = useLikeStore(),
    notice = useNoticeStore(),
    {t, tm, locale} = useI18n(),
    props = withDefaults(defineProps<{
      id: string | number;
      type: commentTargetType;
      placeholder?: string;
      commentToolbar?: CommentToolbarTool[];
      replyToolbar?: CommentToolbarTool[];
    }>(), {
      placeholder: ""
    });

// 评论输入文本内容
let content = ref(""),
    // 提交评论加载中状态
    commentPushLoading = ref(false),
    // 评论列表加载中状态
    commentLoading = ref(false),
    // 评论列表数据集合
    commentListData = ref<Comment[]>([]),
    // 排序模式：默认最新
    currentSort = ref<CommentSortType>("latest"),
    // 验证码参数对象
    captcha = ref({}),
    // 验证码首次触发标记
    captchaOneUpdateEvent = ref(false),
    // 验证码组件引用
    captchaRef = ref<any>(null),
    // 标记当前目标评论是否已加载
    hasLoaded = ref(false),
    // 主评论分页状态
    commentPage = ref(1),
    commentPageSize = 10,
    commentTotal = ref(0),
    commentTotalPages = ref(0),
    // 分享定位高亮标识
    highlightCommentId = ref(""),
    highlightReplyId = ref("");

// 按目标类型解析本地评论策略子类
const localPolicy = computed(() => resolveCommentPolicy(props.type));

// 当前激活的功能区间键名
const activeScopeKey = computed(() => localPolicy.value.scopeKey);

interface ShareTarget {
  commentId: string;
  commentPage: number;
  commentSort: string;
  replyId: string;
  replyPage: number;
  applied: boolean;
}

/**
 * 读取地址栏中的评论分享定位参数
 */
const readShareTarget = (): ShareTarget => {
  const query = route.query || {};
  const getValue = (key: string): string => {
    const value = query[key];
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return String(value[0] || "");
    return "";
  };
  const page = Number.parseInt(getValue("commentPage"), 10);
  const replyPage = Number.parseInt(getValue("replyPage"), 10);
  const sort = getValue("commentSort");
  return {
    commentId: getValue("commentId"),
    commentPage: Number.isFinite(page) && page > 0 ? page : 1,
    commentSort: ["latest", "composite", "hot"].includes(sort) ? sort : "",
    replyId: getValue("replyId"),
    replyPage: Number.isFinite(replyPage) && replyPage > 0 ? replyPage : 1,
    applied: false,
  };
};

let pendingShareTarget: ShareTarget = readShareTarget();
let searchingSharePages = false;

if (pendingShareTarget.commentSort) {
  currentSort.value = pendingShareTarget.commentSort as CommentSortType;
}
if (pendingShareTarget.commentPage > 1) {
  commentPage.value = pendingShareTarget.commentPage;
}

/**
 * 高亮并滚动到指定评论或回复
 */
const focusSharedTarget = async (commentId: string, replyId?: string) => {
  await nextTick();
  requestAnimationFrame(() => {
    const wrapper = commentWidgetWrapperRef.value as HTMLElement | null;
    if (!wrapper) return;
    const escapeValue = (value: string) => (typeof CSS !== "undefined" && CSS.escape)
        ? CSS.escape(value)
        : value.replace(/["\\]/g, "\\$&");
    const commentEl = wrapper.querySelector(`[data-comment-id="${escapeValue(commentId)}"]`) as HTMLElement | null;
    if (commentEl) {
      highlightCommentId.value = commentId;
      commentEl.scrollIntoView({behavior: "smooth", block: "center"});
    }
    if (replyId) {
      const replyEl = wrapper.querySelector(`[data-reply-id="${escapeValue(replyId)}"]`) as HTMLElement | null;
      if (replyEl) {
        highlightReplyId.value = replyId;
        replyEl.scrollIntoView({behavior: "smooth", block: "center"});
      }
    }
    window.setTimeout(() => {
      if (highlightCommentId.value === commentId) highlightCommentId.value = "";
      if (replyId && highlightReplyId.value === replyId) highlightReplyId.value = "";
    }, 3000);
  });
};

/**
 * 加载完成后根据分享参数自动展开回复分页并定位目标
 */
const applyShareTarget = async () => {
  const target = pendingShareTarget;
  if (!target || target.applied || !target.commentId) return;
  const comment = commentListData.value.find((item) => String(item.id) === target.commentId);
  if (!comment) return;
  target.applied = true;

  if (target.replyId) {
    comment.isExpandedAll = true;
    comment.replyPage = target.replyPage || 1;
    await loadPaginatedReplies(comment);
    let reply = (comment.paginatedReplies || []).find((item: any) => String(item.id) === target.replyId);
    if (!reply && comment.replyTotalPages >= 1) {
      for (let page = 1; page <= comment.replyTotalPages; page++) {
        if (page === comment.replyPage) continue;
        comment.replyPage = page;
        await loadPaginatedReplies(comment);
        reply = (comment.paginatedReplies || []).find((item: any) => String(item.id) === target.replyId);
        if (reply) break;
      }
    }
  }

  await focusSharedTarget(target.commentId, target.replyId || undefined);
};

/**
 * 生成评论或回复分享链接
 */
const buildShareUrl = (comment: Comment, reply?: CommentReply): string => {
  const url = new URL(window.location.href);
  url.hash = "";
  url.searchParams.set("commentId", String(comment.id));
  url.searchParams.set("commentSort", currentSort.value);
  url.searchParams.delete("commentPage");
  url.searchParams.delete("replyPage");
  if (reply) {
    url.searchParams.set("replyId", String(reply.id));
  } else {
    url.searchParams.delete("replyId");
  }
  return url.toString();
};

/**
 * 复制评论或回复分享链接
 */
const onShareTarget = async (comment: Comment, reply?: CommentReply) => {
  try {
    const shareUrl = buildShareUrl(comment, reply);
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      notice.success(t("comment.shareSuccess"));
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  }
};

const onShareComment = (comment: Comment) => onShareTarget(comment);
const onShareReply = (comment: Comment, reply: CommentReply) => onShareTarget(comment, reply);

const {
  item: readItem,
  ship: readShip,
  material: readMaterial,
  commoditie: readCommoditie,
  cosmetic: readCosmetic,
  modification: readModification,
  ultimate: readUltimate,
  set: readSet,
  npc: readNpc,
  enemy: readEnemy,
  mapLocation: readMapLocation,
  treasureMap: readTreasureMap,
  empireSkill: readEmpireSkill,
  mastery: readMastery,
  quest: readQuest,
} = useI18nReadName();

/**
 * 解析当前评论目标的展示名称
 */
const resolveTargetName = (): string => {
  const id = String(props.id || "");
  if (!id) return "";
  switch (props.type) {
    case "item":
      return readItem(id).name();
    case "ship":
      return readShip(id).name();
    case "material":
      return readMaterial(id).name();
    case "commoditie":
      return readCommoditie(id).name();
    case "cosmetic":
      return readCosmetic(id).name();
    case "mod":
    case "modification":
      return readModification(id).name();
    case "ultimate":
      return readUltimate(id).name();
    case "set":
      return readSet(id).name();
    case "npc":
      return readNpc(id).name();
    case "enemy":
    case "enemies":
      return readEnemy(id).name();
    case "mapLocation":
      return readMapLocation(id).name();
    case "treasureMap":
      return readTreasureMap(id).name(undefined);
    case "empireSkill":
      return readEmpireSkill(id).name();
    case "mastery":
      return readMastery(id).name();
    case "quest":
      return readQuest(id).name();
    default:
      return "";
  }
};

const targetName = computed(() => resolveTargetName() || t("comment.placeholderFallbackName"));

// 记录上一次随机下标，避免连续两次出现同一条占位文案
let lastPlaceholderIndex = -1;

/**
 * 取得指定分组的全部占位文案 key
 */
const getPlaceholderKeys = (group: "default" | "focus" | "blur"): string[] => {
  // 显式访问 locale 让占位文案随语言切换刷新
  void locale.value;
  const raw = tm(`comment.placeholders.${group}`) as unknown;
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).map((_, index) => `comment.placeholders.${group}.${index}`);
};

/**
 * 从指定分组中随机挑选一条占位文案
 */
const pickRandomPlaceholder = (group: "default" | "focus" | "blur"): string => {
  const keys = getPlaceholderKeys(group);
  if (keys.length === 0) return "";
  let index = Math.floor(Math.random() * keys.length);
  if (keys.length > 1 && index === lastPlaceholderIndex) {
    index = (index + 1) % keys.length;
  }
  lastPlaceholderIndex = index;
  return t(keys[index], {name: targetName.value});
};

const randomPlaceholder = ref("");

// 外部传入固定 placeholder 时优先使用外部文案，否则使用随机占位文案
const activePlaceholder = computed(() => props.placeholder || randomPlaceholder.value);

/**
 * 重新抽取指定分组的占位文案
 */
const setPlaceholderGroup = (group: "default" | "focus" | "blur") => {
  if (props.placeholder) return;
  randomPlaceholder.value = pickRandomPlaceholder(group);
};

/**
 * 输入框获得焦点时切换为聚焦提示文案
 */
const onCommentFocused = () => {
  setPlaceholderGroup("focus");
};

/**
 * 输入框失去焦点时切换为失焦提示文案
 */
const onCommentBlur = () => {
  setPlaceholderGroup("blur");
};

watch(
    [() => props.id, () => props.type, () => props.placeholder, targetName, locale],
    () => {
      setPlaceholderGroup("default");
    },
    {immediate: true}
);

/**
 * 计算主评论生效的工具栏列表
 */
const effectiveCommentToolbar = computed<CommentToolbarTool[]>(() => {
  const allowed = localPolicy.value.getCommentToolbar();
  if (props.commentToolbar && props.commentToolbar.length > 0) {
    return props.commentToolbar.filter((tool) => allowed.includes(tool));
  }
  return [...allowed];
});

/**
 * 计算嵌套回复生效的工具栏列表
 */
const effectiveReplyToolbar = computed<CommentToolbarTool[]>(() => {
  const allowed = localPolicy.value.getReplyToolbar();
  if (props.replyToolbar && props.replyToolbar.length > 0) {
    return props.replyToolbar.filter((tool) => allowed.includes(tool));
  }
  return [...allowed];
});

// 主评论最大输入长度
const commentMaxLength = computed(() => localPolicy.value.getCommentMaxLength());

// 嵌套回复最大输入长度
const replyMaxLength = computed(() => localPolicy.value.getReplyMaxLength());

// 绑定最外层容器元素及视口可见状态
const {targetElement: commentWidgetWrapperRef, isVisible} = useIntersectionObserver({
  rootMargin: "100px",
});

/**
 * 校验评论验证码有效性
 */
const isCaptchaValid = computed(() => {
  const c = captcha.value as any;
  if (!c) return false;
  const type = c.captchaType || c.type || "turnstile";
  if (type === "svg") {
    return Boolean(c.encryptCaptcha && c.response && String(c.response).trim().length === 4);
  }
  return Boolean(c.response && String(c.response).trim().length > 5);
});

/**
 * 校验目标类型与目标ID是否有效，拦截伪造字符串与空值
 */
const isValidTarget = computed(() => {
  const targetType = String(props.type || "").trim().toLowerCase();
  const id = String(props.id || "").trim().toLowerCase();
  return Boolean(
      targetType &&
      targetType !== "null" &&
      targetType !== "undefined" &&
      id &&
      id !== "null" &&
      id !== "undefined"
  );
});

/**
 * 获取指定页的主评论数据
 */
const fetchCommentPage = async (page: number) => {
  const result = await apis.commentApi().getComments({
    targetId: props.id,
    targetType: props.type,
    scopeKey: activeScopeKey.value,
    sort: currentSort.value,
    page,
    pageSize: commentPageSize,
  });
  const d = result.data;
  const rawList = Array.isArray(d?.data?.data)
      ? d.data.data
      : (Array.isArray(d?.data) ? d.data : []);
  const pagination = d?.data?.pagination || {};
  const totalCount = Number(pagination.totalCount ?? rawList.length);
  const totalPages = Number(pagination.totalPages ?? Math.ceil(totalCount / commentPageSize));
  return {rawList, totalCount, totalPages};
};

/**
 * 获取评论列表数据并同步服务端区间策略
 */
const getComment = async (skipShareSearch = false) => {
  if (!isValidTarget.value) return;
  try {
    commentLoading.value = true;

    let pageData = await fetchCommentPage(commentPage.value || 1);
    if (pageData.totalPages > 0 && (commentPage.value || 1) > pageData.totalPages) {
      commentPage.value = pageData.totalPages;
      pageData = await fetchCommentPage(commentPage.value);
    }
    commentTotal.value = pageData.totalCount;
    commentTotalPages.value = pageData.totalPages;

    commentListData.value = pageData.rawList.map((c: any) => ({
      ...c,
      isEdit: false,
      editContent: c.content,
      showReplyInput: false,
      replyContent: "",
      replyPushLoading: false,
      previewReplies: c.previewReplies || [],
      paginatedReplies: [],
      isExpandedAll: false,
      replyPage: 1,
      replyPageSize: 10,
      replyTotalPages: Math.ceil((c.replyCount || 0) / 10),
      repliesLoading: false,
      likeLoading: false,
      deleteLoading: false,
    }));

    // 分享链接中的目标评论不在当前页时，自动查找所在分页并切换
    const target = pendingShareTarget;
    if (!skipShareSearch && !searchingSharePages && target?.commentId && !target.applied) {
      const found = commentListData.value.some((item) => String(item.id) === target.commentId);
      if (!found && commentTotalPages.value >= 1) {
        searchingSharePages = true;
        try {
          for (let page = 1; page <= commentTotalPages.value; page++) {
            if (page === (commentPage.value || 1)) continue;
            const candidate = await fetchCommentPage(page);
            if (candidate.rawList.some((item: any) => String(item.id) === target.commentId)) {
              commentPage.value = page;
              commentLoading.value = false;
              await getComment(true);
              return;
            }
          }
        } finally {
          searchingSharePages = false;
        }
      }
    }

    await applyShareTarget();
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    commentLoading.value = false;
  }
};

/**
 * 切换主评论分页
 */
const onCommentPageChange = async () => {
  await getComment();
};
/**
 * 尝试按需加载评论数据
 */
const tryLoadComment = () => {
  if (!isValidTarget.value || hasLoaded.value) return;
  if (!isVisible.value && !pendingShareTarget.commentId) return;
  hasLoaded.value = true;
  getComment();
};

/**
 * 评论排序下拉选项
 */
const sortOptions = computed<{ label: string; value: CommentSortType }[]>(() => [
  {label: t("comment.sortLatest"), value: "latest"},
  {label: t("comment.sortComposite"), value: "composite"},
  {label: t("comment.sortHot"), value: "hot"},
]);

/**
 * 切换排序规则
 */
const onSortChange = (newSort: any) => {
  if (newSort) {
    currentSort.value = newSort;
    getComment();
  }
};

onMounted(() => {
  if (pendingShareTarget.commentId) {
    tryLoadComment();
  }
});

// 监听元素可见状态，进入可视区域后触发评论加载
watch(() => isVisible.value, (visible) => {
  if (visible) {
    tryLoadComment();
  }
});

// 监听目标 ID 或类型变化，重置加载状态并按需重新拉取
watch(() => [props.id, props.type], () => {
  hasLoaded.value = false;
  commentListData.value = [];
  tryLoadComment();
});

// 地址栏分享参数变化时重新定位
watch(
    () => [route.query.commentId, route.query.replyId, route.query.commentPage, route.query.replyPage, route.query.commentSort],
    () => {
      pendingShareTarget = readShareTarget();
      if (pendingShareTarget.commentSort) {
        currentSort.value = pendingShareTarget.commentSort as CommentSortType;
      }
      if (pendingShareTarget.commentPage > 0) {
        commentPage.value = pendingShareTarget.commentPage;
      }
      if (pendingShareTarget.commentId && hasLoaded.value) {
        getComment();
      } else if (pendingShareTarget.commentId) {
        tryLoadComment();
      }
    }
);

// 输入字数达到阈值时刷新验证码
watch(() => content.value, (value) => {
  if (value && value.length >= 5 && !captchaOneUpdateEvent.value) {
    captchaOneUpdateEvent.value = true;
    captchaRef.value?.refreshCaptcha?.();
  }
});

/**
 * 切换回复输入窗口：确保全局一次只展开一个，已展开的自动收起
 */
const onToggleReplyInput = (comment: Comment) => {
  if (!authStore.isLogin) {
    notice.warning(t("comment.loginRequired"));
    return;
  }
  const willOpen = !comment.showReplyInput;
  for (const c of commentListData.value) {
    c.showReplyInput = false;
  }
  comment.showReplyInput = willOpen;
};

/**
 * 发布主评论
 */
const onPushComment = async () => {
  try {
    if (!content.value || commentPushLoading.value)
      return;

    if (!isCaptchaValid.value) {
      notice.warning(t("captcha.messages.bad"));
      return;
    }

    if (!isValidTarget.value)
      return;

    commentPushLoading.value = true;

    const result = await apis.commentApi().createComment({
          targetId: props.id,
          targetType: props.type,
          scopeKey: activeScopeKey.value,
          content: content.value,
          captcha: captcha.value as any,
        }),
        d = result.data;

    const review = d.data?.review;
    const accepted = notifyReviewResult(review, notice, t);

    if (accepted) {
      const savedContent = d.data?.content || content.value;
      commentListData.value.unshift({
        id: d.data.id,
        userId: authStore.user?.userId || "",
        username: authStore.user?.alternativeName || authStore.user?.username || t("comment.me"),
        createdTime: new Date().toISOString(),
        content: savedContent,
        likeCount: 0,
        replyCount: 0,
        isLiked: false,
        isEdit: false,
        showReplyInput: false,
        previewReplies: [],
        paginatedReplies: [],
        isExpandedAll: false,
        replyPage: 1,
        replyPageSize: 10,
        replyTotalPages: 0,
      });

      content.value = "";
      captcha.value = {};
      captchaOneUpdateEvent.value = false;
      captchaRef.value?.refreshCaptcha?.();

      if (!review || review.status === "approved")
        notice.success(t("basic.tips.comment.ok"));
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    commentPushLoading.value = false;
  }
};

/**
 * 删除主评论
 */
const onDeleteComment = async (data: any) => {
  try {
    if (!data.id)
      return;

    data.deleteLoading = true;

    const result = await apis.commentApi().deleteComment(data.id, activeScopeKey.value),
        d = result.data;

    if (d.error == 1)
      return;

    await getComment();

    notice.success(t("basic.tips.comment.delete.ok"));
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    data.deleteLoading = false;
  }
};

/**
 * 编辑主评论
 */
const onEditComment = async (data: any) => {
  try {
    if (!String(data.editContent || "").trim() || !data.id || data.loading)
      return;

    data.loading = true;

    const result = await apis.commentApi().editComment(data.id, {
          content: data.editContent,
          scopeKey: activeScopeKey.value,
        }),
        d = result.data;

    const review = d.data?.review;
    if (notifyReviewResult(review, notice, t)) {
      data.content = d.data?.content || data.editContent;
      data.isEdit = false;
      if (!review || review.status === "approved")
        notice.success(t("basic.tips.comment.ok"));
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    data.loading = false;
  }
};

/**
 * 展开所有回复（触发分页加载）
 */
const onExpandAllReplies = async (comment: Comment) => {
  comment.isExpandedAll = true;
  comment.replyPage = 1;
  await loadPaginatedReplies(comment);
};

/**
 * 收起所有回复（回到预览列表）
 */
const onCollapseAllReplies = (comment: Comment) => {
  comment.isExpandedAll = false;
};

/**
 * 切换回复分页
 */
const onReplyPageChange = async (comment: Comment) => {
  await loadPaginatedReplies(comment);
};

/**
 * 加载分页回复数据
 */
const loadPaginatedReplies = async (comment: Comment) => {
  try {
    comment.repliesLoading = true;
    const res = await apis.commentApi().getReplies({
      id: comment.id,
      scopeKey: activeScopeKey.value,
      sort: "hot",
      page: comment.replyPage || 1,
      pageSize: 10,
    });
    const d = res.data;
    const items = Array.isArray(d?.data?.items)
        ? d.data.items
        : (Array.isArray(d?.data) ? d.data : []);
    comment.paginatedReplies = items.map((r: any) => ({
      ...r,
      isEdit: false,
      editContent: r.content,
      loading: false,
      likeLoading: false,
      deleteLoading: false,
    }));
    const total = d?.data?.pagination?.totalCount ?? comment.replyCount ?? 0;
    comment.replyCount = total;
    comment.replyTotalPages = Math.ceil(total / 10);
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    comment.repliesLoading = false;
  }
};

/**
 * 提交嵌套回复
 */
const onPushReply = async (comment: Comment) => {
  try {
    if (!comment.replyContent || comment.replyPushLoading) return;
    comment.replyPushLoading = true;

    const res = await apis.commentApi().createReply({
      commentId: comment.id,
      content: comment.replyContent,
      scopeKey: activeScopeKey.value,
    });
    const d = res.data;
    const review = d.data?.review;
    const accepted = notifyReviewResult(review, notice, t);

    if (accepted) {
      const savedReplyContent = d.data?.content || comment.replyContent;
      const newReply: CommentReply = {
        id: d.data.id,
        commentId: comment.id,
        userId: authStore.user?.userId || "",
        username: authStore.user?.alternativeName || authStore.user?.username || t("comment.me"),
        content: savedReplyContent,
        createdTime: new Date().toISOString(),
        likeCount: 0,
        isLiked: false,
        isEdit: false,
        editContent: savedReplyContent,
        loading: false,
        deleteLoading: false,
      };

      if (!comment.previewReplies) comment.previewReplies = [];
      comment.previewReplies.unshift(newReply);
      if (comment.previewReplies.length > 3 && !comment.isExpandedAll) {
        comment.previewReplies = comment.previewReplies.slice(0, 3);
      }

      if (comment.isExpandedAll) {
        if (!comment.paginatedReplies) comment.paginatedReplies = [];
        comment.paginatedReplies.unshift(newReply);
      }

      comment.replyCount = (comment.replyCount || 0) + 1;
      comment.replyTotalPages = Math.ceil((comment.replyCount || 1) / 10);
      comment.replyContent = "";
      comment.showReplyInput = false;

      if (!review || review.status === "approved") {
        notice.success(t("comment.replySuccess"));
      }
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    comment.replyPushLoading = false;
  }
};

/**
 * 编辑回复
 */
const onEditReply = async (reply: CommentReply) => {
  try {
    if (!reply.editContent || !reply.id || reply.loading) return;
    reply.loading = true;

    const res = await apis.commentApi().editReply(reply.id, {
      content: reply.editContent,
      scopeKey: activeScopeKey.value,
    });
    const d = res.data;
    const review = d.data?.review;

    if (notifyReviewResult(review, notice, t)) {
      reply.content = d.data?.content || reply.editContent;
      reply.isEdit = false;
      if (!review || review.status === "approved") {
        notice.success(t("basic.tips.comment.ok"));
      }
    }
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    reply.loading = false;
  }
};

/**
 * 删除回复
 */
const onDeleteReply = async (comment: Comment, reply: CommentReply) => {
  try {
    if (!reply.id || reply.deleteLoading) return;
    reply.deleteLoading = true;

    const res = await apis.commentApi().deleteReply(reply.id, activeScopeKey.value);
    const d = res.data;
    if (d.error == 1) return;

    if (comment.previewReplies) {
      comment.previewReplies = comment.previewReplies.filter((r) => r.id !== reply.id);
    }
    if (comment.paginatedReplies) {
      comment.paginatedReplies = comment.paginatedReplies.filter((r) => r.id !== reply.id);
    }
    comment.replyCount = Math.max(0, (comment.replyCount || 1) - 1);
    comment.replyTotalPages = Math.ceil(comment.replyCount / 10);

    notice.success(t("basic.tips.comment.delete.ok"));
  } catch (e) {
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    reply.deleteLoading = false;
  }
};

/**
 * 点赞或取消点赞处理（支持评论与回复）
 */
const onToggleLike = async (item: any, targetType: "comment" | "reply") => {
  if (!authStore.isLogin) {
    notice.warning(t("comment.loginRequired"));
    return;
  }
  if (item.likeLoading) return;
  item.likeLoading = true;

  const originalIsLiked = Boolean(item.isLiked);
  const originalLikeCount = Number(item.likeCount || 0);

  item.isLiked = !originalIsLiked;
  item.likeCount = originalIsLiked ? Math.max(0, originalLikeCount - 1) : originalLikeCount + 1;

  try {
    const res = await likeStore.toggleLike(authStore.user?.userId || "", targetType, item.id);
    item.isLiked = res;
  } catch (e: any) {
    item.isLiked = originalIsLiked;
    item.likeCount = originalLikeCount;
    handleApiError(e, notice, t, {component: "CommentWidget"});
  } finally {
    item.likeLoading = false;
  }
};

/**
 * 处理验证码数据
 */
const onCaptchaData = (data: any) => {
  captcha.value = data;
};

/**
 * 获取验证码响应凭证
 */
const getCaptchaResponse = () => (captcha.value as any).response;

defineExpose({
  getCaptchaResponse,
  onCaptchaData,
});

defineOptions({
  name: "CommentWidget"
});
</script>

<template>
  <div class="comment-widget-wrapper" ref="commentWidgetWrapperRef">
    <!-- 主评论发布区 S -->
    <div class="mb-5" v-if="authStore.isLogin">
      <v-row>
        <v-col>
          <Textarea
              v-model="content"
              :disabled="!authStore.isLogin"
              :fullscreen="false"
              :maxlength="commentMaxLength"
              :min-height="'60px'"
              :max-height="'100px'"
              :toolbar="effectiveCommentToolbar"
              :placeholder="!authStore.isLogin ? t('comment.loginRequired') : activePlaceholder"
              @focused="onCommentFocused"
              @blur="onCommentBlur"></Textarea>
        </v-col>
        <v-col cols="auto" class="mb-2 d-flex align-end pt-13">
          <v-btn
              size="75"
              class="bg-amber text-black h-100"
              :max-width="150"
              block
              :loading="commentPushLoading"
              :disabled="!authStore.isLogin || (!content || !isCaptchaValid)"
              @click="onPushComment">
            {{ t('basic.button.submit') }}
          </v-btn>
        </v-col>
      </v-row>

      <v-row no-gutters v-if="authStore.isLogin">
        <v-col cols="auto">
          <Captcha @getCaptchaData="onCaptchaData" class="captcha" ref="captchaRef"></Captcha>
        </v-col>
        <v-spacer></v-spacer>
      </v-row>
    </div>
    <v-alert v-else class="mb-5 bg-surface" variant="text">
      {{ t('comment.loginRequired') }}
      <template v-slot:append>
        <router-link :to="`/account/signin?backUrl=${route.path}`">
          <v-btn>{{ t('signin.title') }}</v-btn>
        </router-link>
      </template>
    </v-alert>
    <!-- 主评论发布区 E -->

    <!-- 评论筛选与统计头部 S -->
    <AffixContainerView :offset-top="60">
      <v-card class="comment-header d-flex align-center justify-space-between px-3 py-2 flex-wrap ga-2">
        <div class="d-flex align-center ga-2">
          <span class="text-subtitle-1 font-weight-bold">{{ t('comment.title') }}</span>
          <v-chip size="small" variant="tonal" color="amber">{{ commentTotal || commentListData.length }}</v-chip>
        </div>

        <div style="min-width: 120px; max-width: 140px;">
          <v-select
              v-model="currentSort"
              :items="sortOptions"
              item-title="label"
              item-value="value"
              density="compact"
              variant="outlined"
              hide-details
              color="amber"
              @update:model-value="onSortChange"></v-select>
        </div>
      </v-card>
    </AffixContainerView>
    <!-- 评论筛选与统计头部 E -->

    <!-- 评论时间轴 S -->
    <div class="comment-widget">
      <v-progress-linear v-if="commentLoading" indeterminate color="amber" class="mb-4 rounded"></v-progress-linear>
      <v-timeline
          align="start"
          density="compact"
          side="end"
          v-if="commentListData && commentListData.length > 0">
        <v-timeline-item
            dot-color="orange"
            class="w-100"
            min-width="100%"
            fill-dot
            v-for="(i, index) in commentListData"
            :key="index">
          <template v-slot:icon>
            <v-icon icon="mdi-message"></v-icon>
          </template>

          <template v-slot:default>
            <div class="comment-card-item" :data-comment-id="i.id" :class="{'comment-card-item--highlight': highlightCommentId === String(i.id)}">
              <v-row class="mb-2" no-gutters align="center">
                <v-col>
                  <div class="text-h6 d-flex align-center ga-2">
                    <UserAvatar :src="i.userAvatar" :size="45" class="rounded-lg"></UserAvatar>
                    <AccountCardWidget :id="i.userId">{{ (i as any).alternativeName || i.username }}</AccountCardWidget>
                    <v-chip v-if="authStore.user?.userId == i.userId" size="x-small" color="amber" variant="tonal">
                      {{ t('comment.me') }}
                    </v-chip>
                  </div>
                </v-col>
                <v-col cols="auto" class="d-flex align-center ga-2" v-if="i.createdTime">
                  <TimeView :time="i.createdTime" relative></TimeView>
                </v-col>
              </v-row>

              <v-chip
                  v-if="Number(i.reviewStatus) === 1 || Number(i.reviewStatus) === 2"
                  size="x-small"
                  :color="Number(i.reviewStatus) === 1 ? 'amber' : 'red'"
                  variant="tonal"
                  class="mb-2">
                {{ Number(i.reviewStatus) === 1 ? t('basic.review.pendingTitle') : t('basic.review.rejectedTitle') }}
              </v-chip>

              <v-card variant="text" class="px-0 pb-2" :class="[i.isEdit ? 'mt-3' : '']">
                <Textarea
                    :model-value="i.content"
                    :min-height="'auto'"
                    :placeholder="activePlaceholder"
                    :toolbar="effectiveCommentToolbar"
                    :readonly="true"
                    v-if="!i.isEdit"></Textarea>
                <div v-else>
                  <Textarea
                      v-model="i.editContent"
                      :min-height="'auto'"
                      :maxlength="commentMaxLength"
                      :placeholder="activePlaceholder"
                      :fullscreen="false"
                      :toolbar="effectiveCommentToolbar"
                      :readonly="false"></Textarea>
                  <div class="d-flex justify-end ga-2 mt-2">
                    <v-btn size="small" variant="text" @click="i.isEdit = false">{{ t('basic.button.cancel') }}</v-btn>
                    <v-btn size="small" color="amber" class="text-black" :loading="i.loading" @click="onEditComment(i)">
                      {{ t('basic.button.save') }}
                    </v-btn>
                  </div>
                </div>
              </v-card>

              <!-- 评论操作栏 S -->
              <div class="d-flex align-center justify-space-between flex-wrap ga-2 mt-2">
                <div class="d-flex align-center ga-1">
                  <v-btn
                      size="small"
                      variant="flat"
                      :class="i.isLiked ? 'text-red font-weight-bold' : 'text-medium-emphasis'"
                      :prepend-icon="i.isLiked ? 'mdi-heart' : 'mdi-heart-outline'"
                      :loading="i.likeLoading"
                      @click="onToggleLike(i, 'comment')">
                    {{ i.likeCount || 0 }}
                  </v-btn>

                  <v-btn
                      size="small"
                      variant="tonal"
                      color="amber"
                      @click="onToggleReplyInput(i)">
                    {{ t('comment.reply') }}
                  </v-btn>

                  <v-btn
                      size="small"
                      variant="text"
                      color="medium-emphasis"
                      prepend-icon="mdi-share-variant-outline"
                      @click="onShareComment(i)">
                    {{ t('comment.share') }}
                  </v-btn>

                  <div
                      v-if="authStore.isLogin && authStore.user?.userId == i.userId && !i.isEdit"
                      class="comment-hover-actions d-flex align-center ga-1">
                    <v-btn
                        size="small"
                        variant="text"
                        prepend-icon="mdi-pencil-outline"
                        @click="i.isEdit = true; i.editContent = i.content">
                      {{ t('basic.button.edit') }}
                    </v-btn>

                    <v-btn
                        size="small"
                        variant="text"
                        color="red"
                        prepend-icon="mdi-delete-outline"
                        :loading="i.deleteLoading"
                        :title="t('basic.delete')"
                        @click="onDeleteComment(i)">
                      {{ t('basic.button.delete') }}
                    </v-btn>
                  </div>
                </div>
              </div>
              <!-- 评论操作栏 E -->

              <!-- 嵌套回复输入框 S -->
              <v-card v-if="i.showReplyInput" class="mt-3 pa-2 bg-grey-darken-4 rounded" border>
                <Textarea
                    v-model="i.replyContent"
                    :placeholder="`${t('comment.reply')} @${(i as any).alternativeName || i.username} ${t('comment.replyPlaceholder')}`"
                    :min-height="'60px'"
                    :maxlength="replyMaxLength"
                    :fullscreen="false"
                    :toolbar="effectiveReplyToolbar"></Textarea>
                <div class="d-flex justify-end ga-2 mt-2">
                  <v-btn size="small" variant="text" @click="i.showReplyInput = false">
                    {{ t('basic.button.cancel') }}
                  </v-btn>
                  <v-btn
                      size="small"
                      color="amber"
                      class="text-black"
                      :loading="i.replyPushLoading"
                      :disabled="!i.replyContent"
                      @click="onPushReply(i)">
                    {{ t('basic.button.submit') }}
                  </v-btn>
                </div>
              </v-card>
              <!-- 嵌套回复输入框 E -->

              <!-- 嵌套回复展示列表 S -->
              <v-list
                  v-if="i.replyCount && i.replyCount > 0 && (((i.isExpandedAll ? i.paginatedReplies : i.previewReplies)?.length || 0) > 0 || i.repliesLoading)"
                  class="replies-wrapper bg-transparent"
                  density="comfortable">
                <v-progress-linear v-if="i.repliesLoading" indeterminate color="amber" height="2" class="mb-2"></v-progress-linear>

                <template v-for="(reply, rIndex) in (i.isExpandedAll ? (i.paginatedReplies || []) : (i.previewReplies || []))" :key="reply.id || rIndex">
                  <v-list-item class="reply-item py-3 px-2" :ripple="false" :data-reply-id="reply.id" :class="{'reply-item--highlight': highlightReplyId === String(reply.id)}">
                    <template #prepend>
                      <UserAvatar :src="reply.userAvatar" :size="45" class="mt-1 mr-3 rounded-lg"></UserAvatar>
                    </template>

                    <template #title>
                      <div class="d-flex align-center justify-space-between mb-1">
                        <div class="text-subtitle-2 font-weight-bold d-flex align-center ga-2">
                          <AccountCardWidget :id="reply.userId">{{ (reply as any).alternativeName || reply.username }}</AccountCardWidget>
                          <v-chip v-if="authStore.user?.userId == reply.userId" size="x-small" color="amber" variant="tonal">
                            {{ t('comment.me') }}
                          </v-chip>
                        </div>
                        <div class="text-caption text-medium-emphasis">
                          <TimeView v-if="reply.createdTime" :time="reply.createdTime" relative></TimeView>
                        </div>
                      </div>
                    </template>

                    <template #default>
                      <div class="reply-content">
                        <Textarea
                            v-if="!reply.isEdit"
                            :model-value="reply.content"
                            :readonly="true"
                            :min-height="'40px'"
                            :toolbar="[]"></Textarea>
                        <div v-else class="mt-1">
                          <Textarea
                              v-model="reply.editContent"
                              :min-height="'60px'"
                              :maxlength="replyMaxLength"
                              :fullscreen="false"
                              :toolbar="effectiveReplyToolbar"></Textarea>
                          <div class="d-flex justify-end ga-2 mt-1">
                            <v-btn size="small" variant="text" @click="reply.isEdit = false">
                              {{ t('basic.button.cancel') }}
                            </v-btn>
                            <v-btn
                                size="small"
                                color="amber"
                                class="text-black"
                                :loading="reply.loading"
                                :disabled="!reply.editContent"
                                @click="onEditReply(reply)">
                              {{ t('basic.button.save') }}
                            </v-btn>
                          </div>
                        </div>
                      </div>

                      <div class="d-flex align-center justify-space-between mt-2">
                        <div class="d-flex align-center ga-1">
                          <v-btn
                              size="small"
                              variant="tonal"
                              :class="reply.isLiked ? 'text-red font-weight-bold' : 'text-medium-emphasis'"
                              :prepend-icon="reply.isLiked ? 'mdi-heart' : 'mdi-heart-outline'"
                              :loading="reply.likeLoading"
                              @click="onToggleLike(reply, 'reply')">
                            {{ reply.likeCount || 0 }}
                          </v-btn>

                          <v-btn
                              size="small"
                              variant="text"
                              color="medium-emphasis"
                              prepend-icon="mdi-share-variant-outline"
                              @click="onShareReply(i, reply)">
                            {{ t('comment.share') }}
                          </v-btn>

                          <div
                              v-if="authStore.isLogin && authStore.user?.userId == reply.userId && !reply.isEdit"
                              class="reply-hover-actions d-flex align-center ga-1">
                            <v-btn
                                size="small"
                                variant="text"
                                prepend-icon="mdi-pencil-outline"
                                @click="reply.isEdit = true; reply.editContent = reply.content">
                              {{ t('basic.button.edit') }}
                            </v-btn>
                            <v-btn
                                size="small"
                                variant="text"
                                color="red"
                                prepend-icon="mdi-delete-outline"
                                :loading="reply.deleteLoading"
                                @click="onDeleteReply(i, reply)">
                              {{ t('basic.button.delete') }}
                            </v-btn>
                          </div>
                        </div>
                      </div>
                    </template>
                  </v-list-item>

                  <v-divider
                      v-if="rIndex < (i.isExpandedAll ? (i.paginatedReplies || []) : (i.previewReplies || [])).length - 1"
                      class="opacity-10 ml-16"></v-divider>
                </template>

                <v-list-item v-if="!i.isExpandedAll && i.replyCount > 3" class="d-flex align-center pt-1 pb-1 px-2">
                  <v-btn
                      size="small"
                      variant="text"
                      color="amber"
                      density="compact"
                      class="font-weight-medium px-1 text-caption"
                      prepend-icon="mdi-chevron-down"
                      :loading="i.repliesLoading"
                      @click="onExpandAllReplies(i)">
                    {{ t('comment.expandAllReplies', {count: i.replyCount}) }}
                  </v-btn>
                </v-list-item>

                <v-list-item v-else-if="i.isExpandedAll" class="px-2 pt-2 border-t-sm border-opacity-10 mt-1">
                  <div class="d-flex align-center justify-space-between flex-wrap ga-2 w-100 pb-1">
                    <v-pagination
                        v-if="i.replyTotalPages && i.replyTotalPages > 1"
                        v-model="i.replyPage"
                        :length="i.replyTotalPages"
                        density="compact"
                        size="small"
                        total-visible="5"
                        @update:model-value="onReplyPageChange(i)"></v-pagination>
                    <v-spacer v-else></v-spacer>
                    <v-btn
                        size="small"
                        variant="text"
                        color="medium-emphasis"
                        density="compact"
                        class="text-caption px-1"
                        prepend-icon="mdi-chevron-up"
                        @click="onCollapseAllReplies(i)">
                      {{ t('comment.collapseReplies') }}
                    </v-btn>
                  </div>
                </v-list-item>
              </v-list>
              <!-- 嵌套回复展示列表 E -->
            </div>
          </template>
        </v-timeline-item>
      </v-timeline>
      <div v-if="commentTotalPages > 1" class="d-flex justify-center mt-4 mb-4">
        <v-pagination
            v-model="commentPage"
            :length="commentTotalPages"
            density="compact"
            size="small"
            total-visible="5"
            @update:model-value="onCommentPageChange"></v-pagination>
      </div>
      <template v-else-if="!commentLoading">
        <div class="pt-10 pb-10">
          <EmptyView :title="t('comment.noComments')" :description="t('comment.beFirst')"></EmptyView>
        </div>
      </template>
    </div>
    <!-- 评论时间轴 E -->
  </div>
</template>

<style scoped lang="less">
.replies-wrapper {
  background: rgba(255, 255, 255, 0.01);
}

.reply-item + .reply-item {
  border-top: 1px solid rgba(255, 255, 255, 0.03);
}

.comment-hover-actions,
.reply-hover-actions {
  opacity: 0;
  transition: opacity 0.2s ease-in-out;
}

.comment-card-item:hover .comment-hover-actions,
.reply-item:hover .reply-hover-actions {
  opacity: 1;
}

.comment-card-item--highlight,
.reply-item--highlight {
  background: rgba(255, 193, 7, 0.08);
  box-shadow: 0 0 0 1px rgba(255, 193, 7, 0.45);
  border-radius: 8px;
  transition: background-color 0.3s ease, box-shadow 0.3s ease;
}

@media (hover: none), (pointer: coarse), (max-width: 768px) {
  .comment-hover-actions,
  .reply-hover-actions {
    opacity: 1 !important;
  }
}

:deep(.v-timeline-item:last-child .v-timeline-divider__after) {
  display: none !important;
}
</style>
