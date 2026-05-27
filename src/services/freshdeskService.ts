import type { FreshdeskTicket, Sentiment, Intent, CustomerSession } from '../types';
import { APIOrchestrator } from './apiOrchestrator';

export class FreshdeskService {
  private static ticketsDB: FreshdeskTicket[] = [];
  private static onTicketCreatedCallback?: (ticket: FreshdeskTicket) => void;

  public static setOnTicketCreated(callback: (ticket: FreshdeskTicket) => void) {
    this.onTicketCreatedCallback = callback;
  }

  public static getTickets(): FreshdeskTicket[] {
    return this.ticketsDB;
  }

  /**
   * Automatically compiles and submits a support ticket to Freshdesk CRM
   */
  public static async createTicket(
    session: CustomerSession,
    intent: Intent,
    sentiment: Sentiment,
    summary: string,
    extractedAmount?: string
  ): Promise<FreshdeskTicket> {
    // 1. Calculate Priority based on Enterprise Business Rules
    let priority: 'Low' | 'Medium' | 'High' | 'Critical' = 'Medium';
    
    // Rule A: Angry customer sentiment gets bumped to High priority
    if (sentiment === 'Angry' || sentiment === 'Escalation risk') {
      priority = 'High';
    }

    // Rule B: Refund request for high-value items (above ₹5,000) gets bumped to Critical priority
    if (intent === 'Refund request') {
      let numericAmount = 0;
      if (extractedAmount) {
        numericAmount = parseInt(extractedAmount.replace(/[^\d]/g, ''), 10);
      }
      
      if (numericAmount > 5000) {
        priority = 'Critical';
      } else if (numericAmount > 1000) {
        priority = priority === 'High' ? 'High' : 'Medium';
      }
    }

    // Rule C: Repeated complaints from a user escalates priority to at least High
    if (session.previousComplaintsCount >= 2) {
      priority = priority === 'Critical' ? 'Critical' : 'High';
    }

    // 2. Route ticket to specialized Department
    let department: 'Logistics' | 'Billing & Refunds' | 'Technical Support' | 'General Support' = 'General Support';
    switch (intent) {
      case 'Delayed delivery':
      case 'Order tracking':
      case 'Cancellation':
      case 'Return request':
        department = 'Logistics';
        break;
      case 'Refund request':
      case 'Payment issue':
        department = 'Billing & Refunds';
        break;
      case 'Technical support':
        department = 'Technical Support';
        break;
      default:
        department = 'General Support';
    }

    // 3. Compile Description containing Context
    const lastUserMessage = session.history
      .filter(m => m.role === 'user')
      .pop()?.content || 'No text message provided';

    const ticketTitle = `[AI Auto-Generated] ${intent} - ${session.customerName} (${session.channel.toUpperCase()})`;
    const description = `
Channel: ${session.channel.toUpperCase()}
Customer Name: ${session.customerName}
Phone Number: ${session.phoneNumber || 'N/A'}
Preferred Language: ${session.preferredLanguage}
Previous Complaints count: ${session.previousComplaintsCount}
Detected Sentiment: ${sentiment}
Original Complaint: "${lastUserMessage}"
Refund Value Extracted: ${extractedAmount || 'N/A'}
    `;

    // 4. Create and Save Ticket
    const ticketId = `FD-${Math.floor(100000 + Math.random() * 900000)}`;
    const ticket: FreshdeskTicket = {
      ticketId,
      customerId: session.customerId,
      customerName: session.customerName,
      title: ticketTitle,
      description,
      priority,
      status: 'Open',
      category: intent,
      sentiment,
      aiSummary: summary,
      assignedDepartment: department,
      createdAt: new Date().toISOString()
    };

    // 5. Simulate API call through our API Orchestrator logger
    await APIOrchestrator.sendSMSNotification(
      session.phoneNumber || '9876543210',
      `Dear ${session.customerName}, support ticket ${ticketId} has been successfully registered for your issue "${intent}". Priority: ${priority}. Team: ${department}.`
    );

    this.ticketsDB.unshift(ticket);
    if (this.onTicketCreatedCallback) {
      this.onTicketCreatedCallback(ticket);
    }

    return ticket;
  }
}
