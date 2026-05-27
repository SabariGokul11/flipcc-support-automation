export type Channel = 'whatsapp' | 'webchat' | 'voice' | 'email';

export type UserRole = 'user' | 'assistant' | 'system' | 'agent';

export interface Message {
  id: string;
  role: UserRole;
  content: string;
  timestamp: string;
  channel: Channel;
  sentiment?: Sentiment;
  intent?: Intent;
  entities?: Record<string, string>;
  isMutedPII?: boolean;
}

export type Sentiment = 'Happy' | 'Neutral' | 'Frustrated' | 'Angry' | 'Escalation risk';

export type Intent =
  | 'Order tracking'
  | 'Delayed delivery'
  | 'Refund request'
  | 'Return request'
  | 'Payment issue'
  | 'Product damage'
  | 'Cancellation'
  | 'Escalation'
  | 'Technical support'
  | 'Greeting'
  | 'General Inquiry';

export interface CustomerSession {
  sessionId: string;
  channel: Channel;
  customerId: string;
  customerName: string;
  phoneNumber?: string;
  email?: string;
  preferredLanguage: string;
  history: Message[];
  priority: 'Standard' | 'Silver' | 'Gold' | 'Platinum';
  previousComplaintsCount: number;
  lastPurchaseDate?: string;
  activeTicketId?: string;
  notes?: string;
}

export interface FreshdeskTicket {
  ticketId: string;
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'Pending' | 'Resolved' | 'Closed';
  category: Intent;
  sentiment: Sentiment;
  aiSummary: string;
  assignedDepartment: 'Logistics' | 'Billing & Refunds' | 'Technical Support' | 'General Support';
  createdAt: string;
}

export interface ZoomCCEscalation {
  escalationId: string;
  sessionId: string;
  customerId: string;
  customerName: string;
  channel: Channel;
  ticketId?: string;
  reason: string;
  agentQueue: 'Tier-1 Support' | 'Payments & Refunds' | 'High-Value Escalations' | 'Logistics Priority';
  detectedSentiment: Sentiment;
  conversationSummary: string;
  status: 'Queued' | 'Connected' | 'Resolved';
  assignedAgent?: string;
  timestamp: string;
}

export interface APILog {
  id: string;
  apiName: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  requestPayload?: string;
  responsePayload?: string;
  status: number;
  latencyMs: number;
  timestamp: string;
  retryCount: number;
  isFallbackTriggered: boolean;
}

export interface SystemMetrics {
  firstContactResolutionRate: number; // in percentage
  avgResolutionTimeMinutes: number;
  escalationRate: number; // in percentage
  apiSuccessRate: number; // in percentage
  sentimentTrends: {
    Happy: number;
    Neutral: number;
    Frustrated: number;
    Angry: number;
    EscalationRisk: number;
  };
  averageResponseTimeSeconds: number;
  apiLatencies: number[];
  failedWorkflowsCount: number;
  totalTicketsCreated: number;
}
