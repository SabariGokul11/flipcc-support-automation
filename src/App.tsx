import { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  Phone, 
  Globe, 
  Mail, 
  Send, 
  Cpu, 
  BarChart3, 
  GitFork, 
  ShieldCheck, 
  Layers, 
  AlertTriangle, 
  RefreshCw, 
  Ticket, 
  FileText, 
  Server, 
  UserCheck, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX,
  History,
  Lock,
  Sparkles
} from 'lucide-react';
import type { 
  Channel, 
  CustomerSession, 
  FreshdeskTicket, 
  ZoomCCEscalation, 
  APILog, 
  SystemMetrics 
} from './types';
import { LLMEngine } from './services/llmEngine';
import type { AIExecutionTrace } from './services/llmEngine';
import { MemoryManager } from './services/memoryManager';
import { APIOrchestrator } from './services/apiOrchestrator';
import { FreshdeskService } from './services/freshdeskService';
import { ZoomContactCenterService } from './services/zoomContactCenter';
import { SecurityManager } from './services/securityManager';
import type { AuditLogEntry } from './services/securityManager';
import { AnalyticsMonitor } from './services/analyticsMonitor';

export default function App() {
  const [activeTab, setActiveTab] = useState<'simulator' | 'visualizer' | 'analytics' | 'blueprints'>('simulator');
  const [selectedChannel, setSelectedChannel] = useState<Channel>('whatsapp');
  
  // Simulation Session State
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [currentTrace, setCurrentTrace] = useState<AIExecutionTrace | null>(null);
  
  // Custom Heuristic Tweaks for Simulator
  const [repeatComplaintsCount, setRepeatComplaintsCount] = useState(2);
  const [priorityTier, setPriorityTier] = useState<'Standard' | 'Silver' | 'Gold' | 'Platinum'>('Gold');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [simulateApiFailures, setSimulateApiFailures] = useState(false);

  // Live updates from services
  const [metrics, setMetrics] = useState<SystemMetrics>(AnalyticsMonitor.getMetrics());
  const [tickets, setTickets] = useState<FreshdeskTicket[]>([]);
  const [escalations, setEscalations] = useState<ZoomCCEscalation[]>([]);
  const [apiLogs, setApiLogs] = useState<APILog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Voice channel specific simulator variables
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize session and wire listener hooks
  useEffect(() => {
    // 1. Establish session
    const activeSession = MemoryManager.getOrCreateSession(selectedChannel);
    activeSession.priority = priorityTier;
    activeSession.previousComplaintsCount = repeatComplaintsCount;
    activeSession.preferredLanguage = preferredLanguage;
    setSession({ ...activeSession });

    // 2. Fetch history
    setTickets([...FreshdeskService.getTickets()]);
    setEscalations([...ZoomContactCenterService.getEscalationsQueue()]);
    setApiLogs([...APIOrchestrator.getLogs()]);
    setAuditLogs([...SecurityManager.getAuditLogs()]);

    // 3. Connect service callbacks for real-time reactivity
    AnalyticsMonitor.setOnMetricsUpdated((updatedMetrics) => {
      setMetrics(updatedMetrics);
    });

    FreshdeskService.setOnTicketCreated((newTicket) => {
      setTickets(prev => [newTicket, ...prev]);
    });

    ZoomContactCenterService.setOnEscalationTriggered((newEscalation) => {
      setEscalations(prev => {
        const filtered = prev.filter(e => e.escalationId !== newEscalation.escalationId);
        return [newEscalation, ...filtered];
      });
    });

    APIOrchestrator.setOnLogAdded((newLog) => {
      setApiLogs(prev => [newLog, ...prev]);
    });

    SecurityManager.setOnAuditLogAdded((newAudit) => {
      setAuditLogs(prev => [newAudit, ...prev]);
    });

  }, [selectedChannel]);

  // Sync simulator tweaks back to memory session
  useEffect(() => {
    if (session) {
      session.priority = priorityTier;
      session.previousComplaintsCount = repeatComplaintsCount;
      session.preferredLanguage = preferredLanguage;
      MemoryManager.setPreviousComplaints(selectedChannel, session.sessionId, repeatComplaintsCount);
      setSession({ ...session });
    }
  }, [repeatComplaintsCount, priorityTier, preferredLanguage]);

  // Auto-scroll chats to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.history, isProcessing]);

  // Main interaction sender logic
  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isProcessing || !session) return;

    setIsProcessing(true);
    setInputValue('');
    setCurrentTrace(null);
    
    // Simulate pipeline traversal visualizer delay
    const steps = ['gateway', 'security', 'nlp', 'rag', 'llm', 'api', 'freshdesk', 'zoom', 'complete'];
    
    for (let i = 0; i < steps.length; i++) {
      setActiveNode(steps[i]);
      // Small visual pause per pipeline node
      await new Promise(resolve => setTimeout(resolve, i === 4 ? 300 : 150));
    }

    try {
      // Set orchestrator transient failure config if toggled
      APIOrchestrator.simulateFailures = simulateApiFailures;
      
      // Temporarily inject order query details
      const responseTrace = await LLMEngine.processMessage(session, text);
      setCurrentTrace(responseTrace);

      // Trigger TTS simulation for Voice call channel
      if (selectedChannel === 'voice') {
        setIsSpeaking(true);
        setTimeout(() => setIsSpeaking(false), 3000);
      }

    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(false);
      setActiveNode(null);
      // Re-fetch state
      setSession({ ...MemoryManager.getOrCreateSession(selectedChannel) });
    }
  };

  // Preset Scenario Loaders
  const runScenario1 = () => {
    handleSendMessage("My order OD8293740291 containing the iPhone was supposed to be delivered yesterday but it hasn't arrived. Where is my package? I am very frustrated.");
  };

  const runScenario2 = () => {
    // Increment repeat complaints to trigger critical path
    setRepeatComplaintsCount(3);
    setTimeout(() => {
      handleSendMessage("Where is my support update?! This is my third complaint about my charged transaction, you guys are a complete fraud! I want to talk to a human manager immediately!");
    }, 100);
  };

  const runScenario3 = () => {
    handleSendMessage("I want a refund of Rs. 8499 for my returned Shoes under order ID OD4820194820 immediately.");
  };

  const runScenarioExpiredRefund = () => {
    handleSendMessage("I want to refund my Sony Headphones order OD1928374615 because they are uncomfortable.");
  };

  const resetAllSimulatorData = () => {
    MemoryManager.clearSessions();
    AnalyticsMonitor.resetMetrics();
    ZoomContactCenterService.resetAgentsPool();
    setTickets([]);
    setEscalations([]);
    setApiLogs([]);
    setAuditLogs([]);
    setCurrentTrace(null);
    setRepeatComplaintsCount(2);
    setPriorityTier('Gold');
    setSimulateApiFailures(false);
    
    // Trigger session reset
    const activeSession = MemoryManager.getOrCreateSession(selectedChannel);
    setSession({ ...activeSession });
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar glass-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: 'linear-gradient(135deg, hsl(var(--accent-blue)) 0%, hsl(var(--accent-purple)) 100%)',
            width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Cpu size={20} color="white" />
          </div>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '-0.03em' }}>
              <span className="gradient-text">Aetheria</span>
            </h3>
            <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase' }}>
              Enterprise Support AI
            </span>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
          <button 
            className={`btn-primary`} 
            style={{ 
              justifyContent: 'flex-start',
              background: activeTab === 'simulator' ? '' : 'transparent',
              border: activeTab === 'simulator' ? '' : '1px solid transparent',
              color: activeTab === 'simulator' ? 'white' : 'hsl(var(--text-secondary))'
            }}
            onClick={() => setActiveTab('simulator')}
          >
            <MessageSquare size={18} />
            <span>AI Live Simulator</span>
          </button>
          
          <button 
            className={`btn-primary`} 
            style={{ 
              justifyContent: 'flex-start',
              background: activeTab === 'visualizer' ? '' : 'transparent',
              border: activeTab === 'visualizer' ? '' : '1px solid transparent',
              color: activeTab === 'visualizer' ? 'white' : 'hsl(var(--text-secondary))'
            }}
            onClick={() => setActiveTab('visualizer')}
          >
            <GitFork size={18} />
            <span>Flow Pipeline</span>
          </button>

          <button 
            className={`btn-primary`} 
            style={{ 
              justifyContent: 'flex-start',
              background: activeTab === 'analytics' ? '' : 'transparent',
              border: activeTab === 'analytics' ? '' : '1px solid transparent',
              color: activeTab === 'analytics' ? 'white' : 'hsl(var(--text-secondary))'
            }}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart3 size={18} />
            <span>SLA & Metrics</span>
          </button>

          <button 
            className={`btn-primary`} 
            style={{ 
              justifyContent: 'flex-start',
              background: activeTab === 'blueprints' ? '' : 'transparent',
              border: activeTab === 'blueprints' ? '' : '1px solid transparent',
              color: activeTab === 'blueprints' ? 'white' : 'hsl(var(--text-secondary))'
            }}
            onClick={() => setActiveTab('blueprints')}
          >
            <Layers size={18} />
            <span>Blueprint Sheets</span>
          </button>
        </nav>

        {/* Global Control Tweaks */}
        <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem' }}>
          <span style={{ fontWeight: 600, color: 'hsl(var(--text-secondary))', borderBottom: '1px solid hsl(var(--glass-border))', paddingBottom: '6px' }}>
            Simulator Controller
          </span>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem' }}>Customer Profile Tier</label>
            <select 
              value={priorityTier} 
              onChange={(e) => setPriorityTier(e.target.value as any)}
              style={{ background: '#1a1a24', color: 'white', border: '1px solid #333344', padding: '6px', borderRadius: '6px' }}
            >
              <option value="Standard">Standard (Tier 3)</option>
              <option value="Silver">Silver VIP (Tier 2)</option>
              <option value="Gold">Gold VIP (Tier 1)</option>
              <option value="Platinum">Platinum VIP (VIP Elite)</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <label style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem' }}>Repeat Complaints</label>
              <span style={{ fontWeight: 600, color: repeatComplaintsCount >= 3 ? 'coral' : 'white' }}>{repeatComplaintsCount}</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max="5" 
              value={repeatComplaintsCount} 
              onChange={(e) => setRepeatComplaintsCount(parseInt(e.target.value))}
              style={{ accentColor: 'hsl(var(--accent-blue))' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem' }}>Preferred Language</label>
            <select 
              value={preferredLanguage} 
              onChange={(e) => setPreferredLanguage(e.target.value)}
              style={{ background: '#1a1a24', color: 'white', border: '1px solid #333344', padding: '6px', borderRadius: '6px' }}
            >
              <option value="English">English</option>
              <option value="Hindi/Hinglish">Hindi / Hinglish</option>
              <option value="Tamil">Tamil</option>
              <option value="Kannada">Kannada</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
            <input 
              type="checkbox" 
              id="simulateFailCheck" 
              checked={simulateApiFailures}
              onChange={(e) => setSimulateApiFailures(e.target.checked)}
              style={{ accentColor: 'hsl(var(--accent-crimson))' }}
            />
            <label htmlFor="simulateFailCheck" style={{ color: 'coral', fontSize: '0.75rem', fontWeight: 500, cursor: 'pointer' }}>
              Simulate API Outages
            </label>
          </div>

          <button 
            className="btn-primary" 
            style={{ background: 'hsl(var(--accent-crimson) / 0.15)', border: '1px solid hsl(var(--accent-crimson) / 0.3)', color: 'hsl(var(--accent-crimson))', padding: '8px', fontSize: '0.75rem', marginTop: '4px' }}
            onClick={resetAllSimulatorData}
          >
            <RefreshCw size={12} />
            <span>Reset Simulation</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <main className="main-content">
        
        {/* Header bar */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid hsl(var(--glass-border))', paddingBottom: '16px' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>
              <span className="gradient-text-accent">FlipCC Support Automation Console</span>
            </h1>
            <p style={{ color: 'hsl(var(--text-secondary))', fontSize: '0.85rem', marginTop: '4px' }}>
              Enterprise Orchestration System leveraging Zoom Contact Center, Generative Reasoning, and RAG.
            </p>
          </div>

          {/* Quick Stats on header */}
          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))', fontWeight: 600 }}>FCR ACCURACY</span>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'hsl(var(--accent-emerald))' }}>{metrics.firstContactResolutionRate}%</span>
            </div>
            <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))', fontWeight: 600 }}>ZOOM ESCALATION</span>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'coral' }}>{metrics.escalationRate}%</span>
            </div>
          </div>
        </header>

        {/* Tab content conditional render */}

        {/* 1. INTERACTIVE LIVE SIMULATOR */}
        {activeTab === 'simulator' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(350px, 1fr) minmax(350px, 1.25fr)', gap: '24px', alignItems: 'start' }}>
            
            {/* Left Panel: Phone Simulator & Channels selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Channel Selector pills */}
              <div className="glass-panel" style={{ padding: '8px', display: 'flex', gap: '6px', overflowX: 'auto' }}>
                <button 
                  onClick={() => setSelectedChannel('whatsapp')}
                  className={`btn-primary`}
                  style={{
                    flex: 1, padding: '8px', fontSize: '0.8rem',
                    background: selectedChannel === 'whatsapp' ? 'hsl(var(--accent-emerald))' : 'transparent',
                    border: 'none', color: selectedChannel === 'whatsapp' ? 'white' : 'hsl(var(--text-secondary))'
                  }}
                >
                  <MessageSquare size={14} />
                  <span>WhatsApp</span>
                </button>
                <button 
                  onClick={() => setSelectedChannel('webchat')}
                  className={`btn-primary`}
                  style={{
                    flex: 1, padding: '8px', fontSize: '0.8rem',
                    background: selectedChannel === 'webchat' ? 'hsl(var(--accent-blue))' : 'transparent',
                    border: 'none', color: selectedChannel === 'webchat' ? 'white' : 'hsl(var(--text-secondary))'
                  }}
                >
                  <Globe size={14} />
                  <span>Web Chat</span>
                </button>
                <button 
                  onClick={() => setSelectedChannel('voice')}
                  className={`btn-primary`}
                  style={{
                    flex: 1, padding: '8px', fontSize: '0.8rem',
                    background: selectedChannel === 'voice' ? 'coral' : 'transparent',
                    border: 'none', color: selectedChannel === 'voice' ? 'white' : 'hsl(var(--text-secondary))'
                  }}
                >
                  <Phone size={14} />
                  <span>Zoom Voice</span>
                </button>
                <button 
                  onClick={() => setSelectedChannel('email')}
                  className={`btn-primary`}
                  style={{
                    flex: 1, padding: '8px', fontSize: '0.8rem',
                    background: selectedChannel === 'email' ? 'hsl(var(--accent-purple))' : 'transparent',
                    border: 'none', color: selectedChannel === 'email' ? 'white' : 'hsl(var(--text-secondary))'
                  }}
                >
                  <Mail size={14} />
                  <span>Email</span>
                </button>
              </div>

              {/* Quick Scenarios Trigger panel */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(var(--text-secondary))', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={14} color="gold" />
                  <span>Choose Test Scenarios</span>
                </span>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button 
                    onClick={runScenario1} 
                    className="glass-panel glow-card" 
                    style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', fontSize: '0.75rem', textAlign: 'left', border: '1px solid #333344', cursor: 'pointer', borderRadius: '10px' }}
                  >
                    <div style={{ fontWeight: 600, color: 'hsl(var(--accent-blue))', marginBottom: '4px' }}>Scenario 1: Delivery Delay</div>
                    <div style={{ color: 'hsl(var(--text-muted))', lineHeight: '1.2' }}>Checks ETA, looks up RAG SLA rules, auto-updates logistics priority.</div>
                  </button>

                  <button 
                    onClick={runScenario2} 
                    className="glass-panel glow-card" 
                    style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', fontSize: '0.75rem', textAlign: 'left', border: '1px solid #333344', cursor: 'pointer', borderRadius: '10px' }}
                  >
                    <div style={{ fontWeight: 600, color: 'coral', marginBottom: '4px' }}>Scenario 2: Escalation Trigger</div>
                    <div style={{ color: 'hsl(var(--text-muted))', lineHeight: '1.2' }}>Sentiment=Angry, Repeat complaint=3x, triggers instant handoff to Zoom CC.</div>
                  </button>

                  <button 
                    onClick={runScenario3} 
                    className="glass-panel glow-card" 
                    style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', fontSize: '0.75rem', textAlign: 'left', border: '1px solid #333344', cursor: 'pointer', borderRadius: '10px' }}
                  >
                    <div style={{ fontWeight: 600, color: 'hsl(var(--accent-emerald))', marginBottom: '4px' }}>Scenario 3: Refund Process</div>
                    <div style={{ color: 'hsl(var(--text-muted))', lineHeight: '1.2' }}>Validates 7-day window, executes Payment API, auto-registers Freshdesk ticket.</div>
                  </button>

                  <button 
                    onClick={runScenarioExpiredRefund} 
                    className="glass-panel glow-card" 
                    style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', fontSize: '0.75rem', textAlign: 'left', border: '1px solid #333344', cursor: 'pointer', borderRadius: '10px' }}
                  >
                    <div style={{ fontWeight: 600, color: 'hsl(var(--accent-purple))', marginBottom: '4px' }}>Scenario 4: Expired Refund</div>
                    <div style={{ color: 'hsl(var(--text-muted))', lineHeight: '1.2' }}>Request past 7-day window. Denies auto-refund, handoff for policy exception.</div>
                  </button>
                </div>
              </div>

              {/* Chat Smartphone container */}
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <div className="phone-simulator">
                  
                  {/* Phone Header */}
                  <div className="phone-header">
                    <div style={{
                      width: '32px', height: '32px', borderRadius: '50%', background: '#3b82f6',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'white', fontSize: '0.8rem'
                    }}>
                      FL
                    </div>
                    <div>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 600 }}>Flipkart CC Smart Bot</h4>
                      <span style={{ fontSize: '0.65rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ width: '6px', height: '6px', background: '#10b981', borderRadius: '50%' }}></span>
                        <span>Omni-Agent Active</span>
                      </span>
                    </div>
                    
                    {/* Voice Call Indicators */}
                    {selectedChannel === 'voice' && (
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                        <button 
                          onClick={() => setIsMuted(!isMuted)} 
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: isMuted ? 'red' : 'white' }}
                        >
                          {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
                        </button>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ color: isSpeaking ? '#10b981' : '#6b7280' }}>
                            {isSpeaking ? <Volume2 size={16} className="node-pulse-emerald" /> : <VolumeX size={16} />}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Phone Message Body */}
                  <div className="phone-messages">
                    {session?.history.length === 0 ? (
                      <div style={{ margin: 'auto', textAlign: 'center', color: 'hsl(var(--text-muted))', padding: '24px' }}>
                        <Cpu size={36} style={{ marginBottom: '12px', opacity: 0.5 }} />
                        <h4 style={{ fontSize: '0.9rem', color: 'hsl(var(--text-secondary))' }}>Start Simulation Interaction</h4>
                        <p style={{ fontSize: '0.75rem', marginTop: '4px' }}>
                          Choose a predefined card above, or type in a message below to test the agent orchestration workflows.
                        </p>
                      </div>
                    ) : (
                      session?.history.map((msg, index) => (
                        <div key={msg.id || index} className={`chat-bubble ${msg.role}`}>
                          {msg.role === 'user' && msg.sentiment && (
                            <div style={{ display: 'flex', gap: '6px', marginBottom: '4px' }}>
                              <span className="badge badge-blue" style={{ fontSize: '0.6rem', padding: '2px 4px' }}>{msg.intent}</span>
                              <span className={`badge ${msg.sentiment === 'Happy' ? 'badge-emerald' : msg.sentiment === 'Neutral' ? 'badge-blue' : 'badge-crimson'}`} style={{ fontSize: '0.6rem', padding: '2px 4px' }}>
                                {msg.sentiment}
                              </span>
                            </div>
                          )}
                          <div style={{ whiteSpace: 'pre-line' }}>{msg.content}</div>
                          <span style={{ fontSize: '0.6rem', color: 'hsl(var(--text-muted))', display: 'block', marginTop: '4px', textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                      ))
                    )}
                    
                    {/* Processing pulse indicator */}
                    {isProcessing && (
                      <div className="chat-bubble assistant" style={{ display: 'flex', gap: '4px', padding: '12px 16px' }}>
                        <span className="node-pulse-blue" style={{ width: '8px', height: '8px', borderRadius: '50%' }}></span>
                        <span className="node-pulse-blue" style={{ width: '8px', height: '8px', borderRadius: '50%', animationDelay: '0.2s' }}></span>
                        <span className="node-pulse-blue" style={{ width: '8px', height: '8px', borderRadius: '50%', animationDelay: '0.4s' }}></span>
                      </div>
                    )}
                  </div>

                  {/* Phone input area */}
                  <div className="phone-footer">
                    <input 
                      type="text" 
                      placeholder={selectedChannel === 'voice' ? "Speak to AI (simulate voice text)..." : "Type message here..."}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(inputValue)}
                      disabled={isProcessing}
                      style={{
                        flex: 1, background: '#0a0a0f', border: '1px solid #222233', color: 'white',
                        padding: '10px 14px', borderRadius: '20px', fontSize: '0.85rem', outline: 'none'
                      }}
                    />
                    <button 
                      onClick={() => handleSendMessage(inputValue)}
                      disabled={isProcessing || !inputValue.trim()}
                      style={{
                        width: '36px', height: '36px', borderRadius: '50%', border: 'none',
                        background: 'linear-gradient(135deg, hsl(var(--accent-blue)) 0%, hsl(var(--accent-purple)) 100%)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white'
                      }}
                    >
                      <Send size={16} />
                    </button>
                  </div>

                </div>
              </div>

            </div>

            {/* Right Panel: Live Pipeline Execution Trace */}
            <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', height: '700px', overflowY: 'auto' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid hsl(var(--glass-border))', paddingBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Cpu size={18} color="gold" />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>AI Execution System Trace</h3>
                </div>
                {isProcessing && (
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--accent-blue))', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <RefreshCw size={12} className="flow-connector-active" style={{ animation: 'spin 2s linear infinite' }} />
                    <span>Processing Pipeline...</span>
                  </span>
                )}
              </div>

              {currentTrace ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '0.85rem' }}>
                  
                  {/* PII Masking box */}
                  <div className="glass-panel" style={{ padding: '12px', background: 'rgba(255,255,255,0.01)', borderLeft: '3px solid hsl(var(--accent-blue))' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'hsl(var(--accent-blue))', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                      <Lock size={12} />
                      <span>Security Shield Redaction (GDPR)</span>
                    </div>
                    <div style={{ fontStyle: 'italic', marginTop: '6px', color: 'hsl(var(--text-secondary))' }}>
                      " {currentTrace.maskedMessage} "
                    </div>
                  </div>

                  {/* NLP Detections */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="glass-panel" style={{ padding: '12px' }}>
                      <div style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem', fontWeight: 500 }}>CLASSIFIED INTENT</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                        <span className="badge badge-blue" style={{ fontSize: '0.8rem' }}>{currentTrace.nlpResult.intent}</span>
                        <span style={{ color: 'hsl(var(--text-muted))', fontSize: '0.7rem' }}>({(currentTrace.nlpResult.confidence * 100).toFixed(0)}% conf)</span>
                      </div>
                    </div>

                    <div className="glass-panel" style={{ padding: '12px' }}>
                      <div style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem', fontWeight: 500 }}>EXTRACTED SENTIMENT</div>
                      <div style={{ marginTop: '4px' }}>
                        <span className={`badge ${
                          currentTrace.nlpResult.sentiment === 'Happy' ? 'badge-emerald' : 
                          currentTrace.nlpResult.sentiment === 'Neutral' ? 'badge-blue' : 
                          'badge-crimson'
                        }`} style={{ fontSize: '0.8rem' }}>
                          {currentTrace.nlpResult.sentiment}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Entities Extracted */}
                  <div className="glass-panel" style={{ padding: '12px' }}>
                    <div style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem', fontWeight: 500, marginBottom: '6px' }}>SEMANTIC ENTITIES EXTRACTED</div>
                    {Object.keys(currentTrace.nlpResult.entities).length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', fontStyle: 'italic' }}>No order tokens or products parsed.</span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {Object.entries(currentTrace.nlpResult.entities).map(([key, val]) => (
                          <span key={key} style={{ background: '#1c1c28', border: '1px solid #333348', color: 'white', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem' }}>
                            <strong style={{ color: 'gold' }}>{key}</strong>: {val}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* RAG Knowledge source */}
                  <div className="glass-panel" style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'hsl(var(--accent-purple))', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '8px' }}>
                      <FileText size={12} />
                      <span>RAG Policy Retrieval Chunks</span>
                    </div>
                    {currentTrace.retrievedPolicies.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', fontStyle: 'italic' }}>No database search triggered.</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {currentTrace.retrievedPolicies.map(doc => (
                          <div key={doc.id} style={{ background: 'rgba(255,255,255,0.01)', padding: '8px', border: '1px solid #2d2d3d', borderRadius: '8px' }}>
                            <div style={{ fontWeight: 600, color: 'white', fontSize: '0.75rem' }}>{doc.title} ({doc.id})</div>
                            <p style={{ color: 'hsl(var(--text-secondary))', fontSize: '0.7rem', marginTop: '2px', lineHeight: '1.3' }}>{doc.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* API Calls Triggered */}
                  <div className="glass-panel" style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'hsl(var(--accent-emerald))', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '8px' }}>
                      <Server size={12} />
                      <span>API Integration Routers</span>
                    </div>
                    {currentTrace.apiCalls.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', fontStyle: 'italic' }}>No external backend calls.</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {currentTrace.apiCalls.map((call, i) => (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.15)', padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}>
                            <span style={{ color: '#10b981', fontWeight: 700 }}>CALL</span>
                            <span style={{ color: 'white' }}>{call}</span>
                            <span className="badge badge-emerald" style={{ marginLeft: 'auto', fontSize: '0.6rem', padding: '2px 4px' }}>200 OK</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Freshdesk Actions */}
                  {currentTrace.freshdeskTicketId && (
                    <div className="glass-panel" style={{ padding: '12px', borderLeft: '3px solid hsl(var(--accent-purple))' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'hsl(var(--accent-purple))', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                        <Ticket size={12} />
                        <span>Freshdesk CRM Synchronization</span>
                      </div>
                      <div style={{ marginTop: '6px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ fontWeight: 500 }}>Ticket Created:</span>
                        <span style={{ color: 'white', fontWeight: 600, background: '#252538', padding: '2px 6px', borderRadius: '4px' }}>
                          {currentTrace.freshdeskTicketId}
                        </span>
                        <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>SYNC SUCCESS</span>
                      </div>
                    </div>
                  )}

                  {/* Zoom CC Escapade */}
                  {currentTrace.zoomCCEscalated && (
                    <div className="glass-panel" style={{ padding: '12px', borderLeft: '3px solid coral' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'coral', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                        <AlertTriangle size={12} />
                        <span>Zoom CC Escalation Triggered</span>
                      </div>
                      <p style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))', marginTop: '4px', lineHeight: '1.3' }}>
                        Conversation parameters exceeded support guardrails. The session has been securely bridged to the **{currentTrace.zoomCCQueue}** queue with full conversation payload summary.
                      </p>
                    </div>
                  )}

                </div>
              ) : (
                <div style={{ margin: 'auto', textAlign: 'center', color: 'hsl(var(--text-muted))', padding: '40px' }}>
                  <History size={28} style={{ marginBottom: '8px', opacity: 0.5 }} />
                  <p>Send a message in the left simulator to populate the live compiler trace logs.</p>
                </div>
              )}

            </div>

          </div>
        )}

        {/* 2. SYSTEM PIPELINE VISUALIZER */}
        {activeTab === 'visualizer' && (
          <div className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Real-Time Architecture Map</h3>
              <p style={{ color: 'hsl(var(--text-secondary))', fontSize: '0.85rem', marginTop: '4px' }}>
                Operational representation of the system pipeline. Active nodes pulse dynamically as message packets traverse the system.
              </p>
            </div>

            {/* Pipeline Visual Container */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '40px', alignItems: 'center', margin: '20px 0', position: 'relative' }}>
              
              {/* Row 1: Omni Input */}
              <div style={{ display: 'flex', gap: '40px', zIndex: 2 }}>
                <div className={`glass-panel glow-card ${activeNode === 'gateway' ? 'node-pulse-blue' : ''}`} style={{ padding: '16px 24px', width: '220px', textAlign: 'center' }}>
                  <Globe size={20} color="#3b82f6" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>Omnichannel Gateway</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>WhatsApp/Voice/Web</span>
                </div>
                
                <div className={`glass-panel glow-card ${activeNode === 'security' ? 'node-pulse-blue' : ''}`} style={{ padding: '16px 24px', width: '220px', textAlign: 'center' }}>
                  <Lock size={20} color="#10b981" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>Security Redactor</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>GDPR PII Masking</span>
                </div>
              </div>

              {/* Row 2: NLP engine */}
              <div className={`glass-panel glow-card ${activeNode === 'nlp' ? 'node-pulse-purple' : ''}`} style={{ padding: '16px 24px', width: '220px', textAlign: 'center', zIndex: 2 }}>
                <Cpu size={20} color="#a855f7" style={{ marginBottom: '8px' }} />
                <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>NLP Classifiers</h4>
                <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Intent, Sentiment, Entities</span>
              </div>

              {/* Row 3: RAG & LLM Engine core */}
              <div style={{ display: 'flex', gap: '60px', zIndex: 2 }}>
                
                <div className={`glass-panel glow-card ${activeNode === 'rag' ? 'node-pulse-amber' : ''}`} style={{ padding: '16px 24px', width: '200px', textAlign: 'center' }}>
                  <FileText size={20} color="#fbbf24" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>RAG Policy Store</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Vector FAQ Chunking</span>
                </div>

                <div className={`glass-panel glow-card ${activeNode === 'llm' ? 'node-pulse-purple' : ''}`} style={{ padding: '16px 24px', width: '240px', textAlign: 'center' }}>
                  <Sparkles size={20} color="#a855f7" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>LLM Decision Core</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Generative Context Reasoning</span>
                </div>

                <div className={`glass-panel glow-card ${activeNode === 'api' ? 'node-pulse-emerald' : ''}`} style={{ padding: '16px 24px', width: '200px', textAlign: 'center' }}>
                  <Server size={20} color="#10b981" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>API Orchestrator</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>3x Retries / Failover OMS</span>
                </div>

              </div>

              {/* Row 4: Integrations */}
              <div style={{ display: 'flex', gap: '40px', zIndex: 2 }}>
                <div className={`glass-panel glow-card ${activeNode === 'freshdesk' ? 'node-pulse-purple' : ''}`} style={{ padding: '16px 24px', width: '220px', textAlign: 'center' }}>
                  <Ticket size={20} color="#a855f7" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>Freshdesk CRM Sync</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Auto-Ticketing & Priority</span>
                </div>

                <div className={`glass-panel glow-card ${activeNode === 'zoom' ? 'node-pulse-crimson' : ''}`} style={{ padding: '16px 24px', width: '220px', textAlign: 'center' }}>
                  <Phone size={20} color="#f43f5e" style={{ marginBottom: '8px' }} />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>Zoom Contact Center</h4>
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Live Call Handoff Engine</span>
                </div>
              </div>

              {/* Decorative flow lines drawing */}
              <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}>
                <defs>
                  <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#333344" />
                  </marker>
                </defs>
                {/* SVG connection lines will render simple paths linking coordinates */}
              </svg>

            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'rgba(255,255,255,0.01)', border: '1px dashed #333348', display: 'flex', gap: '12px', alignItems: 'center' }}>
              <Cpu size={20} color="gold" />
              <p style={{ fontSize: '0.8rem', color: 'hsl(var(--text-secondary))' }}>
                <strong>Trace Highlight Mechanism</strong>: During processing, state triggers map active coordinates instantly. If confidence falls below 75% or customer sentiment turns angry, the controller automatically bypasses LLM and activates the **Zoom Contact Center** handoff queue with comprehensive call data.
              </p>
            </div>

          </div>
        )}

        {/* 3. SLA & ANALYTICS METRICS */}
        {activeTab === 'analytics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* KPI Counts Grid */}
            <div className="dashboard-grid">
              
              <div className="glass-panel kpi-card">
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase' }}>First Contact Resolution</span>
                  <div className="kpi-value" style={{ color: 'hsl(var(--accent-emerald))' }}>{metrics.firstContactResolutionRate}%</div>
                  <span style={{ fontSize: '0.7rem', color: '#10b981' }}>+2.4% vs industry baseline</span>
                </div>
                <UserCheck size={28} color="#10b981" />
              </div>

              <div className="glass-panel kpi-card">
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase' }}>Avg Resolution Speed</span>
                  <div className="kpi-value" style={{ color: 'hsl(var(--accent-blue))' }}>{metrics.avgResolutionTimeMinutes}m</div>
                  <span style={{ fontSize: '0.7rem', color: '#3b82f6' }}>-12 mins under SLA</span>
                </div>
                <History size={28} color="#3b82f6" />
              </div>

              <div className="glass-panel kpi-card">
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase' }}>Zoom CC Escalation Rate</span>
                  <div className="kpi-value" style={{ color: 'coral' }}>{metrics.escalationRate}%</div>
                  <span style={{ fontSize: '0.7rem', color: 'coral' }}>Strict guardrails active</span>
                </div>
                <Phone size={28} color="coral" />
              </div>

              <div className="glass-panel kpi-card">
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase' }}>API Success Rate</span>
                  <div className="kpi-value" style={{ color: 'gold' }}>{metrics.apiSuccessRate}%</div>
                  <span style={{ fontSize: '0.7rem', color: 'gold' }}>{metrics.failedWorkflowsCount} failed workflows logged</span>
                </div>
                <Server size={28} color="gold" />
              </div>

            </div>

            {/* Charts row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              
              {/* Sentiment trend bar chart */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '16px' }}>Customer Sentiment Trends (Simulation Data)</h4>
                
                <div className="custom-bar-chart">
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ height: `${Math.min(100, metrics.sentimentTrends.Happy * 8)}px`, background: 'hsl(var(--accent-emerald))' }}>
                      <span className="chart-bar-value">{metrics.sentimentTrends.Happy}</span>
                    </div>
                    <span className="chart-label">Happy</span>
                  </div>
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ height: `${Math.min(100, metrics.sentimentTrends.Neutral * 8)}px`, background: 'hsl(var(--accent-blue))' }}>
                      <span className="chart-bar-value">{metrics.sentimentTrends.Neutral}</span>
                    </div>
                    <span className="chart-label">Neutral</span>
                  </div>
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ height: `${Math.min(100, metrics.sentimentTrends.Frustrated * 8)}px`, background: 'hsl(var(--accent-amber))' }}>
                      <span className="chart-bar-value">{metrics.sentimentTrends.Frustrated}</span>
                    </div>
                    <span className="chart-label">Frustrated</span>
                  </div>
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ height: `${Math.min(100, metrics.sentimentTrends.Angry * 8)}px`, background: 'hsl(var(--accent-crimson))' }}>
                      <span className="chart-bar-value">{metrics.sentimentTrends.Angry}</span>
                    </div>
                    <span className="chart-label">Angry</span>
                  </div>
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ height: `${Math.min(100, metrics.sentimentTrends.EscalationRisk * 8)}px`, background: '#f43f5e' }}>
                      <span className="chart-bar-value">{metrics.sentimentTrends.EscalationRisk}</span>
                    </div>
                    <span className="chart-label">Handoff Risk</span>
                  </div>
                </div>

              </div>

               {/* Zoom agent Queues status */}
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>Zoom Contact Center Queue Monitors</h4>
                
                {/* Live Escalations Queue */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto', marginBottom: '12px', borderBottom: escalations.length > 0 ? '1px dashed #333348' : 'none', paddingBottom: escalations.length > 0 ? '12px' : '0' }}>
                  <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>
                    Live Transfers Queue ({escalations.length})
                  </div>
                  {escalations.length === 0 ? (
                    <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontStyle: 'italic' }}>
                      No active customer voice/chat transfers.
                    </div>
                  ) : (
                    escalations.map(e => (
                      <div key={e.escalationId} className="glass-panel" style={{ padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(244,63,94,0.05)', border: '1px solid rgba(244,63,94,0.15)' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'white' }}>{e.escalationId} - {e.customerName}</div>
                          <span style={{ fontSize: '0.65rem', color: 'hsl(var(--text-muted))' }}>Queue: {e.agentQueue} | Status: {e.status}</span>
                        </div>
                        <span className="badge badge-crimson" style={{ fontSize: '0.6rem', padding: '2px 6px' }}>
                          {e.assignedAgent ? `Agent: ${e.assignedAgent}` : 'Connecting...'}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>
                  Static Agent Pools
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="glass-panel" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>High-Value Escalations</div>
                      <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Gold/Platinum VIP & Angry Sentiment</span>
                    </div>
                    <span className="badge badge-crimson">Sarah D'Souza (Active)</span>
                  </div>

                  <div className="glass-panel" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Payments & Refunds Specialized</div>
                      <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Billing transaction locks</span>
                    </div>
                    <span className="badge badge-emerald">Priya Nair (Active)</span>
                  </div>

                  <div className="glass-panel" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Logistics Priority Queue</div>
                      <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>Ekart / Delhivery delays</span>
                    </div>
                    <span className="badge badge-blue">Amit Verma (Active)</span>
                  </div>
                </div>

              </div>

            </div>

            {/* Freshdesk Ticket and API Logs Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: '24px' }}>
              
              {/* Freshdesk Ticket Lists */}
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyItems: 'center', gap: '8px' }}>
                  <Ticket size={18} color="#a855f7" />
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Active Freshdesk Ticketing Dashboard</h4>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '350px', overflowY: 'auto' }}>
                  {tickets.length === 0 ? (
                    <div style={{ margin: 'auto', textAlign: 'center', color: 'hsl(var(--text-muted))', padding: '30px' }}>
                      No tickets generated during this session.
                    </div>
                  ) : (
                    tickets.map(t => (
                      <div key={t.ticketId} style={{ background: '#13131c', border: '1px solid #272738', borderRadius: '10px', padding: '14px', position: 'relative' }}>
                        <div style={{ display: 'flex', justifyItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'white' }}>{t.ticketId}</span>
                          <span className={`badge ${
                            t.priority === 'Critical' ? 'badge-crimson' : 
                            t.priority === 'High' ? 'badge-amber' : 
                            'badge-blue'
                          }`} style={{ fontSize: '0.65rem' }}>
                            {t.priority}
                          </span>
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.8rem', color: '#9e9eb3', marginTop: '6px' }}>{t.title}</div>
                        <p style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', marginTop: '4px', lineHeight: '1.3' }}>
                          <strong>AI Summary</strong>: {t.aiSummary}
                        </p>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                          <span style={{ fontSize: '0.65rem', background: '#20202e', padding: '2px 6px', borderRadius: '4px', color: 'gold' }}>Dept: {t.assignedDepartment}</span>
                          <span style={{ fontSize: '0.65rem', background: '#20202e', padding: '2px 6px', borderRadius: '4px', color: 'cyan' }}>Mood: {t.sentiment}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* API Orchestrator Live logs */}
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyItems: 'center', gap: '8px' }}>
                  <Server size={18} color="#10b981" />
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>API Gateways Stream Logs</h4>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                  {apiLogs.length === 0 ? (
                    <div style={{ margin: 'auto', textAlign: 'center', color: 'hsl(var(--text-muted))', padding: '30px' }}>
                      No REST transactions logged.
                    </div>
                  ) : (
                    apiLogs.map(l => (
                      <div key={l.id} style={{ background: '#111116', border: '1px solid #22222e', borderRadius: '8px', padding: '10px', fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            <span style={{ 
                              color: l.status === 200 ? '#10b981' : 'coral', 
                              fontWeight: 700, 
                              background: l.status === 200 ? 'rgba(16,185,129,0.1)' : 'rgba(251,191,36,0.1)', 
                              padding: '2px 6px', 
                              borderRadius: '4px' 
                            }}>
                              {l.method}
                            </span>
                            <span style={{ color: 'white', fontWeight: 600 }}>{l.apiName}</span>
                          </div>
                          <span style={{ color: l.status === 200 ? '#10b981' : 'coral' }}>{l.status}</span>
                        </div>
                        <div style={{ color: 'hsl(var(--text-muted))', marginTop: '4px', overflowX: 'auto' }}>{l.url}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'hsl(var(--text-muted))', fontSize: '0.65rem', marginTop: '6px' }}>
                          <span>Latency: {l.latencyMs}ms</span>
                          <span>Retries: {l.retryCount}</span>
                          {l.isFallbackTriggered && <span style={{ color: 'red' }}>FALLBACK ACTIVE</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* GDPR audit logs */}
            <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyItems: 'center', gap: '8px' }}>
                <ShieldCheck size={18} color="#10b981" />
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>GDPR Compliance Secure Audit Logs</h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '200px', overflowY: 'auto' }}>
                {auditLogs.length === 0 ? (
                  <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', fontStyle: 'italic', textAlign: 'center', padding: '20px' }}>No secure access audits logged.</span>
                ) : (
                  auditLogs.map(a => (
                    <div key={a.eventId} style={{ display: 'grid', gridTemplateColumns: '120px 150px 180px 1fr', gap: '12px', background: '#0e0e14', border: '1px solid #22222e', padding: '8px 12px', borderRadius: '6px', fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'cyan' }}>{a.eventId}</span>
                      <span style={{ color: '#888' }}>{new Date(a.timestamp).toLocaleTimeString()}</span>
                      <strong style={{ color: '#10b981' }}>{a.action}</strong>
                      <span style={{ color: 'hsl(var(--text-secondary))' }}>{a.details}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

        {/* 4. COMPREHENSIVE ARCHITECTURE BLUEPRINTS */}
        {activeTab === 'blueprints' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={20} color="gold" />
                <span>Enterprise Architecture Specifications & Blueprints</span>
              </h3>
              <p style={{ color: 'hsl(var(--text-secondary))', fontSize: '0.85rem', marginTop: '6px' }}>
                Detailed parameters, schema structures, and infrastructure configurations mapping the platform's multi-layered architecture.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px' }}>
              
              {/* Prompt engineering card */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', gap: '8px', justifyItems: 'center', borderBottom: '1px solid #333348', paddingBottom: '10px', marginBottom: '14px' }}>
                  <Cpu size={16} color="#a855f7" />
                  <span style={{ fontWeight: 600 }}>Generative AI Prompt Engineering Template</span>
                </div>
                <pre style={{ background: '#09090f', padding: '16px', borderRadius: '10px', color: 'hsl(var(--text-secondary))', fontSize: '0.75rem', overflowX: 'auto', fontFamily: 'var(--font-mono)', border: '1px solid #222233' }}>
{`SYSTEM INSTRUCTION:
You are "Aetheria", the lead customer support reasoning agent representing our enterprise e-commerce platform.
Your core behavior rules dictate how you handle customers:
1. Always maintain a professional, empathetic, and polite tone.
2. Acknowledge user's sentiment levels explicitly (e.g. apologize immediately for Angry/Frustrated moods).
3. Do not invent tracking codes (ODxxxxxxxxxx) or refund values. ONLY state data confirmed via our REST APIs.
4. Verify return window deadlines (7 calendar days since delivery) from RAG vector knowledge base chunks.
5. If confidence falls below 75% or API gateways fail, output "LOW_CONFIDENCE" and bridge to live specialist queues.

CONTEXT WINDOW SPECIFICATIONS:
- Active Channel: {{session.channel}}
- Customer VIP Tier: {{session.priority}}
- Repeat Complaint Index: {{session.previousComplaintsCount}}
- Preferred Language: {{session.preferredLanguage}}
- NLP Extracted Intent: {{nlpResult.intent}}
- RAG Policy References: {{retrievedPolicies.content}}`}
                </pre>
              </div>

              {/* APIs Schemas */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', gap: '8px', justifyItems: 'center', borderBottom: '1px solid #333348', paddingBottom: '10px', marginBottom: '14px' }}>
                  <Server size={16} color="#10b981" />
                  <span style={{ fontWeight: 600 }}>API Router Integration JSON Mappings</span>
                </div>
                <pre style={{ background: '#09090f', padding: '16px', borderRadius: '10px', color: 'hsl(var(--text-secondary))', fontSize: '0.75rem', overflowX: 'auto', fontFamily: 'var(--font-mono)', border: '1px solid #222233' }}>
{`// Freshdesk Auto-Ticketing Payload Mapping
POST /api/v2/tickets
Headers: { "Authorization": "Basic [Encoded_API_Key]", "Content-Type": "application/json" }
Body:
{
  "subject": "[Aetheria AI Autogen] {{nlpResult.intent}} - {{customer.name}}",
  "description": "Conversation summary context automatically updated...",
  "priority": "{{priorityCalc(nlpResult.sentiment, order.price)}}", // 1=Low, 2=Medium, 3=High, 4=Urgent
  "status": 2, // Open
  "custom_fields": {
    "cf_sentiment_label": "{{nlpResult.sentiment}}",
    "cf_extracted_order_id": "{{nlpResult.entities.OrderID}}",
    "cf_urgency_factor": "{{session.previousComplaintsCount}}"
  }
}

// Zoom Contact Center Live Handoff Event Webhook
POST /v2/contact_center/interactions/transfers
Body:
{
  "interaction_id": "{{session.sessionId}}",
  "source_channel": "{{session.channel}}",
  "target_queue_id": "Q_ELITE_HIGH_VALUE_ESCALATIONS",
  "context_payload": {
    "customer_name": "{{session.customerName}}",
    "vip_tier": "{{session.priority}}",
    "intent_context": "{{nlpResult.intent}}",
    "sentiment_level": "{{nlpResult.sentiment}}",
    "ticket_reference": "{{freshdeskTicketId}}",
    "ai_generated_summary": "Customer has raised their 3rd complaint regarding refund OD8293740291."
  }
}`}
                </pre>
              </div>

              {/* Deployment architecture info */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', gap: '8px', justifyItems: 'center', borderBottom: '1px solid #333348', paddingBottom: '10px', marginBottom: '14px' }}>
                  <Layers size={16} color="coral" />
                  <span style={{ fontWeight: 600 }}>Kubernetes Deployment & Scalability Blueprint</span>
                </div>
                <pre style={{ background: '#09090f', padding: '16px', borderRadius: '10px', color: 'hsl(var(--text-secondary))', fontSize: '0.75rem', overflowX: 'auto', fontFamily: 'var(--font-mono)', border: '1px solid #222233' }}>
{`# multi-region deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: customer-support-orchestrator
  namespace: flipcc-core
spec:
  replicas: 12
  selector:
    matchLabels:
      app: support-orchestrator
  template:
    metadata:
      labels:
        app: support-orchestrator
    spec:
      containers:
      - name: orchestrator-node
        image: gcr.io/flipcc-prod/support-orchestrator:v3.1.2
        ports:
        - containerPort: 8080
        resources:
          limits:
            cpu: "2"
            memory: 4Gi
          requests:
            cpu: "500m"
            memory: 1Gi
        env:
        - name: ZOOM_CC_CLIENT_ID
          valueFrom:
            secretKeyRef:
              name: cc-vault
              key: client-id
        - name: FRESHDESK_API_KEY
          valueFrom:
            secretKeyRef:
              name: cc-vault
              key: freshdesk-key`}
                </pre>
              </div>

            </div>

          </div>
        )}

      </main>
    </div>
  );
}
