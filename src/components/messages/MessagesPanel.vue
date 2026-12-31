<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {useRoute} from "vue-router";
import {useDisplay} from "vuetify/framework";

import {useMessagesUnreadStore} from "~/stores/messagesUnreadStore";
import {useAuthStore} from "~/stores/userAccountStore";

import {storage} from "@/assets/sripts";
import {useMessagesApi} from "@/assets/sripts/api/messages_service";
import {usePageHotkeys} from "@/assets/sripts/page_hotkeys";
import {type Conversation, type MessageItem} from "@/assets/types/Message";

import AffixContainerView from "@/components/AffixContainerView.vue";
import VerticalScrollList from "@/components/VerticalScrollList.vue";

const props = withDefaults(defineProps<{
    // 嵌入固定高度容器（如侧边抽屉）时由内部自行滚动；路由整页时保持原吸顶布局
    embedded?: boolean
    // 当前是否处于可见状态，抽屉关闭时不响应快捷键
    active?: boolean
}>(), {
    embedded: false,
    active: true
});

const {t} = useI18n();
const auth = useAuthStore();
const unreadStore = useMessagesUnreadStore();
const route = useRoute();
const api = useMessagesApi();
const {height} = useDisplay()

const filterTab = ref<'all' | 'user' | 'system'>('all');
const conversations = ref<Conversation[]>([]);
const activeConv = ref<Conversation | null>(null);
const pendingPeerId = ref<string | null>(null); // 还没有会话但准备发消息的对象
const pendingPeerName = ref<string | null>(null); // pendingPeerId 对应的显示名
const messages = ref<MessageItem[]>([]);
const input = ref('');
const sending = ref(false);
const loading = ref(false);
const loadingHistory = ref(false);
const hasMoreMessages = ref(false); // 是否还有更早的消息可以加载
const totalMessages = ref(0);
const bottomEl = ref<HTMLElement | null>(null);
const scrollEl = ref<HTMLElement | null>(null);
const confirmDelete = ref<Conversation | null>(null); // 待删除的会话

const myId = computed(() => String(auth.user?.userId || ''));
const isSystemConv = computed(() => activeConv.value?.type === 'system');
const canSendMessage = computed(() => activeConv.value && !isSystemConv.value || !!pendingPeerId.value);

const displayedConvs = computed(() => {
  if (filterTab.value === 'all') return conversations.value;
  return conversations.value.filter(c => filterTab.value === 'user' ? c.type === 'user' : c.type === 'system');
});

const totalUnread = computed(() =>
    displayedConvs.value.reduce((s, c) => s + (c.unreadCount || 0), 0)
);

const notifyIconMap: Record<string, string> = {
    reply: 'mdi-reply',
    like: 'mdi-heart',
    warn: 'mdi-alert',
    info: 'mdi-information',
};

// 页面可见时的轮询间隔，后台标签页会暂停请求
const POLL_INTERVAL = 15_000;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollInflight = false;
// 本地缓存 messages — key 按会话 uuid 区分
const LS_MSGS_PREFIX = 'gp:msgs:';
const LS_MAX_MSGS_PER_CONV = 200; // 本地最多存 200 条

watch(filterTab, () => loadConversations());

onMounted(async () => {
  await loadConversations();
  const peerId = route.query.peerId as string;
  if (peerId) {
    await openOrCreateUserConv(peerId);
  }
  startPolling();
});

onBeforeUnmount(() => {
  stopPolling();
});

const scrollToBottom = async () => {
  await nextTick();
  if (bottomEl.value) bottomEl.value.scrollIntoView({behavior: 'smooth'});
};

const cacheMessagesLocal = (convUuid: string, msgs: MessageItem[]) => {
  try {
    const key = LS_MSGS_PREFIX + convUuid;
    // 合并已有缓存，去重
    const existing = loadMessagesLocal(convUuid);
    const merged = [...existing];
    for (const m of msgs) {
      if (!merged.find(x => Number(x.id) === Number(m.id))) merged.push(m);
    }
    merged.sort((a, b) => Number(a.id) - Number(b.id));
    // 只保留最新的 LS_MAX 条
    storage.local.set(key, merged.slice(-LS_MAX_MSGS_PER_CONV));
  } catch {
  }
};

const loadMessagesLocal = (convUuid: string): MessageItem[] => {
  try {
    const res = storage.local.get(LS_MSGS_PREFIX + convUuid);
    if (res.code !== 0 || !Array.isArray(res.data?.value)) return [];
    return res.data.value as MessageItem[];
  } catch {
    return [];
  }
};

const loadConversations = async () => {
  loading.value = true;
  try {
    const rows = await api.getConversations();
    conversations.value = rows;
    // 与未读状态机对账（全部会话维度，不受 filterTab 影响）
    unreadStore.setUnread(rows.reduce((s, c) => s + (c.unreadCount || 0), 0));
  } finally {
    loading.value = false;
  }
};

const markAllRead = async () => {
  if (totalUnread.value === 0) return;
  await api.markAllRead();
  conversations.value.forEach(c => c.unreadCount = 0);
  unreadStore.reset();
};

const doDeleteConv = async () => {
  const c = confirmDelete.value;
  if (!c) return;
  await api.deleteConversation(c.uuid);
  unreadStore.subtract(c.unreadCount || 0);
  conversations.value = conversations.value.filter(x => x.uuid !== c.uuid);
  if (activeConv.value?.uuid === c.uuid) {
    activeConv.value = null;
    messages.value = [];
    pendingPeerId.value = null;
  }
  confirmDelete.value = null;
};

const onTogglePin = async (conv: Conversation) => {
  await api.togglePin(conv.uuid, !conv.pinned);
  conv.pinned = conv.pinned ? 0 : 1;
  // 重排
  conversations.value.sort((a, b) => {
    if ((b.pinned || 0) !== (a.pinned || 0)) return (b.pinned || 0) - (a.pinned || 0);
    return new Date(b.lastTime).getTime() - new Date(a.lastTime).getTime();
  });
};

const deleteDialog = computed({
  get: () => !!confirmDelete.value,
  set: (v: boolean) => {
    if (!v) confirmDelete.value = null;
  }
});

const openConversation = async (conv: Conversation) => {
  if (!conv?.uuid) return;
  pendingPeerId.value = null;
  loadingHistory.value = false;
  activeConv.value = conv;
  await api.markRead(conv.uuid);
  unreadStore.subtract(conv.unreadCount || 0);
  conv.unreadCount = 0;

  // 先展示本地缓存（秒开体验），同时从服务器拉最新
  const localMsgs = loadMessagesLocal(conv.uuid);
  messages.value = localMsgs;

  const data = await api.getConversation(conv.uuid, {limit: 50});
  if (data) {
    messages.value = data.messages;
    totalMessages.value = data.total;
    // 判断是否还有更早的消息 — 服务器返回的条数 < total 就说明有更多
    hasMoreMessages.value = data.messages.length < data.total;
    cacheMessagesLocal(conv.uuid, data.messages);
  }
};

// 加载更早的历史消息（往上翻页）
const loadMoreHistory = async () => {
  if (!activeConv.value || !hasMoreMessages.value || loadingHistory.value) return;
  loadingHistory.value = true;
  // 保存当前滚动位置 + 消息数，加载后恢复
  const prevHeight = scrollEl.value?.scrollHeight || 0;
  const prevMsgCount = messages.value.length;

  try {
    // 用最老一条消息的 id 作为 beforeId
    const oldestId = messages.value[0]?.id;
    const data = await api.getConversation(activeConv.value.uuid, {
      beforeId: oldestId,
      limit: 50,
    });
    if (data && data.messages.length) {
      messages.value = [...data.messages, ...messages.value];
      // 判断还有没有更多
      hasMoreMessages.value = messages.value.length < (data.total || totalMessages.value);
      cacheMessagesLocal(activeConv.value.uuid, data.messages);

      // 恢复滚动位置
      await nextTick();
      if (scrollEl.value) {
        const newHeight = scrollEl.value.scrollHeight;
        scrollEl.value.scrollTop = newHeight - prevHeight;
      }
    } else {
      hasMoreMessages.value = false;
    }
  } finally {
    loadingHistory.value = false;
  }
};

/**
 * 根据 peerId 查找用户会话（从 /space/{id}?peerId=xxx 跳转过来）
 **/
const openOrCreateUserConv = async (peerId: string) => {
  const [a, b] = [myId.value, peerId].sort();
  let conv = conversations.value.find(c => c.type === 'user' && c.userId === a && c.peerId === b && c.valid === 1);
  if (!conv) {
    await loadConversations();
    conv = conversations.value.find(c => c.type === 'user' && c.userId === a && c.peerId === b && c.valid === 1);
  }
  filterTab.value = 'user';
  if (conv) {
    await openConversation(conv);
    pendingPeerId.value = null;
    pendingPeerName.value = null;
  } else {
    // 还没有会话 → 记住 peerId + 拉对方显示名
    activeConv.value = null;
    messages.value = [];
    pendingPeerId.value = peerId;
    pendingPeerName.value = null;
    // 通过公共 user/info 接口获取用户名（避免走带 token 的 fetch，且统一走 vite 代理）
    const info = await api.getUserInfo(peerId);
    pendingPeerName.value = info?.alternativeName || info?.username || null;
    console.log('[MessagesPanel] pendingPeerId=', peerId, 'name=', pendingPeerName.value);
  }
};

const sendMessage = async () => {
  const content = input.value.trim();
  if (!content || sending.value) return;
  if (!activeConv.value && !pendingPeerId.value) return;
  sending.value = true;
  try {
    let peerId: string;
    if (activeConv.value) {
      if (isSystemConv.value) return;
      const conv = activeConv.value;
      peerId = String(conv.userId) === myId.value ? conv.peerId : conv.userId;
    } else {
      peerId = pendingPeerId.value!;
    }
    const data = await api.sendMessage(peerId, content);
    if (data?.message) {
      input.value = '';
      if (data.conversation) {
        // 后端自动创建了会话 → 绑定 + 拉完整消息列表
        const existing = conversations.value.find(c => c.uuid === data.conversation.uuid);
        if (!existing) conversations.value.unshift(data.conversation);
        activeConv.value = data.conversation;
        pendingPeerId.value = null;
        // 新建 conv → 后端返回里 conv.peerName 可能还是创建者视角的名字 → reload 一次
        await loadConversations();
        const reloaded = conversations.value.find(c => c.uuid === data.conversation.uuid);
        if (reloaded) activeConv.value = reloaded;
        // 拉这条 conv 的完整消息列表（新建 conv 后端返回的 data.conversation 没 messages）
        const detail = await api.getConversation(data.conversation.uuid, {limit: 50});
        if (detail) {
          messages.value = detail.messages;
          totalMessages.value = detail.total;
          hasMoreMessages.value = detail.messages.length < detail.total;
          cacheMessagesLocal(data.conversation.uuid, detail.messages);
        }
      } else if (activeConv.value) {
        // 已有会话 → 直接 push 新消息 + 更新本地缓存
        messages.value.push(data.message);
        cacheMessagesLocal(activeConv.value.uuid, [data.message]);
        activeConv.value.lastMessage = content;
        activeConv.value.lastTime = new Date().toISOString();
      }
    }
  } finally {
    sending.value = false;
  }
};

/**
 * 执行一次短轮询：同步会话列表与未读数，并把打开会话的新消息追加进来
 */
const runPollTick = async () => {
  if (pollInflight || document.hidden) return;
  pollInflight = true;
  try {
    const convId = activeConv.value?.uuid;
    const lastId = convId ? messages.value[messages.value.length - 1]?.id : undefined;
    const data = await api.pollMessages(convId && lastId ? {conversationId: convId, afterMessageId: lastId} : {});
    if (!data) return;

    // 会话列表以服务端为准整体替换，同时同步当前打开会话的引用
    conversations.value = data.conversations;
    const freshActive = convId ? data.conversations.find(c => c.uuid === convId) : null;
    if (freshActive && activeConv.value) {
      activeConv.value = freshActive;
      // 会话正打开着就算在读，未读数乐观置零，避免与 markRead 竞态时闪一下旧角标
      freshActive.unreadCount = 0;
    }

    // 打开中的会话来了新消息：去重追加、落本地缓存并自动标记已读
    if (freshActive && data.messages.length) {
      const existingIds = new Set(messages.value.map(m => Number(m.id)));
      const fresh = data.messages.filter(m => !existingIds.has(Number(m.id)));
      if (fresh.length) {
        messages.value.push(...fresh);
        cacheMessagesLocal(freshActive.uuid, fresh);
        await api.markRead(freshActive.uuid);
        freshActive.unreadCount = 0;
      }
    }

    // 未读角标按各会话未读数求和，与 loadConversations 的对账口径一致
    unreadStore.setUnread(data.conversations.reduce((s, c) => s + (c.unreadCount || 0), 0));
  } finally {
    pollInflight = false;
  }
};

/**
 * 标签页回到前台时立刻补拉一次，避免等待下一个轮询周期
 */
const onVisibilityChange = () => {
  if (!document.hidden) void runPollTick();
};

/**
 * 启动页面可见期间的定时轮询
 */
const startPolling = () => {
  stopPolling();
  pollTimer = setInterval(runPollTick, POLL_INTERVAL);
  document.addEventListener('visibilitychange', onVisibilityChange);
};

/**
 * 停止轮询并移除可见性监听
 */
const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  document.removeEventListener('visibilitychange', onVisibilityChange);
};

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
};

// 消息分类标签顺序，供快捷键循环切换
const filterTabs = ['all', 'user', 'system'] as const

/**
 * 切换到上一个消息分类
 */
const onPrevTab = () => {
  const index = filterTabs.indexOf(filterTab.value)
  filterTab.value = filterTabs[(index - 1 + filterTabs.length) % filterTabs.length]
}

/**
 * 切换到下一个消息分类
 */
const onNextTab = () => {
  const index = filterTabs.indexOf(filterTab.value)
  filterTab.value = filterTabs[(index + 1) % filterTabs.length]
}

usePageHotkeys({
  messagesMarkAllRead: markAllRead,
  messagesPrevTab: onPrevTab,
  messagesNextTab: onNextTab,
}, {
  active: () => props.active,
})

defineOptions({
  name: 'MessagesPanel'
});
</script>

<template>
  <v-row class="messages-panel h-100" :class="{'messages-panel--embedded': embedded}">
    <!-- 分类 S  -->
    <v-col cols="12" sm="12" lg="3"
           class="d-flex flex-column h-lg-100 h-xl-100 h-xxl-100"
           :class="{'h-100': embedded}">
      <v-list nav class="bg-transparent position-relative overflow-auto h-100">
        <div class="ga-2">
          <div class="d-flex gap-1 ga-2 flex-wrap">
            <template v-if="totalUnread > 0">
              <v-btn
                  size="small" variant="tonal" density="compact"
                  color="amber" @click="markAllRead">
                <v-icon icon="mdi-check-all" size="14" class="mr-1"></v-icon>
                {{ t('account.messages.markAllRead') }}
              </v-btn>

              <v-divider vertical></v-divider>
            </template>
            <v-btn
                size="small" variant="tonal" density="compact"
                :color="filterTab === 'all' ? 'amber' : undefined"
                @click="filterTab = 'all'">
              {{ t('account.messages.tabAll') }}
            </v-btn>
            <v-btn
                size="small" variant="tonal" density="compact"
                :color="filterTab === 'user' ? 'amber' : undefined"
                @click="filterTab = 'user'">
              {{ t('account.messages.tabUser') }}
            </v-btn>
            <v-btn
                size="small" variant="tonal" density="compact"
                :color="filterTab === 'system' ? 'amber' : undefined"
                @click="filterTab = 'system'">
              {{ t('account.messages.tabSystem') }}
            </v-btn>
          </div>
        </div>

        <v-divider class="my-3"></v-divider>

        <AffixContainerView :disabled="embedded">
          <v-list-item
              nav
              rounded
              ripple
              class="pa-3 cursor-pointer border-bottom"
              v-for="conv in displayedConvs"
              :variant="activeConv?.uuid === conv.uuid ? 'tonal' : 'flat'"
              :key="conv.uuid"
              :class="{
                'bg-tr': conv.unreadCount > 0 && activeConv?.uuid !== conv.uuid
              }"
              @click="openConversation(conv)">
            <div class="d-flex justify-space-between align-center">
              <p class="font-weight-medium text-body-2 d-flex align-center gap-1 text-truncate" style="max-width: 170px;">
                <v-icon v-if="conv.pinned" size="14" color="amber">mdi-pin</v-icon>
                <v-icon v-if="conv.type === 'system'" size="16" color="grey">mdi-bell</v-icon>
                {{ conv.type === 'system' ? t('account.messages.tabSystem') : (conv.peerName || conv.peerId) }}
              </p>
              <div class="d-flex align-center gap-1" style="flex-shrink:0;" @click.stop>
                <v-chip v-if="conv.unreadCount > 0" size="x-small" color="red">{{ conv.unreadCount }}</v-chip>
                <v-btn
                    size="x-small" icon="mdi-pin-off-outline" variant="text" density="compact"
                    class="opacity-0 conv-action-btn"
                    v-if="conv.pinned"
                    @click="onTogglePin(conv)"></v-btn>
                <v-btn
                    size="x-small" icon="mdi-pin-outline" variant="text" density="compact"
                    class="opacity-0 conv-action-btn"
                    v-else
                    @click="onTogglePin(conv)"></v-btn>
                <v-btn
                    size="x-small" icon="mdi-delete-outline" variant="text" density="compact"
                    class="opacity-0 conv-action-btn"
                    @click="confirmDelete = conv"></v-btn>
              </div>
            </div>
            <div class="text-caption text-grey text-truncate mt-1">{{ conv.lastMessage }}</div>
          </v-list-item>
          <div v-if="displayedConvs.length === 0" class="text-center text-grey py-8 text-caption">
            {{ filterTab === 'user' ? t('account.messages.emptyUser') : (filterTab === 'system' ? t('account.messages.emptySystem') : t('account.messages.empty')) }}
          </div>
        </AffixContainerView>
      </v-list>
    </v-col>
    <!-- 分类 E  -->

    <!-- 窗口 S -->
    <v-col cols="12" sm="12" lg="9" :class="{'d-flex flex-column h-100': embedded}">
      <v-card variant="text" min-height="300" class="d-flex flex-column" :class="{'h-100': embedded}">
        <v-card-title>
          <div v-if="activeConv || pendingPeerId" class="d-flex align-center gap-3 mb-5">
            <v-avatar size="36" :color="isSystemConv ? 'grey' : 'amber'">
              <v-icon v-if="isSystemConv" color="white">mdi-bell</v-icon>
              <span v-else>{{ (activeConv?.peerName || pendingPeerName || pendingPeerId || '?')[0]?.toUpperCase() }}</span>
            </v-avatar>
            <div class="flex-grow-1 ml-3">
              <div class="font-weight-medium">
                {{ isSystemConv ? t('account.messages.tabSystem') : (activeConv?.peerName || pendingPeerName || `User #${activeConv?.peerId || pendingPeerId}`) }}
              </div>
              <div class="text-caption text-grey">
                {{ isSystemConv ? t('account.messages.systemHint') : t('account.messages.privateHint') }}
                <span v-if="pendingPeerId" class="text-amber">— {{ t('account.messages.firstMessageHint') }}</span>
              </div>
            </div>
          </div>
          <div v-else class="d-flex align-center justify-center flex-grow-1 text-grey">
            {{ t('account.messages.selectConv') }}
          </div>
        </v-card-title>

        <v-card-text class="flex-grow-1 overflow-y-auto">
          <VerticalScrollList :show-controls="false">
            <div v-if="activeConv || pendingPeerId" class="messages-scroll" ref="scrollEl">
            <!-- 加载以往记录（只有有会话时才显示，pendingPeerId 是新建无历史） -->
            <v-btn
                v-if="hasMoreMessages && activeConv"
                variant="text" density="compact" size="x-small"
                color="grey"
                :loading="loadingHistory"
                @click="loadMoreHistory"
                class="mb-2">
              点击加载以往记录（最多保留一个月）
            </v-btn>

            <!-- 用户对话：气泡样式 -->
            <template v-if="!isSystemConv">
              <div v-if="pendingPeerId && messages.length === 0" class="text-center text-caption text-grey py-8">
                {{ t('account.messages.firstMessageEmpty') }}
              </div>
              <div
                  v-for="m in messages"
                  :key="m.id"
                  class="d-flex mb-3"
                  :class="{'justify-end': String(m.senderId) === myId}">
                <div class="max-width-75" :class="{'text-right': String(m.senderId) === myId}">
                  <div
                      class="d-inline-block pa-2 rounded-lg"
                      :class="String(m.senderId) === myId ? 'bg-amber text-black' : 'border v'">
                    {{ m.content }}
                  </div>
                  <div class="text-caption text-grey mt-1">{{ m.createdTime }}</div>
                </div>
              </div>
            </template>

            <!-- 系统通知：扁平列表样式 -->
            <template v-else>
              <div
                  v-for="m in messages"
                  :key="m.id"
                  class="d-flex mb-3 pa-3 border rounded-lg gap-3">
                <div class="flex-grow-1 ml-3">
                  <div class="text-body-2">{{ m.content }}</div>
                  <div class="text-caption text-grey mt-1">{{ m.createdTime }}</div>
                </div>
              </div>
            </template>

            <div ref="bottomEl"></div>
          </div>
          </VerticalScrollList>
        </v-card-text>

        <AffixContainerView :affix-bottom="false"
                            :offset-bottom="0"
                            :disabled="embedded">
          <div class="px-4 py-2">
            <div v-if="(activeConv && !isSystemConv) || pendingPeerId" >
              <v-row class="align-center">
                <v-col>
                  <v-text-field
                      v-model="input"
                      maxlength="2000"
                      variant="outlined"
                      density="compact"
                      hide-details
                      :placeholder="t('account.messages.inputPlaceholder')"
                      @keydown="onKeydown"
                      rows="1"
                      type="textarea"
                      class="flex-1">
                  </v-text-field>
                </v-col>
                <v-col cols="auto">
                  <v-btn color="amber" variant="tonal" :loading="sending" @click="sendMessage">
                    {{ t('account.messages.send') }}
                  </v-btn>
                </v-col>
              </v-row>
            </div>
            <div v-else-if="activeConv && isSystemConv" class="text-center text-caption text-grey">
              {{ t('account.messages.systemInputHint') }}
            </div>
          </div>
        </AffixContainerView>
      </v-card>
    </v-col>
    <!-- 窗口 E -->

    <!-- 删除会话确认 S -->
    <v-dialog v-model="deleteDialog" max-width="360">
      <v-card>
        <v-card-title class="text-h6">{{ t('account.messages.deleteTitle') }}</v-card-title>
        <v-card-text>
          {{ t('account.messages.deleteDesc', {name: confirmDelete?.peerName || confirmDelete?.peerId}) }}
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn variant="text" @click="confirmDelete = null">{{ t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="tonal" @click="doDeleteConv">{{ t('common.confirm') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <!-- 删除会话确认 E -->
  </v-row>
</template>

<style scoped lang="less">
.messages-panel--embedded {
  margin: 0;
}
</style>
