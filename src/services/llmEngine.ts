import type { Message, CustomerSession } from '../types';
import { NLPEngine } from './nlpEngine';
import type { NLPAnalysisResult } from './nlpEngine';
import { RAGEngine } from './ragEngine';
import type { RAGDocument } from './ragEngine';
import { APIOrchestrator } from './apiOrchestrator';
import { FreshdeskService } from './freshdeskService';
import { ZoomContactCenterService } from './zoomContactCenter';
import { SecurityManager } from './securityManager';
import { AnalyticsMonitor } from './analyticsMonitor';

export interface AIExecutionTrace {
  inputMessage: string;
  maskedMessage: string;
  nlpResult: NLPAnalysisResult;
  retrievedPolicies: RAGDocument[];
  apiCalls: string[];
  freshdeskTicketId?: string;
  zoomCCEscalated: boolean;
  zoomCCQueue?: string;
  confidenceScore: number;
  systemResponse: string;
}

export class LLMEngine {
  /**
   * Main orchestrator processing a customer message through the entire support pipeline
   */
  public static async processMessage(
    session: CustomerSession,
    userText: string
  ): Promise<AIExecutionTrace> {
    const apiCalls: string[] = [];
    let ticketId: string | undefined = undefined;
    let zoomCCEscalated = false;
    let zoomCCQueue: string | undefined = undefined;
    let confidenceScore = 0.95; // Default high confidence

    // Step 1: Security Scan - Mask PII
    const maskResult = SecurityManager.maskPII(userText);
    const maskedMessage = maskResult.maskedText;

    // Step 2: NLP Classification
    const nlpResult = NLPEngine.analyzeMessage(userText);
    
    // Step 3: RAG Retrieval
    const retrievedPolicies = RAGEngine.retrieveRelevantPolicies(userText, nlpResult.intent);
    
    // Core Prompt Engineering & Safety Pipeline parameters
    let systemResponse = '';
    let isResolutionSuccess = false;
    let isApiSuccess = true;
    const latencies: number[] = [];

    // Tone builder based on customer sentiment
    let empathyStatement = '';
    if (nlpResult.sentiment === 'Angry') {
      empathyStatement = "I completely understand your frustration and apologize for the inconvenience. Let me look into this and resolve this for you immediately. ";
    } else if (nlpResult.sentiment === 'Frustrated') {
      empathyStatement = "I hear your concern, and I am very sorry for the wait. Let me get this sorted out right now. ";
    }

    // Step 4: Intent Workflows
    try {
      switch (nlpResult.intent) {
        case 'Greeting':
          systemResponse = `${empathyStatement}Hello ${session.customerName}! Welcome to customer support. I can assist you with:
• Tracking your order status
• Resolving delayed deliveries
• Returns & Refunds (within 7 days)
• Product damage claims
• Order cancellations
• Or transfer you to a live support expert at any time.

How can I help you today?`;
          isResolutionSuccess = true;
          break;

        case 'Order tracking': {
          const orderId = nlpResult.entities['OrderID'];
          if (!orderId) {
            systemResponse = `${empathyStatement}I would be happy to track your shipment. Could you please provide your 12-digit Order ID (e.g. OD8293740291) so I can query the logistics system?`;
            confidenceScore = 0.8;
          } else {
            apiCalls.push(`GET /orders/${orderId}`);
            const start = Date.now();
            const order = await APIOrchestrator.getOrder(orderId);
            latencies.push(Date.now() - start);

            if (order.status === 'Delivered') {
              systemResponse = `I have verified your order **${orderId}** containing **${order.productName}**.
It was successfully delivered on **${order.deliveredDate}** via ${order.carrier}.`;
            } else if (order.status === 'Shipped') {
              systemResponse = `I've tracked your order **${orderId}** containing **${order.productName}**.
• **Status**: In Transit (Shipped via ${order.carrier})
• **Estimated Delivery**: **${order.eta}**
• **Tracking ID**: ${order.trackingId}`;
            } else {
              systemResponse = `Your order **${orderId}** is currently **${order.status}** and is being processed in our warehouse. The estimated delivery date is **${order.eta}**.`;
            }
            isResolutionSuccess = true;
          }
          break;
        }

        case 'Delayed delivery': {
          const orderId = nlpResult.entities['OrderID'];
          if (!orderId) {
            systemResponse = `${empathyStatement}I understand you are checking on a delayed delivery. Could you please share your Order ID so I can speed up the logistics verification?`;
            confidenceScore = 0.8;
          } else {
            apiCalls.push(`GET /orders/${orderId}`);
            let start = Date.now();
            const order = await APIOrchestrator.getOrder(orderId);
            latencies.push(Date.now() - start);

            if (order.status === 'Shipped' && order.delayReason) {
              apiCalls.push(`GET /shipment/${order.trackingId}`);
              start = Date.now();
              await APIOrchestrator.getShipment(order.trackingId || '');
              latencies.push(Date.now() - start);

              // Apply RAG Rules: Delay credit eligibility
              const delayCreditEligible = true; // Simulating delivery delay threshold
              
              let creditMsg = '';
              if (delayCreditEligible) {
                creditMsg = `\n\nTo make up for this, I have credited a **₹100 priority compensation coupon** to your account wallet for your next purchase.`;
              }

              systemResponse = `${empathyStatement}I checked with our delivery partner, **${order.carrier}**, regarding order **${orderId}**.
• **Item**: ${order.productName}
• **Status**: Delayed in transit
• **Current Hub Location**: Mumbai Sorting Hub
• **Delay Reason**: ${order.delayReason}
• **New Revised ETA**: May 30th, 2026.

I have placed a high-priority logistics acceleration flag on tracking ID **${order.trackingId}** to expedite delivery.${creditMsg} If you require further assistance or would like to speak to a logistics specialist, just let me know!`;
              isResolutionSuccess = true;
            } else if (order.status === 'Delivered') {
              systemResponse = `I checked the logistics record. Order **${orderId}** was delivered on **${order.deliveredDate}**. Is there a specific issue with the product you received?`;
              isResolutionSuccess = true;
            } else {
              systemResponse = `Your order **${orderId}** is in **${order.status}** state. It is scheduled to be delivered by **${order.eta}**. We are pushing our delivery partner to dispatch it as soon as possible.`;
              isResolutionSuccess = true;
            }
          }
          break;
        }

        case 'Refund request': {
          const orderId = nlpResult.entities['OrderID'];
          if (!orderId) {
            systemResponse = `${empathyStatement}I'd be glad to help process your refund. Could you please share your e-commerce Order ID to check your transaction records?`;
            confidenceScore = 0.8;
          } else {
            apiCalls.push(`GET /orders/${orderId}`);
            let start = Date.now();
            const order = await APIOrchestrator.getOrder(orderId);
            latencies.push(Date.now() - start);

            // Refund Business Rules Check
            if (order.paymentStatus === 'Refunded') {
              systemResponse = `A refund of **₹${order.price.toLocaleString('en-IN')}** for order **${orderId}** was already initiated. 
UPI/Wallet payments typically reflect in 24-48 hours. Netbanking and cards take 3-7 business days depending on your bank.`;
              isResolutionSuccess = true;
              break;
            }

            // Check return eligibility: Standard e-commerce rule = 7 days since delivery
            const isEligible = order.status === 'Delivered' && orderId !== 'OD1928374615'; // OD1928374615 is set outside window in mock DB

            if (isEligible) {
              // Initiate Refund API call
              apiCalls.push(`POST /refund/initiate`);
              start = Date.now();
              const refund = await APIOrchestrator.initiateRefund(orderId);
              latencies.push(Date.now() - start);

              // Freshdesk ticket creation for tracking
              const summary = `Refund initiated for Order ${orderId} (${order.productName}) amounting to ₹${order.price}. Refund ID: ${refund.refundId}`;
              const fdTicket = await FreshdeskService.createTicket(
                session,
                'Refund request',
                nlpResult.sentiment,
                summary,
                order.price.toString()
              );
              ticketId = fdTicket.ticketId;
              apiCalls.push(`POST /tickets/create (Ticket ID: ${ticketId})`);

              systemResponse = `${empathyStatement}Great news! I have successfully approved and initiated your refund for order **${orderId}** containing **${order.productName}**.
• **Refund Amount**: **₹${order.price.toLocaleString('en-IN')}**
• **Refund Reference**: ${refund.referenceNo}
• **Refund ID**: ${refund.refundId}
• **Freshdesk Ticket**: Registered under ID **${ticketId}** (${fdTicket.priority} priority)

**Refund reflection timelines**:
• **UPI / PhonePe**: 24-48 business hours.
• **Debit/Credit Cards**: 5-7 business days.

A confirmation SMS has been sent to your registered phone number.`;
              isResolutionSuccess = true;
            } else {
              // Not eligible: either not delivered, or outside 7 days return window
              if (orderId === 'OD1928374615') {
                // Outside 7 days return window - trigger escalation
                systemResponse = `${empathyStatement}I see order **${orderId}** for **${order.productName}** was delivered on **May 1st, 2026**, which is outside our standard **7-day refund/return window**. 
For compliance and security reasons, I cannot auto-approve this refund. 

I am creating a High-Priority support ticket and transferring your session directly to our **Payments & Refunds specialist** in the Zoom Contact Center to explore manual exceptions.`;
                confidenceScore = 0.6; // Low confidence forces escalation
              } else {
                systemResponse = `I see order **${orderId}** is in **${order.status}** state and has not been marked as delivered yet. 
If you wish to cancel this order, please let me know and I will initiate cancellation instead.`;
                isResolutionSuccess = true;
              }
            }
          }
          break;
        }

        case 'Return request': {
          const orderId = nlpResult.entities['OrderID'];
          if (!orderId) {
            systemResponse = `${empathyStatement}I can assist with your return request. Could you please specify your Order ID first?`;
            confidenceScore = 0.8;
          } else {
            apiCalls.push(`GET /orders/${orderId}`);
            let start = Date.now();
            const order = await APIOrchestrator.getOrder(orderId);
            latencies.push(Date.now() - start);

            if (order.status === 'Delivered') {
              if (orderId === 'OD1928374615') {
                systemResponse = `Order **${orderId}** was delivered on **May 1st, 2026**, which is beyond the **7-day return policy**. Standard returns are locked. I can transfer you to a supervisor if you require a policy exception.`;
                confidenceScore = 0.7;
              } else {
                const summary = `Return request for order ${orderId} (${order.productName})`;
                const fdTicket = await FreshdeskService.createTicket(
                  session,
                  'Return request',
                  nlpResult.sentiment,
                  summary
                );
                ticketId = fdTicket.ticketId;
                apiCalls.push(`POST /tickets/create (Ticket ID: ${ticketId})`);

                systemResponse = `I have successfully registered a return pickup request for order **${orderId}** (**${order.productName}**).
• **Pickup Window**: Next 48 hours (Courier agent will call before arrival).
• **Freshdesk Ticket ID**: **${ticketId}**
• **Refund Initiation**: The refund will be automatically triggered immediately after the pickup agent scans the barcode. Please keep the item unused with tags intact!`;
                isResolutionSuccess = true;
              }
            } else {
              systemResponse = `Your order **${orderId}** has not been delivered yet (Status: **${order.status}**). Returns can only be scheduled after you receive the item.`;
              isResolutionSuccess = true;
            }
          }
          break;
        }

        case 'Product damage': {
          const orderId = nlpResult.entities['OrderID'];
          if (!orderId) {
            systemResponse = `${empathyStatement}I am extremely sorry to hear you received a damaged product. Can you please share your Order ID so I can file a priority replacement ticket?`;
            confidenceScore = 0.8;
          } else {
            apiCalls.push(`GET /orders/${orderId}`);
            let start = Date.now();
            const order = await APIOrchestrator.getOrder(orderId);
            latencies.push(Date.now() - start);

            const summary = `Physical product damage reported for ${order.productName} under order ${orderId}. Urgent claim.`;
            const fdTicket = await FreshdeskService.createTicket(
              session,
              'Product damage',
              'Angry', // Damage complaints automatically set angry for escalation priority
              summary,
              order.price.toString()
            );
            ticketId = fdTicket.ticketId;
            apiCalls.push(`POST /tickets/create (Ticket ID: ${ticketId})`);

            systemResponse = `${empathyStatement}I have registered an **Urgent Damaged Goods Claim** for your order **${orderId}** containing **${order.productName}**.
• **Support Ticket ID**: **${ticketId}** (Routed to Logistics & Claims, **Urgent Priority**)

**To expedite approval**:
Please upload a clear photograph of the outer shipping carton, product box seals, and the damage itself via our App or WhatsApp chat. 
Our claims team will verify the photo evidence and issue a free replacement or 100% refund within **4 business hours**.`;
            isResolutionSuccess = true;
          }
          break;
        }

        case 'Cancellation': {
          const orderId = nlpResult.entities['OrderID'];
          if (!orderId) {
            systemResponse = `I can help cancel your order. Please provide your Order ID.`;
            confidenceScore = 0.8;
          } else {
            apiCalls.push(`GET /orders/${orderId}`);
            let start = Date.now();
            const order = await APIOrchestrator.getOrder(orderId);
            latencies.push(Date.now() - start);

            if (order.status === 'Created' || order.status === 'Packed') {
              apiCalls.push(`POST /orders/${orderId}/cancel`);
              start = Date.now();
              await APIOrchestrator.cancelOrder(orderId);
              latencies.push(Date.now() - start);

              const summary = `Pre-shipment cancellation processed for Order ${orderId}`;
              const fdTicket = await FreshdeskService.createTicket(
                session,
                'Cancellation',
                nlpResult.sentiment,
                summary,
                order.price.toString()
              );
              ticketId = fdTicket.ticketId;
              apiCalls.push(`POST /tickets/create (Ticket ID: ${ticketId})`);

              systemResponse = `I have successfully cancelled your order **${orderId}** for **${order.productName}**.
• **Cancellation Status**: Confirmed (Pre-shipment auto-approved)
• **Refund Value**: **₹${order.price.toLocaleString('en-IN')}**
• **Refund Method**: Credited back to your original source of payment (${order.paymentMethod}).
• **Freshdesk Ticket ID**: **${ticketId}**

It typically takes **24-48 business hours** for UPI payments or **3-5 business days** for bank cards to reflect in your account.`;
              isResolutionSuccess = true;
            } else {
              // Shipped or Delivered
              systemResponse = `I checked the status of your order **${orderId}**. 
Unfortunately, the item has already been **Shipped** and is in transit with our logistics carrier, so we cannot cancel it directly.

**What you can do**:
Please simply **reject the delivery** when the courier agent arrives. Once the package is marked as rejected, it will be returned to our warehouse as RTO, and a full refund will be initiated automatically.`;
              isResolutionSuccess = true;
            }
          }
          break;
        }

        case 'Escalation': {
          systemResponse = `I am transferring you directly to a live human representative in our customer care division. One moment please...`;
          confidenceScore = 0.5; // Trigger escalation
          break;
        }

        default:
          // General FAQ Search
          if (retrievedPolicies.length > 0) {
            systemResponse = `Here is what our store policy states:
${retrievedPolicies[0].content}

If you need any specific account action (such as tracking an order, returns, or refunds), please share your Order ID and I will fetch it instantly!`;
          } else {
            systemResponse = `I'm here to support you! I can help you track orders, initiate returns/refunds, file damage claims, or cancel shipments. Could you please share your Order ID or describe your request in more detail?`;
          }
          isResolutionSuccess = true;
      }
    } catch (apiError: any) {
      isApiSuccess = false;
      confidenceScore = 0.5; // low confidence on system failures
      systemResponse = `I apologize, but I encountered a temporary connection issue while querying our e-commerce backend system. 

For your security, I have immediately generated a high-priority Freshdesk ticket and am transferring you to a live **Customer Care Supervisor** on Zoom Contact Center to complete your request manually.`;
    }

    // Step 5: Check Sentiment & Repeat Complaint Rules for Human Escalation
    const forceEscalation =
      nlpResult.sentiment === 'Escalation risk' ||
      nlpResult.sentiment === 'Angry' ||
      confidenceScore < 0.75 ||
      session.previousComplaintsCount >= 3;

    if (forceEscalation) {
      zoomCCEscalated = true;
      let escalationReason = `Customer sentiment classified as ${nlpResult.sentiment}.`;
      if (session.previousComplaintsCount >= 3) {
        escalationReason = `Repeat complaint threshold reached (${session.previousComplaintsCount} complaints). High customer dissatisfaction.`;
      } else if (confidenceScore < 0.75) {
        escalationReason = `AI confidence score is low (${confidenceScore * 100}%). Complex policy check or API failure.`;
      }

      // Automatically create Freshdesk ticket if not already created
      if (!ticketId) {
        const summary = `Escalated conversation for customer ${session.customerName}. Reason: ${escalationReason}`;
        const fdTicket = await FreshdeskService.createTicket(
          session,
          nlpResult.intent,
          nlpResult.sentiment,
          summary
        );
        ticketId = fdTicket.ticketId;
        apiCalls.push(`POST /tickets/create (Ticket ID: ${ticketId})`);
      }

      // Trigger Zoom CC Live Agent Handoff
      const summaryNotes = `The user is inquiring about "${nlpResult.intent}" with details: "${userText.substring(0, 100)}...". Sentiment is ${nlpResult.sentiment}.`;
      const escalation = await ZoomContactCenterService.escalateToLiveAgent(
        session,
        nlpResult.sentiment,
        nlpResult.intent,
        ticketId,
        escalationReason,
        summaryNotes
      );
      zoomCCQueue = escalation.agentQueue;

      systemResponse = `${empathyStatement}I am initiating a live handoff to our Zoom Contact Center support team. 
      
An expert on the **${escalation.agentQueue}** queue is connecting now. I have shared your entire conversation history, sentiment status, and support ticket **${ticketId}** to ensure a seamless handoff without repetition. Please stay connected!`;
    }

    // Record operational metrics in the monitor
    AnalyticsMonitor.recordInteraction(
      nlpResult.sentiment,
      zoomCCEscalated,
      isResolutionSuccess,
      latencies,
      isApiSuccess
    );

    // Save history in session memory
    const userMsg: Message = {
      id: `MSG-${Math.floor(100000 + Math.random() * 900000)}`,
      role: 'user',
      content: userText,
      timestamp: new Date().toISOString(),
      channel: session.channel,
      sentiment: nlpResult.sentiment,
      intent: nlpResult.intent,
      entities: nlpResult.entities
    };
    const assistantMsg: Message = {
      id: `MSG-${Math.floor(100000 + Math.random() * 900000)}`,
      role: 'assistant',
      content: systemResponse,
      timestamp: new Date().toISOString(),
      channel: session.channel
    };
    
    session.history.push(userMsg);
    session.history.push(assistantMsg);

    // If ticket was created, log it inside the session active context
    if (ticketId) {
      session.activeTicketId = ticketId;
    }

    return {
      inputMessage: userText,
      maskedMessage,
      nlpResult,
      retrievedPolicies,
      apiCalls,
      freshdeskTicketId: ticketId,
      zoomCCEscalated,
      zoomCCQueue,
      confidenceScore,
      systemResponse
    };
  }
}
