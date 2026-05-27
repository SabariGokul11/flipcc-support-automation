import type { CustomerSession, Message, Channel } from '../types';

export class MemoryManager {
  private static sessionsDB: Record<string, CustomerSession> = {};

  // Mock global customer details for active simulation
  private static defaultCustomerProfile = {
    customerId: 'CUST-109',
    customerName: 'Aarav Sharma',
    phoneNumber: '+91 98765 43210',
    email: 'aarav.sharma@gmail.com',
    preferredLanguage: 'English',
    priority: 'Gold' as const,
    previousComplaintsCount: 2,
    lastPurchaseDate: '2026-05-22'
  };

  /**
   * Fetches or creates a persistent customer support session for a communication channel
   */
  public static getOrCreateSession(channel: Channel, sessionId: string = 'DEFAULT_SESSION'): CustomerSession {
    const key = `${channel}:${sessionId}`;
    
    if (!this.sessionsDB[key]) {
      // Check if there is another session for this customer on a different channel to inherit context
      const existingSession = Object.values(this.sessionsDB).find(
        s => s.customerId === this.defaultCustomerProfile.customerId
      );

      this.sessionsDB[key] = {
        sessionId,
        channel,
        customerId: this.defaultCustomerProfile.customerId,
        customerName: this.defaultCustomerProfile.customerName,
        phoneNumber: this.defaultCustomerProfile.phoneNumber,
        email: this.defaultCustomerProfile.email,
        preferredLanguage: existingSession ? existingSession.preferredLanguage : this.defaultCustomerProfile.preferredLanguage,
        history: existingSession ? [...existingSession.history] : [], // Copy history for cross-channel continuity!
        priority: this.defaultCustomerProfile.priority,
        previousComplaintsCount: existingSession ? existingSession.previousComplaintsCount : this.defaultCustomerProfile.previousComplaintsCount,
        lastPurchaseDate: this.defaultCustomerProfile.lastPurchaseDate,
        activeTicketId: existingSession?.activeTicketId,
        notes: existingSession?.notes || 'Active shopping profile with gold priority tier.'
      };
    }

    return this.sessionsDB[key];
  }

  /**
   * Appends an interaction message to the active session history
   */
  public static appendMessage(channel: Channel, sessionId: string, message: Message): CustomerSession {
    const session = this.getOrCreateSession(channel, sessionId);
    session.history.push(message);
    
    // Propagate changes to other active channel sessions for context synchronicity
    Object.keys(this.sessionsDB).forEach(key => {
      if (key !== `${channel}:${sessionId}` && this.sessionsDB[key].customerId === session.customerId) {
        this.sessionsDB[key].history = [...session.history];
        this.sessionsDB[key].activeTicketId = session.activeTicketId;
        this.sessionsDB[key].preferredLanguage = session.preferredLanguage;
        this.sessionsDB[key].previousComplaintsCount = session.previousComplaintsCount;
        this.sessionsDB[key].notes = session.notes;
      }
    });

    return session;
  }

  /**
   * Overrides previous complaint counts to simulate repeat complaint escalation behaviors
   */
  public static setPreviousComplaints(channel: Channel, sessionId: string, count: number) {
    const session = this.getOrCreateSession(channel, sessionId);
    session.previousComplaintsCount = count;
    
    // Sync across all channels
    Object.values(this.sessionsDB).forEach(s => {
      if (s.customerId === session.customerId) {
        s.previousComplaintsCount = count;
      }
    });
  }

  /**
   * Clears all session cache databases
   */
  public static clearSessions() {
    this.sessionsDB = {};
  }
}
