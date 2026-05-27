import type { APILog } from '../types';

export interface OrderDetails {
  orderId: string;
  customerId: string;
  customerName: string;
  productName: string;
  price: number;
  paymentMethod: string;
  status: 'Created' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled';
  carrier?: string;
  trackingId?: string;
  eta?: string;
  deliveredDate?: string;
  delayReason?: string;
  paymentStatus: 'Paid' | 'Refunded' | 'Failed' | 'Pending';
}

export interface RefundDetails {
  refundId: string;
  orderId: string;
  amount: number;
  paymentMethod: string;
  status: 'Initiated' | 'Processing' | 'Success' | 'Failed';
  referenceNo: string;
  timestamp: string;
}

export class APIOrchestrator {
  public static simulateFailures = false;

  private static orderDB: Record<string, OrderDetails> = {
    'OD8293740291': {
      orderId: 'OD8293740291',
      customerId: 'CUST-109',
      customerName: 'Aarav Sharma',
      productName: 'iPhone 15 Pro Max (Blue Titanium, 256GB)',
      price: 129990,
      paymentMethod: 'HDFC Credit Card',
      status: 'Shipped',
      carrier: 'Ekart Logistics',
      trackingId: 'TRK7382019',
      eta: '2026-05-24',
      delayReason: 'Severe weather conditions at regional sorting hub (Mumbai Gateway)',
      paymentStatus: 'Paid'
    },
    'OD4820194820': {
      orderId: 'OD4820194820',
      customerId: 'CUST-109',
      customerName: 'Aarav Sharma',
      productName: 'Nike Pegasus Running Shoes (Size 10)',
      price: 8499,
      paymentMethod: 'UPI (PhonePe)',
      status: 'Delivered',
      carrier: 'Delhivery Express',
      trackingId: 'TRK9281039',
      deliveredDate: '2026-05-26',
      paymentStatus: 'Paid'
    },
    'OD1928374615': {
      orderId: 'OD1928374615',
      customerId: 'CUST-109',
      customerName: 'Aarav Sharma',
      productName: 'Sony WH-1000XM5 Noise Cancelling Headphones',
      price: 24990,
      paymentMethod: 'ICICI NetBanking',
      status: 'Delivered',
      carrier: 'Blue Dart',
      trackingId: 'TRK3928102',
      deliveredDate: '2026-05-01',
      paymentStatus: 'Paid'
    },
    'OD9098979695': {
      orderId: 'OD9098979695',
      customerId: 'CUST-109',
      customerName: 'Aarav Sharma',
      productName: 'Samsung 324L Double Door Refrigerator',
      price: 45000,
      paymentMethod: 'SBI Debit Card',
      status: 'Created',
      eta: '2026-05-30',
      paymentStatus: 'Paid'
    }
  };

  private static apiLogs: APILog[] = [];
  private static onLogAddedCallback?: (log: APILog) => void;

  public static setOnLogAdded(callback: (log: APILog) => void) {
    this.onLogAddedCallback = callback;
  }

  private static logRequest(
    apiName: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: string,
    responsePayload?: string,
    status: number = 200,
    latency: number = 0,
    retries: number = 0,
    isFallback: boolean = false
  ): APILog {
    const log: APILog = {
      id: `LOG-${Math.floor(100000 + Math.random() * 900000)}`,
      apiName,
      method,
      url,
      requestPayload: payload,
      responsePayload,
      status,
      latencyMs: latency,
      timestamp: new Date().toISOString(),
      retryCount: retries,
      isFallbackTriggered: isFallback
    };
    
    this.apiLogs.unshift(log);
    if (this.onLogAddedCallback) {
      this.onLogAddedCallback(log);
    }
    return log;
  }

  public static getLogs(): APILog[] {
    return this.apiLogs;
  }

  /**
   * Safe wrapper that simulates REST call with latency, transient failures, and automatic 3x retries
   */
  private static async executeWithRetry<T>(
    apiName: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload: any,
    executeFunc: () => T,
    failOdds: number = 0
  ): Promise<T> {
    let retries = 0;
    const maxRetries = 3;
    let lastError: Error | null = null;
    let latencyTotal = 0;

    while (retries <= maxRetries) {
      const randomLatency = Math.floor(80 + Math.random() * 120);
      await new Promise(resolve => setTimeout(resolve, randomLatency));
      latencyTotal += randomLatency;

      const isFailed = Math.random() * 100 < failOdds;

      if (!isFailed) {
        try {
          const result = executeFunc();
          this.logRequest(
            apiName,
            method,
            url,
            payload ? JSON.stringify(payload) : undefined,
            JSON.stringify(result),
            200,
            latencyTotal,
            retries,
            false
          );
          return result;
        } catch (e: any) {
          lastError = e;
        }
      } else {
        lastError = new Error('Transient Network Timeout (504 Gateway Timeout)');
      }

      retries++;
    }

    const fallbackLatency = 150;
    await new Promise(resolve => setTimeout(resolve, fallbackLatency));
    latencyTotal += fallbackLatency;

    this.logRequest(
      apiName,
      method,
      url,
      payload ? JSON.stringify(payload) : undefined,
      JSON.stringify({ error: lastError?.message || 'Gateway Timeout', fallback: 'Triggered Emergency Monitoring Escalation Workflow' }),
      504,
      latencyTotal,
      3,
      true
    );

    throw new Error(`${apiName} failed after 3 retries. Fallback triggered.`);
  }

  // --- API Gateways ---

  public static async getOrder(orderId: string): Promise<OrderDetails> {
    const odds = this.simulateFailures ? 75 : 0;
    return this.executeWithRetry<OrderDetails>(
      'OMS Order API',
      'GET',
      `/orders/${orderId}`,
      null,
      () => {
        const order = this.orderDB[orderId.toUpperCase()];
        if (!order) {
          throw new Error('Order not found');
        }
        return order;
      },
      odds
    );
  }

  public static async getShipment(trackingId: string): Promise<any> {
    const odds = this.simulateFailures ? 75 : 0;
    return this.executeWithRetry<any>(
      'Logistics Courier API',
      'GET',
      `/shipment/${trackingId}`,
      null,
      () => {
        const orders = Object.values(this.orderDB);
        const matched = orders.find(o => o.trackingId === trackingId);
        if (!matched) {
          throw new Error('Shipment tracking ID not found');
        }
        return {
          trackingId: matched.trackingId,
          carrier: matched.carrier,
          status: matched.status,
          currentLocation: matched.status === 'Shipped' ? 'Mumbai Sorting Center' : 'Delivered at Customer doorstep',
          eta: matched.eta,
          milestones: [
            { event: 'Order Placed', time: '2026-05-22T10:00:00Z' },
            { event: 'Packed & Dispatched', time: '2026-05-23T14:30:00Z' },
            { event: 'In Transit', time: '2026-05-24T08:00:00Z' }
          ]
        };
      },
      odds
    );
  }

  public static async initiateRefund(orderId: string): Promise<RefundDetails> {
    const odds = this.simulateFailures ? 75 : 0;
    return this.executeWithRetry<RefundDetails>(
      'Payment Gateway Refund API',
      'POST',
      `/refund/initiate`,
      { orderId },
      () => {
        const order = this.orderDB[orderId.toUpperCase()];
        if (!order) {
          throw new Error('Order details missing for refund request');
        }
        
        order.paymentStatus = 'Refunded';
        
        return {
          refundId: `RFD-${Math.floor(100000 + Math.random() * 900000)}`,
          orderId: order.orderId,
          amount: order.price,
          paymentMethod: order.paymentMethod,
          status: 'Initiated',
          referenceNo: `REF-${Math.floor(100000000 + Math.random() * 900000000)}`,
          timestamp: new Date().toISOString()
        };
      },
      odds
    );
  }

  public static async cancelOrder(orderId: string): Promise<OrderDetails> {
    const odds = this.simulateFailures ? 75 : 0;
    return this.executeWithRetry<OrderDetails>(
      'OMS Order API',
      'POST',
      `/orders/${orderId}/cancel`,
      null,
      () => {
        const order = this.orderDB[orderId.toUpperCase()];
        if (!order) {
          throw new Error('Order not found');
        }
        if (order.status === 'Shipped' || order.status === 'Delivered') {
          throw new Error('Order has already left the warehouse and cannot be auto-cancelled.');
        }
        order.status = 'Cancelled';
        order.paymentStatus = 'Refunded';
        return order;
      },
      odds
    );
  }

  public static async sendSMSNotification(phoneNumber: string, message: string): Promise<any> {
    return this.executeWithRetry<any>(
      'SMS Gateway API',
      'POST',
      `/notifications/send`,
      { phoneNumber, message },
      () => {
        return { status: 'Sent', messageId: `MSG-${Math.floor(100000 + Math.random() * 900000)}` };
      },
      0
    );
  }
}
