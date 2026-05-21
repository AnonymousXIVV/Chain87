import React, { useState, useEffect, useRef, useContext, useCallback } from 'react';
import { articles } from '../knowledgeBase';
import { DataContext } from '../contexts/DataContext';
import { getClientMessages, sendClientMessage, markClientMessagesRead } from '../../api';
import { usePlatformSettings } from '../../platformDefaults';
import './Support.css';

const POLL_INTERVAL_MS = 8000;

const formatTime = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const Support = () => {
  const { currentUser } = useContext(DataContext);
  const platformSettingsState = usePlatformSettings();

  const [messages, setMessages] = useState([]);
  const [agent, setAgent] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [faqSearch, setFaqSearch] = useState('');
  const [filteredFaqs] = useState(articles);
  const [isFaqOpen, setIsFaqOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const inFlightRef = useRef(false);

  // Backend chat is only available for real client sessions (those with a
  // JWT). Impersonated leads (admin-driven, no token) and unauthenticated
  // visitors get a read-only fallback that explains the situation rather
  // than silently swallowing messages.
  const chatAvailable = Boolean(currentUser?.id) && !currentUser?.impersonated;

  // Single source of truth for the chat fetch. Wrapped in a ref-guard so
  // the 3-second poll can't pile up overlapping requests when the backend
  // momentarily lags.
  const fetchMessages = useCallback(async () => {
    if (!chatAvailable || inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const result = await getClientMessages({ limit: 200 });
      setMessages(result.messages);
      setAgent(result.agent);
      setLoadError('');
    } catch (err) {
      setLoadError(err?.message || 'Could not load messages.');
    } finally {
      inFlightRef.current = false;
    }
  }, [chatAvailable]);

  // Initial load + polling. We re-fetch every 3 seconds while the page is
  // visible so the agent's replies show up without a manual refresh.
  useEffect(() => {
    if (!chatAvailable) return undefined;
    fetchMessages();
    const id = setInterval(() => {
      if (document.hidden) return;
      fetchMessages();
    }, POLL_INTERVAL_MS);
    const onFocus = () => fetchMessages();
    const onVisibility = () => { if (!document.hidden) fetchMessages(); };
    window.addEventListener('focus', onFocus);
    window.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('visibilitychange', onVisibility);
    };
  }, [chatAvailable, fetchMessages]);

  // Mark all unread agent messages as read whenever the user is actively
  // looking at this page. Idempotent on the server.
  useEffect(() => {
    if (!chatAvailable) return;
    if (messages.some(m => m.sender === 'agent' && !m.readAt)) {
      markClientMessagesRead().then((res) => {
        if (res?.marked > 0) fetchMessages();
      });
    }
  }, [chatAvailable, messages, fetchMessages]);

  // Auto-scroll to the latest message when the list grows.
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length]);

  const sendMessage = async () => {
    const text = newMessage.trim();
    if (!text || sending || !chatAvailable) return;
    setSending(true);

    // Optimistic insert so the input clears immediately and the user sees
    // their message at the bottom of the list. Tagged with a temp id we
    // overwrite when the server response arrives.
    const tempId = `tmp-${Date.now()}`;
    const optimistic = {
      id:        tempId,
      sender:    'client',
      text,
      body:      text,
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      readAt:    null,
      pending:   true,
    };
    setMessages(prev => [...prev, optimistic]);
    setNewMessage('');

    try {
      const saved = await sendClientMessage(text);
      setMessages(prev => prev.map(m => (m.id === tempId && saved ? saved : m)));
      // Pull again so we also pick up any agent reply that landed in the
      // same window as our send.
      fetchMessages();
    } catch (err) {
      // Roll back the optimistic insert and put the text back in the input
      // so the user can retry without retyping.
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setNewMessage(text);
      setLoadError(err?.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const insertFaq = (faq) => {
    setNewMessage(`Regarding "${faq.title}": `);
  };

  const visibleFaqs = filteredFaqs.filter(f =>
    !faqSearch.trim() ||
    f.title.toLowerCase().includes(faqSearch.toLowerCase()) ||
    (f.content || '').toLowerCase().includes(faqSearch.toLowerCase())
  );

  const supportLabel = agent?.name
    ? agent.name
    : `${platformSettingsState.platformName || 'Chain-IQ'} Support`;

  return (
    <div className="support-container">
      <h1>Support</h1>
      <div className="support-content">
        <div className="chat-section">
          <div className="chat-header">
            <div className="chat-header-avatar">
              {(supportLabel || 'CS').slice(0, 2).toUpperCase()}
            </div>
            <div className="chat-header-info">
              <span className="chat-header-name">{supportLabel}</span>
              <span className="chat-header-status">
                ● {chatAvailable ? 'Online' : 'Sign in to chat'}
              </span>
            </div>
            <div className="chat-header-actions">
              <button
                type="button"
                className="chat-faq-toggle"
                aria-label="Toggle Knowledge Base"
                aria-expanded={isFaqOpen}
                onClick={() => setIsFaqOpen(v => !v)}
              >
                <i className={`fas fa-${isFaqOpen ? 'times' : 'bars'}`}></i>
              </button>
            </div>
          </div>
          <div className="chat-messages">
            {messages.length === 0 && chatAvailable && (
              <div className="message other">
                <div className="message-tag">Support</div>
                <div className="message-bubble">
                  Hello! How can we help you today?
                </div>
              </div>
            )}
            {messages.map(msg => {
              const mine = msg.sender === 'client';
              const tag = mine
                ? (currentUser?.name || 'You')
                : (msg.sender === 'agent' ? (agent?.name || 'Agent') : 'Support');
              return (
                <div key={msg.id} className={'message ' + (mine ? 'mine' : 'other')}>
                  <div className="message-tag">{tag}</div>
                  <div className="message-bubble">
                    {msg.text}
                    {msg.pending && <span className="message-pending"> · sending…</span>}
                  </div>
                  <div className="message-time">{formatTime(msg.timestamp)}</div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
          {loadError && (
            <div className="chat-error" role="alert">{loadError}</div>
          )}
          <div className="chat-input">
            <input
              type="text"
              placeholder={chatAvailable ? 'Type a message… (Enter to send)' : 'Sign in to chat with support'}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              disabled={!chatAvailable || sending}
            />
            <button onClick={sendMessage} disabled={!chatAvailable || sending || !newMessage.trim()}>
              {sending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </div>

        <div
          className={`support-faq-backdrop${isFaqOpen ? ' is-open' : ''}`}
          onClick={() => setIsFaqOpen(false)}
        />
        <div className={`faq-section${isFaqOpen ? ' is-open' : ''}`}>
          <h2>Knowledge Base</h2>
          <input
            type="text"
            placeholder="Search articles…"
            value={faqSearch}
            onChange={(e) => setFaqSearch(e.target.value)}
            autoComplete="off"
          />
          <div className="faq-list">
            {visibleFaqs.slice(0, 8).map(faq => (
              <div key={faq.id} className="faq-item">
                <h3>{faq.title}</h3>
                <p>{(faq.content || '').substring(0, 120)}…</p>
                <button onClick={() => insertFaq(faq)}>Use in Chat</button>
              </div>
            ))}
            {visibleFaqs.length === 0 && (
              <p style={{ color: 'var(--muted)', fontSize: '0.85rem', textAlign: 'center', marginTop: 20 }}>
                No articles found for "{faqSearch}"
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Support;
