<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  Clock3,
  Compass,
  LoaderCircle,
  MapPin,
  MessagesSquare,
  RefreshCw,
  Route,
  Send,
  Sparkles,
  UserRound,
  Utensils,
  WalletCards
} from 'lucide-vue-next';
import KnowledgeSourceCard from './components/KnowledgeSourceCard.vue';
import MarkdownContent from './components/MarkdownContent.vue';
import { sendTravelChat } from './services/travelApi';
import type { AgentType, ChatTurn } from './types/travel';

interface AgentMeta {
  label: string;
  english: string;
  description: string;
}

interface PromptPreset {
  label: string;
  prompt: string;
}

const SESSION_STORAGE_KEY = 'agentscope.travel.sessionId';
const SESSION_PATTERN = /^[A-Za-z0-9_-]+$/;
const MAX_MESSAGE_LENGTH = 2000;
const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

const agentOrder: AgentType[] = ['ITINERARY', 'FOOD', 'BUDGET', 'GENERAL'];
const agentMeta: Record<AgentType, AgentMeta> = {
  ITINERARY: {
    label: '行程规划专家',
    english: 'ITINERARY',
    description: '路线、景点与时间安排'
  },
  FOOD: {
    label: '美食顾问',
    english: 'FOOD',
    description: '当地风味与饮食建议'
  },
  BUDGET: {
    label: '预算顾问',
    english: 'BUDGET',
    description: '交通、住宿与费用估算'
  },
  GENERAL: {
    label: '通用旅游顾问',
    english: 'GENERAL',
    description: '处理综合或未明确需求'
  }
};
const agentIcons = {
  ITINERARY: MapPin,
  FOOD: Utensils,
  BUDGET: WalletCards,
  GENERAL: Compass
};

const promptPresets: PromptPreset[] = [
  {
    label: '成都三天两夜美食',
    prompt: '我和朋友两个人去成都玩三天两夜，请介绍当地美食，并提醒饮食注意事项。'
  },
  {
    label: '安排一份舒缓行程',
    prompt: '请安排一份成都三天两夜的舒缓行程，每天不超过两个主要景点，优先地铁附近住宿。'
  },
  {
    label: '估算旅行预算',
    prompt: '两个人去成都三天两夜，住宿选择中档酒店，请估算交通、餐饮和门票预算。'
  },
  {
    label: '综合旅行建议',
    prompt: '第一次去成都，三天两夜，想兼顾行程、美食和预算，请给我一份综合建议。'
  }
];

function createSessionId(): string {
  return `travel-${Date.now().toString(36)}`;
}

function readInitialSessionId(): string {
  const savedSessionId = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (
    savedSessionId &&
    savedSessionId.length <= 100 &&
    SESSION_PATTERN.test(savedSessionId)
  ) {
    return savedSessionId;
  }
  return createSessionId();
}

const sessionId = ref(readInitialSessionId());
const draft = ref('');
const turns = ref<ChatTurn[]>([]);
const loadingTurnId = ref<string | null>(null);
const formError = ref('');
const messageStream = ref<HTMLDivElement | null>(null);
const composerInput = ref<HTMLTextAreaElement | null>(null);

const isLoading = computed(() => loadingTurnId.value !== null);
const draftLength = computed(() => draft.value.length);
const successCount = computed(
  () => turns.value.filter((turn) => turn.status === 'success').length
);
const lastResponse = computed(() => {
  for (let index = turns.value.length - 1; index >= 0; index -= 1) {
    const response = turns.value[index].response;
    if (response) {
      return response;
    }
  }
  return null;
});

const sessionError = computed(() => {
  if (!sessionId.value.trim()) {
    return '请输入会话编号。';
  }
  if (sessionId.value.length > 100) {
    return '会话编号最多 100 个字符。';
  }
  if (!SESSION_PATTERN.test(sessionId.value)) {
    return '仅支持字母、数字、下划线和短横线。';
  }
  return '';
});

const canSend = computed(
  () =>
    !isLoading.value &&
    !sessionError.value &&
    draft.value.trim().length > 0 &&
    draftLength.value <= MAX_MESSAGE_LENGTH
);

watch(
  sessionId,
  (value) => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, value);
  },
  { immediate: true }
);

watch(
  turns,
  async () => {
    await nextTick();
    scrollToLatest();
  },
  { deep: true }
);

function formatTime(value: string): string {
  return timeFormatter.format(new Date(value));
}

function scrollToLatest(): void {
  if (!messageStream.value) {
    return;
  }
  messageStream.value.scrollTo({
    top: messageStream.value.scrollHeight,
    behavior: 'smooth'
  });
}

function focusComposer(): void {
  void nextTick(() => composerInput.value?.focus());
}

function resizeComposer(event: Event): void {
  const textarea = event.target as HTMLTextAreaElement;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight, 176)}px`;
  formError.value = '';
}

function usePrompt(prompt: string): void {
  draft.value = prompt;
  formError.value = '';
  focusComposer();
}

function startNewSession(): void {
  if (isLoading.value) {
    return;
  }
  sessionId.value = createSessionId();
  turns.value = [];
  draft.value = '';
  formError.value = '';
  if (composerInput.value) {
    composerInput.value.style.height = 'auto';
  }
  focusComposer();
}

function handleComposerKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    void submitMessage();
  }
}

function submitMessage(): void {
  if (isLoading.value) {
    return;
  }
  if (sessionError.value) {
    formError.value = sessionError.value;
    return;
  }

  const question = draft.value.trim();
  if (!question) {
    formError.value = '请输入你想咨询的旅行问题。';
    return;
  }
  if (question.length > MAX_MESSAGE_LENGTH) {
    formError.value = '问题最多 2000 个字符。';
    return;
  }

  const turn = reactive<ChatTurn>({
    id: window.crypto.randomUUID(),
    question,
    status: 'loading',
    createdAt: new Date().toISOString()
  });
  turns.value.push(turn);
  draft.value = '';
  formError.value = '';
  if (composerInput.value) {
    composerInput.value.style.height = 'auto';
  }
  void runTurn(turn);
}

async function runTurn(turn: ChatTurn): Promise<void> {
  loadingTurnId.value = turn.id;
  turn.status = 'loading';
  turn.error = undefined;
  turn.response = undefined;

  try {
    const response = await sendTravelChat({
      sessionId: sessionId.value,
      message: turn.question
    });
    turn.response = response;
    turn.status = 'success';
  } catch (error) {
    turn.status = 'error';
    turn.error =
      error instanceof Error ? error.message : '请求失败，请稍后重试。';
  } finally {
    if (loadingTurnId.value === turn.id) {
      loadingTurnId.value = null;
    }
    await nextTick();
    scrollToLatest();
    focusComposer();
  }
}

function retryTurn(turn: ChatTurn): void {
  if (!isLoading.value) {
    void runTurn(turn);
  }
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="/" aria-label="旅问首页">
        <span class="brand-mark"><Compass :size="23" /></span>
        <span class="brand-name">旅问</span>
        <span class="brand-divider" />
        <span class="brand-caption">AGENTSCOPE TRAVEL DESK</span>
      </a>

      <div class="topbar-meta">
        <span class="api-badge"><span class="api-dot" />POST /api/travel/chat</span>
        <span class="tech-badge">Vue 3 · TypeScript</span>
      </div>
    </header>

    <main class="workspace">
      <aside class="briefing-panel">
        <div class="briefing-orbit" aria-hidden="true">
          <span>N</span>
          <Compass :size="112" :stroke-width="0.7" />
        </div>

        <div class="briefing-intro">
          <p class="eyebrow"><Sparkles :size="14" /> MULTI-AGENT TRAVEL STUDIO</p>
          <h1>下一站，<br /><em>问出来。</em></h1>
          <p class="intro-copy">
            一个目的地，四位专家协作。路由、检索、规划与整理，都在一次问答里完成。
          </p>
        </div>

        <section class="session-section" aria-labelledby="session-title">
          <div class="section-label">
            <span id="session-title">当前会话</span>
            <span class="saved-label"><Check :size="12" /> 本地保存</span>
          </div>
          <div class="session-control">
            <UserRound :size="17" />
            <input
              v-model="sessionId"
              aria-label="会话编号"
              aria-describedby="session-help"
              autocomplete="off"
              maxlength="100"
              spellcheck="false"
              :disabled="isLoading"
            />
            <button
              type="button"
              class="icon-button"
              title="开始新会话"
              aria-label="开始新会话"
              :disabled="isLoading"
              @click="startNewSession"
            >
              <RefreshCw :size="16" />
            </button>
          </div>
          <p id="session-help" class="field-help" :class="{ invalid: sessionError }">
            {{ sessionError || '同一编号用于保留后端会话上下文' }}
          </p>
        </section>

        <section class="prompt-section" aria-labelledby="prompt-title">
          <div class="section-label">
            <span id="prompt-title">灵感起点</span>
            <span>QUICK PROMPTS</span>
          </div>
          <div class="prompt-list">
            <button
              v-for="(preset, index) in promptPresets"
              :key="preset.label"
              type="button"
              class="prompt-button"
              @click="usePrompt(preset.prompt)"
            >
              <span class="prompt-index">0{{ index + 1 }}</span>
              <span>{{ preset.label }}</span>
              <ArrowUpRight :size="16" />
            </button>
          </div>
        </section>

        <section class="agent-section" aria-labelledby="agent-title">
          <div class="section-label">
            <span id="agent-title">专家席</span>
            <span>4 SPECIALISTS</span>
          </div>
          <div class="agent-list">
            <div v-for="type in agentOrder" :key="type" class="agent-item">
              <span class="agent-icon">
                <component :is="agentIcons[type]" :size="16" />
              </span>
              <span class="agent-copy">
                <strong>{{ agentMeta[type].label }}</strong>
                <small>{{ agentMeta[type].description }}</small>
              </span>
              <span class="agent-code">{{ agentMeta[type].english }}</span>
            </div>
          </div>
        </section>
      </aside>

      <section class="conversation-panel" aria-labelledby="conversation-title">
        <header class="conversation-header">
          <div>
            <p class="conversation-kicker">TRAVEL CONSULTATION</p>
            <h2 id="conversation-title">旅游咨询台</h2>
          </div>
          <div class="conversation-stats">
            <span><MessagesSquare :size="14" /> {{ turns.length }} 轮</span>
            <span :class="{ active: lastResponse }">
              <span class="status-dot" />
              {{ lastResponse ? agentMeta[lastResponse.routedAgent].label : '等待出发' }}
            </span>
          </div>
        </header>

        <div ref="messageStream" class="message-stream" aria-live="polite">
          <div v-if="turns.length === 0" class="empty-state">
            <div class="empty-compass">
              <span class="orbit orbit-one" />
              <span class="orbit orbit-two" />
              <Compass :size="70" :stroke-width="1" />
              <span class="compass-label">ROUTE · RETRIEVE · REASON · GUIDE</span>
            </div>
            <p class="empty-eyebrow">YOUR JOURNEY STARTS HERE</p>
            <h3>从一个想法开始。</h3>
            <p class="empty-copy">
              告诉我目的地、旅行天数和偏好，剩下的交给专家团。首次体验可以从一份成都美食问题开始。
            </p>
            <button type="button" class="empty-action" @click="usePrompt(promptPresets[0].prompt)">
              试试第一个问题 <ArrowRight :size="17" />
            </button>
          </div>

          <article
            v-for="turn in turns"
            :key="turn.id"
            class="turn"
            :class="{ 'turn-error': turn.status === 'error' }"
          >
            <div class="question-row">
              <span class="question-avatar"><UserRound :size="17" /></span>
              <div class="question-content">
                <div class="question-meta">
                  <span>你的问题</span>
                  <time :datetime="turn.createdAt">
                    <Clock3 :size="12" /> {{ formatTime(turn.createdAt) }}
                  </time>
                </div>
                <p>{{ turn.question }}</p>
              </div>
            </div>

            <div v-if="turn.status === 'loading'" class="loading-card" role="status">
              <span class="assistant-avatar"><Bot :size="20" /></span>
              <div class="loading-copy">
                <strong>专家团正在协作</strong>
                <span>路由意图 → 检索知识 → 专家回答 → 指南整理</span>
              </div>
              <LoaderCircle class="spin" :size="21" />
            </div>

            <div v-else-if="turn.status === 'error'" class="error-card" role="alert">
              <span class="error-icon"><AlertCircle :size="20" /></span>
              <div>
                <strong>这次咨询没有完成</strong>
                <p>{{ turn.error }}</p>
              </div>
              <button type="button" @click="retryTurn(turn)">
                <RefreshCw :size="14" /> 重试
              </button>
            </div>

            <div v-else-if="turn.response" class="answer-card">
              <header class="answer-header">
                <span class="assistant-avatar"><Bot :size="20" /></span>
                <div class="answer-agent">
                  <span>本次接洽专家</span>
                  <strong>{{ agentMeta[turn.response.routedAgent].label }}</strong>
                </div>
                <span class="route-chip">
                  <Route :size="14" /> {{ turn.response.routedAgent }}
                </span>
              </header>

              <div class="route-reason">
                <span>路由判断</span>
                <p>{{ turn.response.routeReason }}</p>
              </div>

              <MarkdownContent :content="turn.response.answer" />

              <div class="notice-bar">
                <AlertCircle :size="16" />
                <p>{{ turn.response.notice }}</p>
              </div>

              <section
                v-if="turn.response.knowledgeSources.length > 0"
                class="sources-section"
                aria-labelledby="`sources-${turn.id}`"
              >
                <div class="sources-heading">
                  <h3 :id="`sources-${turn.id}`">
                    <BookOpen :size="17" /> 引用详情
                  </h3>
                  <span>{{ turn.response.knowledgeSources.length }} 条知识来源</span>
                </div>
                <KnowledgeSourceCard
                  v-for="(source, index) in turn.response.knowledgeSources"
                  :key="source.id"
                  :source="source"
                  :index="index"
                />
              </section>
            </div>
          </article>
        </div>

        <div class="composer-wrap">
          <form class="composer" @submit.prevent="submitMessage">
            <div class="composer-label-row">
              <label for="travel-message">描述你的旅行</label>
              <span :class="{ 'near-limit': draftLength > 1800 }">
                {{ draftLength }} / {{ MAX_MESSAGE_LENGTH }}
              </span>
            </div>
            <textarea
              id="travel-message"
              ref="composerInput"
              v-model="draft"
              rows="3"
              maxlength="2000"
              placeholder="例如：我和朋友两个人去成都玩三天两夜，想安排一份舒缓行程，并介绍当地美食。"
              :disabled="isLoading"
              @input="resizeComposer"
              @keydown="handleComposerKeydown"
            />
            <div class="composer-footer">
              <span class="keyboard-hint">
                <kbd>⌘ / Ctrl</kbd> + <kbd>Enter</kbd> 发送
              </span>
              <button type="submit" class="send-button" :disabled="!canSend">
                <LoaderCircle v-if="isLoading" class="spin" :size="17" />
                <Send v-else :size="17" />
                <span>{{ isLoading ? '正在生成旅游指南' : '发送给专家团' }}</span>
              </button>
            </div>
          </form>
          <p v-if="formError" class="form-error" role="alert">
            <AlertCircle :size="14" /> {{ formError }}
          </p>
          <p class="composer-caption">
            <Sparkles :size="12" />
            回答由本地模型生成，知识引用与个人长期记忆保持隔离。
          </p>
        </div>
      </section>
    </main>

    <footer class="app-footer">
      <span>AGENTSCOPE JAVA 2.0.4 · TRAVEL MULTI-AGENT DEMO</span>
      <span>{{ successCount }} 次已完成咨询 · 动态运行时上下文已启用</span>
    </footer>
  </div>
</template>
