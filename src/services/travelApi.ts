import type { TravelChatRequest, TravelChatResponse } from '../types/travel';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isKnowledgeSource(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.source === 'string' &&
    typeof value.score === 'number' &&
    typeof value.content === 'string'
  );
}

function isTravelChatResponse(value: unknown): value is TravelChatResponse {
  if (!isRecord(value)) {
    return false;
  }

  const agentTypes = ['ITINERARY', 'FOOD', 'BUDGET', 'GENERAL'];
  return (
    typeof value.sessionId === 'string' &&
    typeof value.routedAgent === 'string' &&
    agentTypes.includes(value.routedAgent) &&
    typeof value.routeReason === 'string' &&
    typeof value.answer === 'string' &&
    typeof value.notice === 'string' &&
    Array.isArray(value.knowledgeSources) &&
    value.knowledgeSources.every(isKnowledgeSource)
  );
}

function readErrorMessage(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    const candidates = [payload.message, payload.error, payload.detail];
    const message = candidates.find(
      (candidate): candidate is string =>
        typeof candidate === 'string' && candidate.trim().length > 0
    );
    if (message) {
      return message;
    }
  }

  return `后端请求失败（HTTP ${status}），请稍后重试。`;
}

export async function sendTravelChat(
  request: TravelChatRequest
): Promise<TravelChatResponse> {
  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}/travel/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });
  } catch {
    throw new Error('无法连接后端服务，请确认 Spring Boot 已启动且 API 代理配置正确。');
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(readErrorMessage(payload, response.status));
  }

  if (!isTravelChatResponse(payload)) {
    throw new Error('后端返回的数据格式无法识别，请检查服务版本。');
  }

  return payload;
}
