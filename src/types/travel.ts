export type AgentType = 'ITINERARY' | 'FOOD' | 'BUDGET' | 'GENERAL';

export interface TravelChatRequest {
  sessionId: string;
  message: string;
}

export interface KnowledgeSource {
  id: string;
  title: string;
  source: string;
  score: number;
  content: string;
}

export interface TravelChatResponse {
  sessionId: string;
  routedAgent: AgentType;
  routeReason: string;
  answer: string;
  notice: string;
  knowledgeSources: KnowledgeSource[];
}

export type TurnStatus = 'loading' | 'success' | 'error';

export interface ChatTurn {
  id: string;
  question: string;
  status: TurnStatus;
  createdAt: string;
  response?: TravelChatResponse;
  error?: string;
}
