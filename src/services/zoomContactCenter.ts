import type { ZoomCCEscalation, CustomerSession, Sentiment, Intent } from '../types';
import { APIOrchestrator } from './apiOrchestrator';

export class ZoomContactCenterService {
  private static escalationsQueue: ZoomCCEscalation[] = [];
  private static onEscalationTriggeredCallback?: (escalation: ZoomCCEscalation) => void;

  private static agentsPool = [
    { name: 'Amit Verma', queue: 'Logistics Priority', status: 'Available' },
    { name: 'Priya Nair', queue: 'Payments & Refunds', status: 'Available' },
    { name: 'Sarah D\'Souza', queue: 'High-Value Escalations', status: 'Available' },
    { name: 'Rohan Mehta', queue: 'Tier-1 Support', status: 'Available' }
  ];

  public static setOnEscalationTriggered(callback: (escalation: ZoomCCEscalation) => void) {
    this.onEscalationTriggeredCallback = callback;
  }

  public static getEscalationsQueue(): ZoomCCEscalation[] {
    return this.escalationsQueue;
  }

  /**
   * Orchestrates the handoff to Zoom Contact Center Voice/Chat Queue
   */
  public static async escalateToLiveAgent(
    session: CustomerSession,
    sentiment: Sentiment,
    intent: Intent,
    ticketId: string | undefined,
    reason: string,
    summary: string
  ): Promise<ZoomCCEscalation> {
    // 1. Determine the appropriate specialized Zoom Contact Center queue
    let agentQueue: 'Tier-1 Support' | 'Payments & Refunds' | 'High-Value Escalations' | 'Logistics Priority' = 'Tier-1 Support';

    if (sentiment === 'Angry' || sentiment === 'Escalation risk' || session.priority === 'Platinum' || session.priority === 'Gold') {
      agentQueue = 'High-Value Escalations';
    } else {
      switch (intent) {
        case 'Refund request':
        case 'Payment issue':
          agentQueue = 'Payments & Refunds';
          break;
        case 'Delayed delivery':
        case 'Order tracking':
        case 'Cancellation':
        case 'Return request':
        case 'Product damage':
          agentQueue = 'Logistics Priority';
          break;
        default:
          agentQueue = 'Tier-1 Support';
      }
    }

    // 2. Select an available agent from our pool (or fallback to queue)
    const availableAgent = this.agentsPool.find(agent => agent.queue === agentQueue && agent.status === 'Available');
    if (availableAgent) {
      availableAgent.status = 'Busy';
    }

    const escalationId = `ZCC-${Math.floor(100000 + Math.random() * 900000)}`;
    const escalation: ZoomCCEscalation = {
      escalationId,
      sessionId: session.sessionId,
      customerId: session.customerId,
      customerName: session.customerName,
      channel: session.channel,
      ticketId,
      reason,
      agentQueue,
      detectedSentiment: sentiment,
      conversationSummary: summary,
      status: 'Queued',
      assignedAgent: availableAgent ? availableAgent.name : undefined,
      timestamp: new Date().toISOString()
    };

    // 3. Log the API Hook Event through API Orchestrator (simulates ZCC routing webhooks)
    await APIOrchestrator.sendSMSNotification(
      session.phoneNumber || '9876543210',
      `Dear ${session.customerName}, your session has been transferred to Zoom live support. Agent ${escalation.assignedAgent || 'queue'} is reviewing your detailed AI summary.`
    );

    // Simulate connection delay
    setTimeout(() => {
      escalation.status = 'Connected';
      if (this.onEscalationTriggeredCallback) {
        this.onEscalationTriggeredCallback(escalation);
      }
    }, 1500);

    this.escalationsQueue.unshift(escalation);

    return escalation;
  }

  /**
   * Schedules a one-click high-value calendar booking with a specialist (Zoom Meeting Link API)
   */
  public static async scheduleSpecialistMeeting(session: CustomerSession, topic: string): Promise<any> {
    const meetingId = `${Math.floor(100 + Math.random() * 900)}-${Math.floor(100 + Math.random() * 900)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const meetingLink = `https://zoom.us/j/${meetingId.replace(/-/g, '')}`;
    
    // Log the API event
    await APIOrchestrator.sendSMSNotification(
      session.phoneNumber || '9876543210',
      `Specialist meeting scheduled! Join topic: "${topic}". Link: ${meetingLink} (Zoom ID: ${meetingId})`
    );

    return {
      meetingId,
      meetingLink,
      topic,
      scheduledTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Scheduled for tomorrow
      invitee: session.customerName
    };
  }

  public static resetAgentsPool() {
    this.agentsPool.forEach(a => {
      a.status = 'Available';
    });
  }
}
