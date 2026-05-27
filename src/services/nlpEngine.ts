import type { Intent, Sentiment } from '../types';

export interface NLPAnalysisResult {
  intent: Intent;
  sentiment: Sentiment;
  entities: Record<string, string>;
  language: string;
  confidence: number;
}

export class NLPEngine {
  private static intentPatterns: { intent: Intent; keywords: string[] }[] = [
    {
      intent: 'Delayed delivery',
      keywords: ['delay', 'late', 'not delivered', 'has not arrived', 'stuck', 'where is my package', 'running late', 'delayed', 'not reached']
    },
    {
      intent: 'Order tracking',
      keywords: ['track', 'where is my order', 'status', 'delivery status', 'tracking number', 'eta', 'when will it arrive', 'find my order']
    },
    {
      intent: 'Refund request',
      keywords: ['refund', 'money back', 'reimburse', 'cash back', 'refund amount', 'return payment', 'where is my refund']
    },
    {
      intent: 'Return request',
      keywords: ['return', 'exchange', 'replace', 'send back', 'wrong item', 'wrong size', 'swap']
    },
    {
      intent: 'Payment issue',
      keywords: ['payment', 'charged twice', 'failed transaction', 'deducted', 'debited', 'otp', 'double charge', 'checkout issue', 'card declined']
    },
    {
      intent: 'Product damage',
      keywords: ['damage', 'broken', 'torn', 'defective', 'faulty', 'scratched', 'cracked', 'dead on arrival', 'spolied', 'poor quality']
    },
    {
      intent: 'Cancellation',
      keywords: ['cancel', 'stop order', 'dont want', 'terminate order', 'cancellation']
    },
    {
      intent: 'Escalation',
      keywords: ['human', 'agent', 'person', 'manager', 'representative', 'customer service', 'speak to someone', 'talk to live', 'escalate']
    },
    {
      intent: 'Technical support',
      keywords: ['login', 'app crash', 'website not working', 'bug', 'password reset', 'error code', 'account locked']
    },
    {
      intent: 'Greeting',
      keywords: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'namaste', 'hola']
    }
  ];

  public static analyzeMessage(text: string): NLPAnalysisResult {
    const cleanText = text.toLowerCase();
    
    // 1. Detect Language
    let language = 'English';
    if (cleanText.includes('namaste') || cleanText.includes('kya') || cleanText.includes('hai') || cleanText.includes('mera') || cleanText.includes('nahi')) {
      language = 'Hinglish/Hindi';
    } else if (cleanText.includes('vanakkam') || cleanText.includes('eppo') || cleanText.includes('varum')) {
      language = 'Tamil';
    } else if (cleanText.includes('namaskara') || cleanText.includes('yavaga')) {
      language = 'Kannada';
    }

    // 2. Extract Entities
    const entities: Record<string, string> = {};

    // Order ID (Flipkart-style OD followed by 10 or more digits, or just a 12-digit number)
    const orderIdRegex = /(od\d{10,12}|\b\d{10,12}\b)/i;
    const orderMatch = text.match(orderIdRegex);
    if (orderMatch) {
      entities['OrderID'] = orderMatch[0].toUpperCase();
    }

    // Refund / Cost Amount
    const amountRegex = /(?:rs\.?|inr|₹)\s?(\d+(?:,\d+)*(?:\.\d{2})?)/i;
    const amountMatch = text.match(amountRegex);
    if (amountMatch) {
      entities['Amount'] = `₹${amountMatch[1]}`;
    }

    // Product Extraction
    const products = ['iphone', 'laptop', 'shoes', 'headphones', 't-shirt', 'watch', 'tablet', 'jeans', 'tv', 'refrigerator'];
    for (const prod of products) {
      if (cleanText.includes(prod)) {
        entities['ProductName'] = prod.charAt(0).toUpperCase() + prod.slice(1);
        break;
      }
    }

    // Date estimation
    const dateRegex = /(\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\b(?:yesterday|today|tomorrow))\b/i;
    const dateMatch = text.match(dateRegex);
    if (dateMatch) {
      entities['Date'] = dateMatch[0];
    }

    // 3. Determine Intent & Confidence
    let detectedIntent: Intent = 'General Inquiry';
    let maxMatchCount = 0;
    let confidence = 0.5;

    for (const pattern of this.intentPatterns) {
      let matches = 0;
      for (const keyword of pattern.keywords) {
        if (cleanText.includes(keyword)) {
          matches++;
        }
      }
      
      if (matches > maxMatchCount) {
        maxMatchCount = matches;
        detectedIntent = pattern.intent;
      }
    }

    if (maxMatchCount > 0) {
      confidence = Math.min(0.65 + maxMatchCount * 0.1, 0.98);
    }

    // Special exact mappings for override
    if (cleanText.includes('refund') || cleanText.includes('money back')) {
      detectedIntent = 'Refund request';
      confidence = 0.95;
    } else if (cleanText.includes('cancel')) {
      detectedIntent = 'Cancellation';
      confidence = 0.95;
    } else if (cleanText.includes('track') || cleanText.includes('where is my order')) {
      if (cleanText.includes('delayed') || cleanText.includes('late') || cleanText.includes('not come')) {
        detectedIntent = 'Delayed delivery';
      } else {
        detectedIntent = 'Order tracking';
      }
      confidence = 0.92;
    }

    // 4. Sentiment Detection
    let sentiment: Sentiment = 'Neutral';
    
    const angryKeywords = ['worst', 'terrible', 'fraud', 'scam', 'useless', 'ridiculous', 'hate', 'cheated', 'fool', 'garbage', 'crap', 'angry'];
    const frustratedKeywords = ['annoyed', 'waiting so long', 'again', 'frustrated', 'disappointed', 'delay', 'stuck', 'fed up', 'irresponsible', 'no response'];
    const happyKeywords = ['thanks', 'thank you', 'awesome', 'perfect', 'great', 'excellent', 'happy', 'solved', 'helpful'];

    let angryCount = 0;
    let frustratedCount = 0;
    let happyCount = 0;

    for (const word of angryKeywords) {
      if (cleanText.includes(word)) angryCount++;
    }
    for (const word of frustratedKeywords) {
      if (cleanText.includes(word)) frustratedCount++;
    }
    for (const word of happyKeywords) {
      if (cleanText.includes(word)) happyCount++;
    }

    // Punctuation factors
    if (text.includes('!!!') || text.includes('!!')) {
      if (angryCount > 0 || frustratedCount > 0) {
        angryCount += 2;
      } else {
        frustratedCount += 1;
      }
    }

    if (angryCount > 0) {
      if (angryCount >= 2 || cleanText.includes('worst') || cleanText.includes('fraud')) {
        sentiment = 'Angry';
      } else {
        sentiment = 'Frustrated';
      }
    } else if (frustratedCount > 0) {
      if (frustratedCount >= 2) {
        sentiment = 'Angry'; // high frustration maps to anger
      } else {
        sentiment = 'Frustrated';
      }
    } else if (happyCount > 0) {
      sentiment = 'Happy';
    }

    // Escalation Risk conditions: Angry customer, or third complaint mentioned
    if (sentiment === 'Angry' || cleanText.includes('third complaint') || cleanText.includes('3rd time') || cleanText.includes('again and again')) {
      sentiment = 'Escalation risk';
    }

    return {
      intent: detectedIntent,
      sentiment,
      entities,
      language,
      confidence
    };
  }
}
