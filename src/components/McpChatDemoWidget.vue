<script setup lang="ts">
import {computed, CSSProperties, nextTick, onBeforeUnmount, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import VerticalScrollList from "./VerticalScrollList.vue";

interface ChatToolStep {
  tool: string;
  descKey: string;
}

interface ChatTurn {
  questionKey: string;
  answerKey: string;
  steps: ChatToolStep[];
}

const props = defineProps<{
  playing: boolean;
}>();

const emit = defineEmits<{
  (e: "finished"): void;
  (e: "replay"): void;
}>();

const {t} = useI18n();

const turns = computed<ChatTurn[]>(() => [
  {
    questionKey: "portal.promo.aiConnector.demo.question1",
    answerKey: "portal.promo.aiConnector.demo.answer1",
    steps: [
      {tool: "get_state_of_war", descKey: "portal.promo.aiConnector.demo.steps.get_state_of_war"},
      {tool: "search_assemblies", descKey: "portal.promo.aiConnector.demo.steps.search_assemblies"},
      {tool: "get_assembly", descKey: "portal.promo.aiConnector.demo.steps.get_assembly"},
      {tool: "get_site_stats_overview", descKey: "portal.promo.aiConnector.demo.steps.get_site_stats_overview"},
    ],
  },
  {
    questionKey: "portal.promo.aiConnector.demo.question2",
    answerKey: "portal.promo.aiConnector.demo.answer2",
    steps: [
      {tool: "list_drops", descKey: "portal.promo.aiConnector.demo.steps.list_drops"},
      {tool: "get_drop_detail", descKey: "portal.promo.aiConnector.demo.steps.get_drop_detail"},
    ],
  },
]);

const streamRef = ref<HTMLElement | null>(null);
const questionVisible = ref([false, false]);
const thinkingVisible = ref([false, false]);
const thinkingDone = ref([false, false]);
const revealedSteps = ref([0, 0]);
const answerVisible = ref([false, false]);
const isFinished = ref(false);
const canScrollPrev = ref(false);
const canScrollNext = ref(false);

const streamMaskStyle = computed<CSSProperties>(() => {
  const topStop = canScrollPrev.value ? "transparent 0px, black 32px" : "black 0px";
  const bottomStop = canScrollNext.value ? "black calc(100% - 32px), transparent 100%" : "black 100%";
  const maskValue = `linear-gradient(to bottom, ${topStop}, ${bottomStop})`;
  return {
    maskImage: maskValue,
    WebkitMaskImage: maskValue,
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskSize: "100% 100%",
    WebkitMaskSize: "100% 100%"
  };
});

let runId = 0;

/**
 * 更新聊天记录的上下边缘渐隐状态
 */
const updateScrollState = () => {
  const el = streamRef.value;
  if (!el) return;
  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
  canScrollPrev.value = el.scrollTop > 0;
  canScrollNext.value = maxScroll > 0 && el.scrollTop < maxScroll;
};

/**
 * 滚动聊天记录到最新内容
 */
const scrollToBottom = () => {
  nextTick(() => {
    const el = streamRef.value;
    if (!el) return;
    el.scrollTo({top: el.scrollHeight, behavior: "smooth"});
    updateScrollState();
  });
};

/**
 * 重置聊天动画状态
 */
const resetState = () => {
  questionVisible.value = [false, false];
  thinkingVisible.value = [false, false];
  thinkingDone.value = [false, false];
  revealedSteps.value = [0, 0];
  answerVisible.value = [false, false];
  isFinished.value = false;
  if (streamRef.value) streamRef.value.scrollTop = 0;
  nextTick(updateScrollState);
};

/**
 * 等待指定毫秒并确认当前播放轮次仍然有效
 *
 * @param ms 等待毫秒数
 * @param id 当前播放轮次
 */
const wait = (ms: number, id: number): Promise<boolean> => new Promise((resolve) => {
  window.setTimeout(() => resolve(id === runId), ms);
});

/**
 * 播放完整的 MCP 对话演示动画
 */
const runAnimation = async () => {
  const id = ++runId;
  resetState();
  if (!props.playing) return;

  for (let turnIndex = 0; turnIndex < turns.value.length; turnIndex++) {
    if (!(await wait(turnIndex === 0 ? 350 : 900, id))) return;
    questionVisible.value[turnIndex] = true;
    scrollToBottom();

    if (!(await wait(700, id))) return;
    thinkingVisible.value[turnIndex] = true;
    scrollToBottom();

    const steps = turns.value[turnIndex].steps;
    for (let stepIndex = 0; stepIndex < steps.length; stepIndex++) {
      if (!(await wait(stepIndex === 0 ? 450 : 650, id))) return;
      revealedSteps.value[turnIndex] = stepIndex + 1;
      scrollToBottom();
    }

    if (!(await wait(450, id))) return;
    thinkingDone.value[turnIndex] = true;

    if (!(await wait(250, id))) return;
    answerVisible.value[turnIndex] = true;
    scrollToBottom();
  }

  if (!(await wait(500, id))) return;
  if (id !== runId) return;
  isFinished.value = true;
  scrollToBottom();
  emit("finished");
};

/**
 * 重新播放对话演示动画
 */
const replay = () => {
  if (!props.playing) return;
  emit("replay");
  runAnimation();
};

watch(() => props.playing, (playing) => {
  if (playing) {
    runAnimation();
  } else {
    runId += 1;
    resetState();
  }
}, {immediate: true});

onBeforeUnmount(() => {
  runId += 1;
});

defineOptions({
  name: "McpChatDemoWidget"
});
</script>

<template>
  <VerticalScrollList :is-mask="true">
    <div class="mcp-chat-demo-widget" :style="streamMaskStyle">
      <!-- MCP 对话演示列表 S -->
      <div ref="streamRef" class="mcp-chat-demo-widget-stream" @scroll="updateScrollState">
        <template v-for="(turn, turnIndex) in turns" :key="turnIndex">
          <!-- 人类提问 S -->
          <div v-if="questionVisible[turnIndex]" class="mcp-chat-demo-widget-row mcp-chat-demo-widget-row--human">
              <div class="mcp-chat-demo-widget-avatar">
              <v-icon icon="mdi-account-outline" size="24"/>
            </div>
            <div class="mcp-chat-demo-widget-row-body">
              <div class="mcp-chat-demo-widget-meta">{{ t('portal.promo.aiConnector.demo.you') }}</div>
              <div class="mcp-chat-demo-widget-bubble mcp-chat-demo-widget-bubble--human">{{ t(turn.questionKey) }}</div>
            </div>
          
          </div>
          <!-- 人类提问 E -->

          <!-- AI 思考过程 S -->
          <div v-if="thinkingVisible[turnIndex]" class="mcp-chat-demo-widget-row mcp-chat-demo-widget-row--ai">
            <div class="mcp-chat-demo-widget-avatar mcp-chat-demo-widget-avatar--ai">
              <v-icon icon="mdi-creation" size="24"/>
            </div>
            <div class="mcp-chat-demo-widget-row-body">
              <div class="mcp-chat-demo-widget-meta">{{ t('portal.promo.aiConnector.demo.ai') }}</div>
              <div class="mcp-chat-demo-widget-bubble mcp-chat-demo-widget-bubble--ai mcp-chat-demo-widget-thinking">
                <div class="mcp-chat-demo-widget-thinking-head">
                  <span v-if="!thinkingDone[turnIndex]" class="mcp-chat-demo-widget-thinking-spinner"></span>
                  <v-icon v-else icon="mdi-check" size="13" class="mcp-chat-demo-widget-thinking-check"/>
                  <span v-if="answerVisible[turnIndex]">
                    {{ t('portal.promo.aiConnector.demo.calledTools', {count: turn.steps.length}) }}
                  </span>
                  <span v-else-if="thinkingDone[turnIndex]">
                    {{ t('portal.promo.aiConnector.demo.answering') }}
                  </span>
                  <span v-else>
                    {{ t('portal.promo.aiConnector.demo.thinking') }}
                  </span>
                </div>
                <div v-if="!answerVisible[turnIndex]" class="mcp-chat-demo-widget-thinking-steps">
                  <div v-for="(step, stepIndex) in turn.steps.slice(0, revealedSteps[turnIndex])"
                      :key="step.tool"
                      class="mcp-chat-demo-widget-thinking-step">
                    <span class="mcp-chat-demo-widget-thinking-dot"></span>
                    <code class="mcp-chat-demo-widget-thinking-tool">{{ step.tool }}</code>
                    <span class="mcp-chat-demo-widget-thinking-desc">{{ t(step.descKey) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- AI 思考过程 E -->

          <!-- AI 回答 S -->
          <div v-if="answerVisible[turnIndex]" class="mcp-chat-demo-widget-row mcp-chat-demo-widget-row--ai">
            <div class="mcp-chat-demo-widget-avatar mcp-chat-demo-widget-avatar--ai">
              <v-icon icon="mdi-creation" size="24"/>
            </div>
            <div class="mcp-chat-demo-widget-row-body">
              <div class="mcp-chat-demo-widget-meta">{{ t('portal.promo.aiConnector.demo.ai') }}</div>
              <div class="mcp-chat-demo-widget-bubble mcp-chat-demo-widget-bubble--ai">{{ t(turn.answerKey) }}</div>
            </div>
          </div>
          <!-- AI 回答 E -->
        </template>

        <div v-if="isFinished" class="mcp-chat-demo-widget-replay">
          <button type="button" class="mcp-chat-demo-widget-replay-button" @click="replay">
            <v-icon icon="mdi-replay" size="16"/>
            <span>{{ t('portal.promo.aiConnector.demo.replay') }}</span>
          </button>
        </div>
      </div>
      <!-- MCP 对话演示列表 E -->
    </div>
  </VerticalScrollList>
</template>

<style scoped lang="less">
.mcp-chat-demo-widget {
  position: relative;
  width: 100%;
  max-width: 760px;
  height: 383.33px;
  margin: 0 auto;
  overflow: hidden;

  &-stream {
    display: flex;
    flex-direction: column;
    gap: 14px;
    height: 100%;
    padding: 2px 4px 2px 0;
    overflow-y: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &-row {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    animation: mcp-chat-demo-widget-row-in 0.28s ease both;

    &--human {
      flex-direction: row-reverse;

      .mcp-chat-demo-widget-row-body {
        align-items: flex-end;
      }

      .mcp-chat-demo-widget-meta {
        text-align: right;
      }
    }

    &-body {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      max-width: calc(100% - 58px);
      min-width: 0;
    }
  }

  &-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    margin-top: 24px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 50%;
    color: rgba(255, 255, 255, 0.55);

    &--ai {
      color: rgba(255, 193, 7, 0.85);
    }
  }

  &-meta {
    margin-bottom: 6px;
    font-size: 14px;
    line-height: 1.2;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.38);
  }

  &-bubble {
    --bubble-line: rgba(255, 255, 255, 0.18);
    position: relative;
    max-width: 100%;
    padding: 12px 17px;
    border: 1px solid var(--bubble-line);
    border-radius: 16px;
    background: transparent;
    color: rgba(255, 255, 255, 0.86);
    font-size: 17px;
    line-height: 1.6;
    overflow-wrap: anywhere;

    &::after {
      content: "";
      position: absolute;
      top: 16px;
      width: 11px;
      height: 11px;
      background: #000;
      transform: rotate(45deg);
    }

    &--ai::after {
      left: -5px;
      border-left: 1px solid var(--bubble-line);
      border-bottom: 1px solid var(--bubble-line);
    }

    &--human::after {
      right: -5px;
      border-top: 1px solid var(--bubble-line);
      border-right: 1px solid var(--bubble-line);
    }
  }

  &-thinking {
    --bubble-line: rgba(255, 255, 255, 0.12);
    padding: 11px 15px;
    color: rgba(255, 255, 255, 0.62);

    &-head {
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: 15px;
      line-height: 1.4;
    }

    &-spinner {
      flex-shrink: 0;
      width: 15px;
      height: 15px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-top-color: #ffc107;
      border-radius: 50%;
      animation: mcp-chat-demo-widget-spin 0.8s linear infinite;
    }

    &-check {
      color: #ffc107;
    }

    &-steps {
      display: flex;
      flex-direction: column;
      gap: 7px;
      margin-top: 11px;
      padding-top: 9px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    &-step {
      display: flex;
      align-items: baseline;
      gap: 9px;
      min-width: 0;
      font-size: 14.5px;
      line-height: 1.45;
      animation: mcp-chat-demo-widget-step-in 0.24s ease both;
    }

    &-dot {
      flex-shrink: 0;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(255, 193, 7, 0.7);
    }

    &-tool {
      flex-shrink: 0;
      color: #ffc107;
      font-family: "SF Mono", "JetBrains Mono", Consolas, monospace;
      font-size: 14px;
    }

    &-desc {
      min-width: 0;
      color: rgba(255, 255, 255, 0.42);
    }
  }

  &-replay {
    display: flex;
    justify-content: center;
    padding: 2px 0 4px;

    &-button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 18px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 999px;
      background: transparent;
      color: rgba(255, 255, 255, 0.72);
      font-size: 14px;
      line-height: 1.4;
      cursor: pointer;
      transition: border-color 0.2s ease, color 0.2s ease;

      &:hover {
        border-color: rgba(255, 193, 7, 0.55);
        color: #ffc107;
      }
    }
  }
}

@keyframes mcp-chat-demo-widget-row-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes mcp-chat-demo-widget-step-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes mcp-chat-demo-widget-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
