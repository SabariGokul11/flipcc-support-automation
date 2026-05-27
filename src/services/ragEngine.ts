export interface RAGDocument {
  id: string;
  category: 'shipping' | 'refund' | 'return' | 'cancellation' | 'damaged' | 'general';
  title: string;
  content: string;
  tags: string[];
}

export class RAGEngine {
  private static policyDatabase: RAGDocument[] = [
    {
      id: 'SH-01',
      category: 'shipping',
      title: 'Logistics SLA & Delayed Delivery Policy',
      content: 'Standard delivery SLA for Metro cities is 3 business days; Non-metros is 5 business days. If a shipment is delayed beyond the estimated delivery date (ETA) by more than 48 hours, the customer is entitled to a priority update from our carrier partners (Ekart Logistics, Delhivery, or Blue Dart). For delays exceeding 3 days past ETA, customer support can issue a compensation coupon of ₹50 to ₹100 as store credit. AI support must verify carrier status before committing an ETA.',
      tags: ['delay', 'shipping', 'late', 'eta', 'sla', 'carrier', 'ekart']
    },
    {
      id: 'RF-02',
      category: 'refund',
      title: 'Refund Timelines & Payment Methods Policy',
      content: 'Refunds are initiated immediately upon cancellation approval or return pickup verification. Refund reflection windows: 1) UPI / Wallet: 24 to 48 business hours. 2) Netbanking: 3 to 5 business days. 3) Credit/Debit Cards: 5 to 7 business days. High-value refunds exceeding ₹5,000 require manual verification by the billing squad and must undergo strict fraud inspection. Standard tickets created for refund issues must specify the payment method and date.',
      tags: ['refund', 'money', 'upi', 'bank', 'timeline', 'credit card', 'payment']
    },
    {
      id: 'RT-03',
      category: 'return',
      title: '7-Day Return Window & Eligibility Criteria',
      content: 'E-commerce products under Electronics, Fashion, and Home appliances are eligible for return or exchange within 7 calendar days from the date of delivery. Items must be returned unused, in original packaging, with all price tags, manuals, and accessories intact. Non-returnable products include personal hygiene items, innerwear, and open software licenses. A product return request must generate a logistics pickup ticket with a 48-hour scheduled window.',
      tags: ['return', 'exchange', 'replace', '7 days', 'eligibility', 'fashion', 'electronics']
    },
    {
      id: 'DM-04',
      category: 'damaged',
      title: 'Damaged or Defective Product Claims',
      content: 'If a customer receives a physically damaged, defective, or incorrect product, they must file a support claim within 24 hours of delivery. For electronic items (phones, laptops), a clear image of the outer shipping box, physical box seal, and the defective product is mandatory for claim processing. If the value exceeds ₹10,000, support must not initiate auto-returns but immediately escalate the claim to the Escalations and High-Value Risk team.',
      tags: ['damage', 'broken', 'defective', 'cracked', 'photo', 'evidence', 'claim']
    },
    {
      id: 'CN-05',
      category: 'cancellation',
      title: 'Pre-Shipment & Post-Shipment Cancellation Policy',
      content: 'Customers can cancel orders directly via the App/Website with 100% refund as long as the order status is "Created", "Approved", or "Packed". Once an order is marked as "Shipped" or "Out for Delivery", standard cancellation is locked. In such post-shipment cases, the customer must be advised to reject the package at delivery, and the refund will be initiated only after the product reaches the warehouse as a Return-to-Origin (RTO) shipment.',
      tags: ['cancel', 'cancellation', 'shipped', 'rto', 'packed', 'reject']
    }
  ];

  /**
   * Performs a mock vector semantic similarity search against indexed documents
   */
  public static retrieveRelevantPolicies(query: string, intent: string): RAGDocument[] {
    const cleanQuery = query.toLowerCase();
    const cleanIntent = intent.toLowerCase();

    // Map intent to preferred category
    let primaryCategory: string = 'general';
    if (cleanIntent.includes('delay') || cleanIntent.includes('track')) {
      primaryCategory = 'shipping';
    } else if (cleanIntent.includes('refund')) {
      primaryCategory = 'refund';
    } else if (cleanIntent.includes('return')) {
      primaryCategory = 'return';
    } else if (cleanIntent.includes('damage')) {
      primaryCategory = 'damaged';
    } else if (cleanIntent.includes('cancel')) {
      primaryCategory = 'cancellation';
    }

    // Score documents based on tags and text match
    const scoredDocs = this.policyDatabase.map(doc => {
      let score = 0;
      
      // Category match yields high initial relevance
      if (doc.category === primaryCategory) {
        score += 10;
      }

      // Keyword matches
      doc.tags.forEach(tag => {
        if (cleanQuery.includes(tag.toLowerCase())) {
          score += 4;
        }
      });

      const words = cleanQuery.split(/\s+/);
      words.forEach(word => {
        if (word.length > 3 && doc.content.toLowerCase().includes(word)) {
          score += 1;
        }
      });

      return { doc, score };
    });

    // Filter documents with a threshold and sort by highest score
    return scoredDocs
      .filter(item => item.score > 2)
      .sort((a, b) => b.score - a.score)
      .map(item => item.doc)
      .slice(0, 2); // Return top 2 matching documents
  }
}
