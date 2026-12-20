import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Command, Copy, Menu, MessageSquare, Plus, Sparkles, Trash2, X } from 'lucide-react';

const STORAGE_KEY = 'common-chat-conversations-v1';

function readConversations() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}

function App() {
  const [conversations, setConversations] = useState(readConversations);
  const [activeId, setActiveId] = useState(() => readConversations()[0]?.id ?? null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const endRef = useRef(null);
  const textareaRef = useRef(null);
  const scrollRef = useRef(null);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const messages = active?.messages ?? [];

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); }, [conversations]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length, loading, activeId]);

  function startNewChat() {
    setActiveId(null);
    setInput('');
    setError('');
    setSidebarOpen(false);
    textareaRef.current?.focus();
  }

  function selectConversation(id) {
    setActiveId(id);
    setInput('');
    setError('');
    setSidebarOpen(false);
  }

  function deleteConversation(event, id) {
    event.stopPropagation();
    setConversations((current) => current.filter((conversation) => conversation.id !== id));
    if (activeId === id) setActiveId(null);
  }

  async function sendMessage(text = input, retry = false) {
    const message = text.trim();
    if (!message || loading) return;
    setError('');
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    const id = activeId ?? crypto.randomUUID();
    const currentConversation = conversations.find((conversation) => conversation.id === id);
    const priorMessages = currentConversation?.messages ?? [];
    const retryingLastUser = retry && priorMessages.at(-1)?.role === 'user' && priorMessages.at(-1)?.text === message;
    const historyMessages = retryingLastUser ? priorMessages.slice(0, -1) : priorMessages;
    const history = historyMessages.map(({ role, text: content }) => ({ role: role === 'assistant' ? 'model' : 'user', text: content }));
    const userMessage = retryingLastUser ? priorMessages.at(-1) : { id: crypto.randomUUID(), role: 'user', text: message, createdAt: Date.now() };
    const conversation = currentConversation ?? {
      id, title: message.length > 34 ? `${message.slice(0, 34).trim()}…` : message,
      createdAt: Date.now(), messages: [],
    };
    const pending = { ...conversation, messages: [...(retryingLastUser ? historyMessages : conversation.messages), userMessage] };
    setActiveId(id);
    setConversations((current) => current.some((item) => item.id === id)
      ? current.map((item) => item.id === id ? pending : item)
      : [pending, ...current]);
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      const assistantMessage = { id: crypto.randomUUID(), role: 'assistant', text: data.reply, createdAt: Date.now() };
      setConversations((current) => current.map((item) => item.id === id
        ? { ...item, messages: [...item.messages, assistantMessage] } : item));
    } catch (requestError) {
      setError(requestError.message || 'Could not reach the server. Check that it is running and try again.');
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  function handleInputKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); }
  }

  function resizeInput(event) {
    event.currentTarget.style.height = 'auto';
    event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 160)}px`;
  }

  function handleScroll() {
    const node = scrollRef.current;
    if (node) setShowScrollButton(node.scrollHeight - node.scrollTop - node.clientHeight > 360);
  }

  async function copyMessage(message) {
    try { await navigator.clipboard.writeText(message.text); setCopiedId(message.id); setTimeout(() => setCopiedId(null), 1600); } catch { setError('Copying is unavailable in this browser.'); }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <a className="brand" href="#" onClick={(event) => { event.preventDefault(); startNewChat(); }} aria-label="Optimus home">
            <span className="brand-mark"><Sparkles size={17} strokeWidth={1.8} /></span><span>optimus</span>
          </a>
          <button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <button className="new-chat" onClick={startNewChat}><Plus size={17} strokeWidth={2} /><span>New conversation</span><kbd><Command size={10} /> K</kbd></button>
        <div className="history-heading">YOUR RECENT <span>{conversations.length || ''}</span></div>
        <div className="history-list">
          {conversations.length === 0 ? <div className="history-empty">Your conversations will appear here.</div> : conversations.map((conversation) => (
            <button key={conversation.id} className={`history-item ${activeId === conversation.id ? 'history-active' : ''}`} onClick={() => selectConversation(conversation.id)}>
              <MessageSquare size={15} /><span className="history-title">{conversation.title}</span>
              <span className="history-actions"><span className="history-count">{conversation.messages.length}</span><span role="button" tabIndex={0} className="delete-chat" aria-label="Delete conversation" onClick={(event) => deleteConversation(event, conversation.id)} onKeyDown={(event) => event.key === 'Enter' && deleteConversation(event, conversation.id)}><Trash2 size={14} /></span></span>
            </button>
          ))}
        </div>
      </aside>
      {sidebarOpen && <button className="sidebar-scrim" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />}

      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={19} /></button>
        </header>

        <section className={`conversation ${messages.length ? 'has-messages' : 'is-empty'}`} onScroll={handleScroll} ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="welcome-wrap">
              <div className="welcome-eyebrow"><span className="eyebrow-sparkle"><Sparkles size={12} /></span> A FRESH PERSPECTIVE, ON DEMAND</div>
              <h1>Good ideas start<br />with <span>a conversation.</span></h1>
              <p className="welcome-subtitle">A little curiosity can take you somewhere wonderful.<br className="desktop-break" /> What’s on your mind today?</p>
            </div>
          ) : (
            <div className="message-list">
              <div className="conversation-date"><span /> TODAY <span /></div>
              {messages.map((message) => (
                <article key={message.id} className={`message message-${message.role}`}>
                  <div className="message-avatar">{message.role === 'assistant' ? <Sparkles size={15} /> : 'Y'}</div>
                  <div className="message-body"><div className="message-label">{message.role === 'assistant' ? 'OPTIMUS' : 'YOU'} <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div><div className="message-text">{message.text}</div>
                    {message.role === 'assistant' && <button className="copy-button" onClick={() => copyMessage(message)} aria-label="Copy response">{copiedId === message.id ? <Check size={14} /> : <Copy size={14} />}<span>{copiedId === message.id ? 'Copied' : 'Copy'}</span></button>}
                  </div>
                </article>
              ))}
              {loading && <article className="message message-assistant"><div className="message-avatar"><Sparkles size={15} /></div><div className="message-body"><div className="message-label">OPTIMUS <span className="thinking-label">IS THINKING</span></div><div className="typing-indicator"><i /><i /><i /></div></div></article>}
              {error && <div className="error-banner"><span>{error}</span><button onClick={() => sendMessage(messages.at(-1)?.role === 'user' ? messages.at(-1)?.text : '', true)}>Try again</button></div>}
              <div ref={endRef} />
            </div>
          )}
          {showScrollButton && <button className="scroll-down" onClick={() => endRef.current?.scrollIntoView({ behavior: 'smooth' })} aria-label="Scroll to latest"><ArrowDown size={17} /></button>}
        </section>

        <footer className="composer-area">
          {error && messages.length === 0 && <div className="error-banner empty-error"><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
          <div className="composer">
            <textarea ref={textareaRef} value={input} onChange={(event) => { setInput(event.target.value); resizeInput(event); }} onKeyDown={handleInputKeyDown} placeholder="Share a thought, ask a question…" rows={1} maxLength={8000} aria-label="Message Optimus" />
            <div className="composer-tools"><span className="composer-hint">A good question is a great place to start <kbd>↵</kbd></span><button className={`send-button ${input.trim() ? 'send-active' : ''}`} disabled={!input.trim() || loading} onClick={() => sendMessage()} aria-label="Send message">{loading ? <span className="send-spinner" /> : <ArrowUp size={18} strokeWidth={2.4} />}</button></div>
          </div>
          <div className="composer-legal">Optimus can make mistakes. Check important info. <span>Made for the curious <span className="tiny-sparkle">✳</span></span></div>
        </footer>
      </main>
    </div>
  );
}

export default App;
