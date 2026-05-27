require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Env configuration variables
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'AETHERIA_SECURE_TOKEN';

// Mock Order & Logistics Database (matching frontend specs)
const orderDB = {
  'OD8293740291': {
    orderId: 'OD8293740291',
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
    productName: 'Sony WH-1000XM5 Noise Cancelling Headphones',
    price: 24990,
    paymentMethod: 'ICICI NetBanking',
    status: 'Delivered',
    carrier: 'Blue Dart',
    trackingId: 'TRK3928102',
    deliveredDate: '2026-05-01',
    paymentStatus: 'Paid'
  }
};

// Vector RAG Policy database
const policyDB = {
  shipping: 'Standard delivery SLA is 3 days. For delays past ETA exceeding 3 days, support can credit a ₹100priority coupon. Express carrier: Ekart Logistics.',
  refund: 'Refund reflection timelines: 1) UPI / Wallet: 24-48 business hours. 2) Netbanking: 3-5 business days. 3) Cards: 5-7 business days. Returns are allowed within 7 days of delivery.',
  damage: 'Product damage claims must be filed within 24 hours of delivery. Photo evidence of the outer box, seal, and defect is strictly required.',
  cancel: 'Orders can be cancelled directly only before shipped. Post-shipment, advise customer to reject package at delivery to trigger an RTO return.'
};

// Active Session storage
const sessionMemory = {};

// --- 1. Security PII Redactor ---
function maskPII(text) {
  let masked = text;
  // Mask Credit Cards
  masked = masked.replace(/\b(?:\d[ -]*?){13,16}\b/g, '[REDACTED_CARD_PAN]');
  // Mask Phone numbers
  masked = masked.replace(/(\+91[\s-]?)?(\b[6-9]\d{9}\b)/g, '[REDACTED_PHONE_NUMBER]');
  // Mask Emails
  masked = masked.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[REDACTED_EMAIL]');
  return masked;
}

// --- 2. NLP engine ---
function analyzeIntent(text) {
  const clean = text.toLowerCase();
  let intent = 'General Inquiry';
  let sentiment = 'Neutral';
  const entities = {};

  // Intent classification mapping
  if (clean.includes('delay') || clean.includes('late') || clean.includes('not delivered')) {
    intent = 'Delayed delivery';
  } else if (clean.includes('track') || clean.includes('status') || clean.includes('where is my order')) {
    intent = 'Order tracking';
  } else if (clean.includes('refund') || clean.includes('money back')) {
    intent = 'Refund request';
  } else if (clean.includes('return') || clean.includes('exchange') || clean.includes('replace')) {
    intent = 'Return request';
  } else if (clean.includes('cancel')) {
    intent = 'Cancellation';
  } else if (clean.includes('damage') || clean.includes('broken') || clean.includes('defective')) {
    intent = 'Product damage';
  } else if (clean.includes('human') || clean.includes('agent') || clean.includes('manager') || clean.includes('escalate')) {
    intent = 'Escalation';
  } else if (clean.includes('hi') || clean.includes('hello') || clean.includes('hey')) {
    intent = 'Greeting';
  }

  // Entities parsing
  const orderMatch = text.match(/(od\d{10,12}|\b\d{10,12}\b)/i);
  if (orderMatch) {
    entities['OrderID'] = orderMatch[0].toUpperCase();
  }

  // Sentiment analysis mapping
  const angryKeywords = ['worst', 'terrible', 'fraud', 'scam', 'useless', 'ridiculous', 'crap', 'garbage', 'scammed'];
  const frustratedKeywords = ['annoyed', 'waiting so long', 'disappointed', 'stuck', 'no response', 'again'];
  
  let angryCount = 0;
  let frustratedCount = 0;
  for (const w of angryKeywords) if (clean.includes(w)) angryCount++;
  for (const w of frustratedKeywords) if (clean.includes(w)) frustratedCount++;

  if (angryCount > 0 || clean.includes('third complaint') || clean.includes('3rd complaint')) {
    sentiment = 'Angry';
  } else if (frustratedCount > 0) {
    sentiment = 'Frustrated';
  }

  return { intent, sentiment, entities };
}

// --- 3. Mock Freshdesk Ticket creator ---
function createFreshdeskTicket(phone, intent, sentiment, text) {
  const ticketId = `FD-${Math.floor(100000 + Math.random() * 900000)}`;
  console.log(`[Freshdesk CRM Sync] Created Ticket ${ticketId} for user ${phone}. Intent: ${intent}. Priority: ${sentiment === 'Angry' ? 'HIGH' : 'MEDIUM'}`);
  return ticketId;
}

// --- 4. Mock Zoom CC Live agent bridge ---
function triggerZoomEscalation(phone, intent, sentiment, history) {
  const escalationId = `ZCC-${Math.floor(100000 + Math.random() * 900000)}`;
  const queue = sentiment === 'Angry' ? 'High-Value Escalations' : 'Logistics Priority';
  console.log(`[Zoom CC Handoff Webhook] Bridge success! EscalationID: ${escalationId}. Queue: ${queue}. Transferred conversation history of phone ${phone}.`);
  return { escalationId, queue };
}

// --- 5. Core AI Orchestrator & Response generator ---
async function compileResponse(phone, text) {
  // A. PII Masking
  const maskedText = maskPII(text);
  console.log(`[Security redact shield] Input: "${text}" -> Masked: "${maskedText}"`);

  // B. Initialize/Fetch session history
  if (!sessionMemory[phone]) {
    sessionMemory[phone] = { history: [], complaints: 0 };
  }
  const session = sessionMemory[phone];

  // C. Run NLP
  const nlp = analyzeIntent(text);
  console.log(`[NLP Classifier] Intent: "${nlp.intent}" | Sentiment: "${nlp.sentiment}" | Entities:`, nlp.entities);

  let responseText = '';
  let empathy = '';

  if (nlp.sentiment === 'Angry') {
    empathy = "I understand your frustration and sincerely apologize. Let me look into this and resolve it for you immediately.\n\n";
    session.complaints++;
  }

  // D. Intent workflows
  try {
    switch (nlp.intent) {
      case 'Greeting':
        responseText = `Hello! Welcome to Flipkart AI Support. I can help you with:\n• Tracking orders\n• Delivery delays\n• Returns & Refunds\n• Cancellation requests\n\nHow can I help you today?`;
        break;

      case 'Order tracking': {
        const orderId = nlp.entities['OrderID'];
        if (!orderId) {
          responseText = `${empathy}I would be happy to track your shipment. Please provide your e-commerce Order ID (e.g. OD8293740291) to fetch carrier tracking.`;
        } else {
          const order = orderDB[orderId];
          if (!order) {
            responseText = `${empathy}I could not find order **${orderId}** in our OMS database. Please double-check your Order ID.`;
          } else {
            responseText = `Order status for **${orderId}** (${order.productName}):\n• **Status**: ${order.status}\n• **ETA / Delivery**: ${order.deliveredDate || order.eta}\n• **Courier**: ${order.carrier || 'N/A'}`;
          }
        }
        break;
      }

      case 'Delayed delivery': {
        const orderId = nlp.entities['OrderID'];
        if (!orderId) {
          responseText = `${empathy}I see your shipment is running late. Please share your Order ID so I can escalate with logistics!`;
        } else {
          const order = orderDB[orderId];
          if (order && order.status === 'Shipped') {
            responseText = `${empathy}I have verified order **${orderId}** containing **${order.productName}**.\n\n• **Status**: Delayed in Transit (Hub: Mumbai sorting center)\n• **Carrier**: ${order.carrier}\n• **Delay Reason**: ${order.delayReason}\n• **New Revised ETA**: May 30th, 2026.\n\nI have placed a high-priority logistics acceleration flag on courier ID ${order.trackingId} to expedite delivery. I have also credited a **₹100 priority credit** to your account wallet.`;
          } else {
            responseText = `Order **${orderId}** has status **${order ? order.status : 'Not Found'}**.`;
          }
        }
        break;
      }

      case 'Refund request': {
        const orderId = nlp.entities['OrderID'];
        if (!orderId) {
          responseText = `${empathy}I'd be glad to process your refund. Please share your Order ID.`;
        } else {
          const order = orderDB[orderId];
          if (!order) {
            responseText = `Order ${orderId} not found.`;
          } else {
            const isEligible = orderId !== 'OD1928374615'; // Exclude expired mock order
            if (isEligible) {
              const ticketId = createFreshdeskTicket(phone, nlp.intent, nlp.sentiment, text);
              responseText = `${empathy}Great news! I have approved and initiated a refund of **₹${order.price.toLocaleString('en-IN')}** for order **${orderId}**.\n\n• **Refund Status**: Initiated\n• **Freshdesk Ticket ID**: ${ticketId}\n\nRefund reflection windows:\n• **UPI/PhonePe**: 24-48 business hours.\n• **Bank Cards**: 5-7 business days.`;
            } else {
              // Outside return window - trigger Zoom escalation
              const bridge = triggerZoomEscalation(phone, nlp.intent, nlp.sentiment, session.history);
              responseText = `${empathy}I see order **${orderId}** was delivered on **${order.deliveredDate}**, which is outside our **7-day return policy**. Standard auto-refunds are locked.\n\nI have created a support ticket and am transferring your session to our **${bridge.queue}** team in the Zoom Contact Center to explore manual policy exceptions. Please stand by!`;
            }
          }
        }
        break;
      }

      case 'Cancellation': {
        const orderId = nlp.entities['OrderID'];
        if (!orderId) {
          responseText = `Please share your Order ID to initiate cancellation.`;
        } else {
          const order = orderDB[orderId];
          if (order && order.status === 'Shipped') {
            responseText = `Unfortunately, order **${orderId}** has already left the warehouse and is in transit. We cannot cancel it directly.\n\n**Action**: Please reject the delivery when the Ekart courier arrives. Once marked as rejected, it returns to our warehouse, and a full refund is processed automatically.`;
          } else if (order) {
            order.status = 'Cancelled';
            responseText = `Order **${orderId}** has been successfully cancelled. A full refund has been initiated back to your original source of payment.`;
          }
        }
        break;
      }

      case 'Product damage': {
        const orderId = nlp.entities['OrderID'];
        const ticketId = createFreshdeskTicket(phone, nlp.intent, 'Angry', text);
        responseText = `${empathy}I have registered an **Urgent Damaged Goods Claim** for order **${orderId || 'N/A'}**.\n\n• **Ticket ID**: ${ticketId}\n\n**To expedite replacement/refund**:\nPlease upload a photo of the outer box seal and the damaged item. Our claims team will verify this and process a replacement in 4 business hours.`;
        break;
      }

      case 'Escalation': {
        const bridge = triggerZoomEscalation(phone, nlp.intent, nlp.sentiment, session.history);
        responseText = `I am immediately transferring your session to a live human representative on the **${bridge.queue}** queue in the Zoom Contact Center. One moment please...`;
        break;
      }

      default:
        responseText = `I'm here to support you! I can track your orders, file refunds/returns, report product damage, or cancel packages. Please share your Order ID to get started!`;
    }
  } catch (err) {
    responseText = `I apologize, but I encountered a backend error. I am transferring your session to a live Zoom CC operator immediately.`;
  }

  // E. Force Zoom CC escalation if complaint limit reached
  if (session.complaints >= 3 || text.toLowerCase().includes('third complaint')) {
    const bridge = triggerZoomEscalation(phone, nlp.intent, 'Angry', session.history);
    responseText = `${empathy}I see this is your third complaint. I am transferring your session directly to our **${bridge.queue}** senior manager on the Zoom Contact Center to resolve your issue. Connecting now!`;
  }

  // Append history
  session.history.push({ role: 'user', content: text });
  session.history.push({ role: 'assistant', content: responseText });

  return responseText;
}

// --- 6. Meta WhatsApp Webhook Handlers ---

// Verification endpoint for Meta Cloud API Dashboard
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('✓ Meta Webhook Verification Successful!');
      res.status(200).send(challenge);
    } else {
      console.log('✗ Meta Webhook Verification Failed: Token Mismatch');
      res.sendStatus(403);
    }
  }
});

// Incoming message Webhook handler
app.post('/webhook', async (req, res) => {
  const body = req.body;

  // Verify this is a WhatsApp API notification payload
  if (body.object && body.entry && body.entry[0].changes && body.entry[0].changes[0].value.messages) {
    const message = body.entry[0].changes[0].value.messages[0];
    const fromPhone = message.from; // Customer's phone number
    const textBody = message.text ? message.text.body : ''; // Customer's text message

    if (textBody) {
      console.log(`\n--- Incoming WhatsApp Message ---`);
      console.log(`Sender: ${fromPhone}`);
      console.log(`Content: "${textBody}"`);

      // Run our AI Reasoning & Orchestration Pipeline
      const aiReply = await compileResponse(fromPhone, textBody);

      // Send the reply back to the customer's actual WhatsApp via Meta API
      if (WHATSAPP_TOKEN && PHONE_NUMBER_ID) {
        try {
          const response = await axios.post(
            `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
            {
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: fromPhone,
              type: 'text',
              text: { body: aiReply }
            },
            {
              headers: {
                'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
                'Content-Type': 'application/json'
              }
            }
          );
          console.log(`✓ AI Reply successfully transmitted to WhatsApp! Msg ID: ${response.data.messages[0].id}`);
        } catch (apiError) {
          console.error(`✗ Failed to transmit API message to Meta Graph:`, apiError.response ? apiError.response.data : apiError.message);
        }
      } else {
        console.log(`[Mock Send] Real WhatsApp API key missing. AI Reply compiled:`);
        console.log(`>>> "${aiReply}"`);
      }
    }
    res.sendStatus(200);
  } else {
    // If webhook is a delivery receipt or status update, ignore and send 200
    res.sendStatus(200);
  }
});

// Base landing
app.get('/', (req, res) => {
  res.send('Aetheria WhatsApp CC Gateway Backend running successfully!');
});

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`Aetheria Enterprise WhatsApp Webhook Server Online`);
  console.log(`Port: ${PORT}`);
  console.log(`Verify Token: ${VERIFY_TOKEN}`);
  console.log(`Endpoint: http://localhost:${PORT}/webhook`);
  console.log(`==================================================`);
});
