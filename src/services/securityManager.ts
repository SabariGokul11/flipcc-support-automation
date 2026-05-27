export interface AuditLogEntry {
  eventId: string;
  timestamp: string;
  actor: string;
  action: string;
  targetResource: string;
  status: 'SUCCESS' | 'DENIED' | 'FLAGGED';
  details: string;
}

export class SecurityManager {
  private static auditLogs: AuditLogEntry[] = [];
  private static onAuditLogAddedCallback?: (entry: AuditLogEntry) => void;

  public static setOnAuditLogAdded(callback: (entry: AuditLogEntry) => void) {
    this.onAuditLogAddedCallback = callback;
  }

  public static logAudit(
    actor: string,
    action: string,
    targetResource: string,
    status: 'SUCCESS' | 'DENIED' | 'FLAGGED',
    details: string
  ): AuditLogEntry {
    const entry: AuditLogEntry = {
      eventId: `AUD-${Math.floor(100000 + Math.random() * 900000)}`,
      timestamp: new Date().toISOString(),
      actor,
      action,
      targetResource,
      status,
      details
    };
    
    this.auditLogs.unshift(entry);
    if (this.onAuditLogAddedCallback) {
      this.onAuditLogAddedCallback(entry);
    }
    return entry;
  }

  public static getAuditLogs(): AuditLogEntry[] {
    return this.auditLogs;
  }

  /**
   * Enterprise GDPR compliance tool that redacts sensitive PII from user prompts
   */
  public static maskPII(text: string): { maskedText: string; isModified: boolean } {
    let masked = text;
    let modified = false;

    // 1. Mask Credit Card PAN (16 digits)
    const cardRegex = /\b(?:\d[ -]*?){13,16}\b/g;
    if (cardRegex.test(masked)) {
      masked = masked.replace(cardRegex, '[REDACTED_CARD_PAN]');
      modified = true;
    }

    // 2. Mask Phone Numbers (e.g., +91 9876543210, 10 digit sequences)
    const phoneRegex = /(\+91[\s-]?)?(\b[6-9]\d{9}\b)/g;
    if (phoneRegex.test(masked)) {
      masked = masked.replace(phoneRegex, '[REDACTED_PHONE_NUMBER]');
      modified = true;
    }

    // 3. Mask Email addresses
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
    if (emailRegex.test(masked)) {
      masked = masked.replace(emailRegex, '[REDACTED_EMAIL]');
      modified = true;
    }

    // 4. Mask OTP codes (4-6 digit codes linked to keywords)
    const otpKeywords = /(?:otp|code|one-time password|verification code)\s*(?:is|:|=)?\s*\b\d{4,6}\b/gi;
    if (otpKeywords.test(masked)) {
      masked = masked.replace(otpKeywords, 'OTP [REDACTED_SECURE_TOKEN]');
      modified = true;
    }

    if (modified) {
      this.logAudit(
        'AI Gateway Sentinel',
        'PII_MASKING_SUCCESS',
        'LLM Prompt Context',
        'SUCCESS',
        'Customer PII successfully masked before forwarding to Generative AI engine'
      );
    }

    return { maskedText: masked, isModified: modified };
  }

  /**
   * Simulates OAuth 2.0 / JWT validation layer for REST API endpoints
   */
  public static validateJWTToken(token: string): boolean {
    if (!token || !token.startsWith('Bearer ')) {
      this.logAudit(
        'OAuth Auth Gateway',
        'JWT_VALIDATION_FAILURE',
        'API Orchestrator Layer',
        'DENIED',
        'API Request rejected. Bearer Auth token missing or invalid.'
      );
      return false;
    }
    
    // Simulate decoding JWT
    const jwtContent = token.substring(7);
    if (jwtContent === 'EXPIRED_TOKEN') {
      this.logAudit(
        'OAuth Auth Gateway',
        'JWT_EXPIRED',
        'API Orchestrator Layer',
        'DENIED',
        'API Request rejected. Bearer JWT token expired.'
      );
      return false;
    }

    this.logAudit(
      'OAuth Auth Gateway',
      'JWT_VALIDATION_SUCCESS',
      'API Orchestrator Layer',
      'SUCCESS',
      'Bearer JWT successfully validated. Scope: [read:orders, write:refunds, write:tickets].'
    );
    return true;
  }
}
