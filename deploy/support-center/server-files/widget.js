(function () {
  'use strict';

  // Prevent multiple injections
  if (window.__CustomerSupportWidgetLoaded) return;
  window.__CustomerSupportWidgetLoaded = true;

  // Retrieve script configuration attributes
  const currentScript = document.currentScript || (function() {
    const scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();

  const ASSISTANT_ID = currentScript?.getAttribute('data-assistant-id') || 'default';
  function resolveApiUrl() {
    const configured = (currentScript?.getAttribute('data-api-url') || '').trim();
    if (configured) return configured.replace(/\/+$/, '');
    // Default to the server that served widget.js, so embedding works without extra config.
    const src = currentScript?.src || currentScript?.getAttribute?.('src');
    if (src) {
      try {
        return new URL(src, window.location.href).origin;
      } catch (error) { /* fall through */ }
    }
    return window.location.origin;
  }
  const API_URL = resolveApiUrl();
  const PRIMARY_COLOR = currentScript?.getAttribute('data-primary-color') || '#2563eb';

  // Unique session storage
  const SESSION_KEY = `cs_assistant_session_${ASSISTANT_ID}`;
  let sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = 'sess_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
    localStorage.setItem(SESSION_KEY, sessionId);
  }

  // Create Host Container with Shadow Root
  const host = document.createElement('div');
  host.id = 'customer-support-ai-root';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  // Widget Styles
  const style = document.createElement('style');
  style.textContent = `
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .widget-launcher {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 58px;
      height: 58px;
      border-radius: 29px;
      background: ${PRIMARY_COLOR};
      color: #ffffff;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 2147483647;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
      user-select: none;
    }
    .widget-launcher:hover {
      transform: scale(1.06);
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.26);
    }
    .widget-launcher svg {
      width: 28px;
      height: 28px;
      fill: currentColor;
    }
    .widget-window {
      position: fixed;
      bottom: 96px;
      right: 24px;
      width: 380px;
      max-width: calc(100vw - 32px);
      height: 580px;
      max-height: calc(100vh - 120px);
      background: #ffffff;
      border-radius: 16px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.16);
      display: none;
      flex-direction: column;
      overflow: hidden;
      z-index: 2147483647;
      border: 1px solid #e2e8f0;
      animation: fadeIn 0.2s ease-out;
    }
    .widget-window.open {
      display: flex;
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .widget-header {
      background: ${PRIMARY_COLOR};
      color: #ffffff;
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .widget-header-title {
      font-size: 15px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      background: #4ade80;
      border-radius: 4px;
    }
    .widget-close-btn {
      background: transparent;
      border: none;
      color: #ffffff;
      cursor: pointer;
      padding: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0.8;
    }
    .widget-close-btn:hover {
      opacity: 1;
    }
    .widget-body {
      flex: 1;
      padding: 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: #f8fafc;
    }
    .message {
      max-width: 85%;
      padding: 10px 14px;
      border-radius: 12px;
      font-size: 14px;
      line-height: 1.45;
      word-break: break-word;
      white-space: pre-wrap;
    }
    .message.assistant {
      align-self: flex-start;
      background: #ffffff;
      color: #1e293b;
      border: 1px solid #e2e8f0;
      border-bottom-left-radius: 2px;
    }
    .message.user {
      align-self: flex-end;
      background: ${PRIMARY_COLOR};
      color: #ffffff;
      border-bottom-right-radius: 2px;
    }
    .quick-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
    }
    .quick-pill {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #334155;
      font-size: 12px;
      padding: 5px 10px;
      border-radius: 14px;
      cursor: pointer;
      transition: all 0.15s;
    }
    .quick-pill:hover {
      background: #f1f5f9;
      border-color: #94a3b8;
    }
    .handoff-banner {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 12px;
      margin-top: 6px;
    }
    .widget-footer {
      padding: 12px;
      background: #ffffff;
      border-top: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .input-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .chat-input {
      flex: 1;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 14px;
      outline: none;
      transition: border-color 0.15s;
    }
    .chat-input:focus {
      border-color: ${PRIMARY_COLOR};
    }
    .send-btn {
      background: ${PRIMARY_COLOR};
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 10px 14px;
      cursor: pointer;
      font-weight: 600;
      font-size: 13px;
    }
    .send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .voice-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .voice-controls button {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      color: #334155;
      cursor: pointer;
      font-size: 12px;
      padding: 7px 9px;
    }
    .voice-controls button[aria-pressed="true"] {
      border-color: ${PRIMARY_COLOR};
      color: ${PRIMARY_COLOR};
    }
    .voice-controls button:disabled {
      cursor: not-allowed;
      opacity: 0.5;
    }
    .voice-language {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      color: #334155;
      font-size: 12px;
      padding: 6px 8px;
    }
    .voice-status {
      color: #64748b;
      font-size: 11px;
      min-height: 14px;
    }
    .message.agent {
      align-self: flex-start;
      background: #ecfdf5;
      color: #064e3b;
      border: 1px solid #a7f3d0;
      border-bottom-left-radius: 2px;
    }
    .message.agent .author {
      display: block;
      font-size: 11px;
      font-weight: 600;
      margin-bottom: 2px;
      color: #047857;
    }
    .message.system {
      align-self: center;
      max-width: 95%;
      background: transparent;
      color: #64748b;
      font-size: 12px;
      font-style: italic;
      text-align: center;
      padding: 2px 8px;
    }
    .live-banner {
      display: none;
      padding: 8px 14px;
      font-size: 12px;
      background: #fffbeb;
      color: #92400e;
      border-bottom: 1px solid #fde68a;
    }
    .live-banner.human {
      background: #ecfdf5;
      color: #065f46;
      border-bottom-color: #a7f3d0;
    }
    .live-banner.show {
      display: block;
    }
    .answer-rating {
      align-self: flex-start;
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: #64748b;
      margin: -4px 0 4px 4px;
    }
    .answer-rating button {
      border: 1px solid #e2e8f0;
      background: #fff;
      border-radius: 999px;
      padding: 1px 7px;
      cursor: pointer;
      font-size: 12px;
    }
    .answer-rating button:hover { background: #f1f5f9; }
    .csat {
      align-self: stretch;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .csat button {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      padding: 4px 10px;
      cursor: pointer;
      font-size: 12px;
    }
    .human-handoff-action {
      text-align: center;
      font-size: 11px;
      color: #64748b;
      cursor: pointer;
      text-decoration: underline;
    }
    .human-handoff-action:hover {
      color: #334155;
    }
    .video-call-btn {
      display: none;
      align-self: center;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      padding: 4px 12px;
      font-size: 12px;
      cursor: pointer;
      color: #0f172a;
    }
    .video-call-btn.show {
      display: inline-block;
    }
    .video-invite {
      align-self: stretch;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 10px;
      padding: 10px;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .video-invite button {
      background: #2563eb;
      color: #ffffff;
      border: none;
      border-radius: 14px;
      padding: 5px 12px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
    }
  `;
  shadow.appendChild(style);

  // Widget Markup
  const launcher = document.createElement('div');
  launcher.className = 'widget-launcher';
  launcher.innerHTML = `
    <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>
  `;

  const windowEl = document.createElement('div');
  windowEl.className = 'widget-window';
  windowEl.innerHTML = `
    <div class="widget-header">
      <div class="widget-header-title">
        <span class="status-dot"></span>
        <span id="bot-title">Support Assistant</span>
      </div>
      <button class="widget-close-btn" aria-label="Close">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="live-banner" role="status" aria-live="polite"></div>
    <div class="widget-body" id="messages-container">
      <div class="message assistant" id="welcome-message">Assalamu Alaikum! How can I help you today?</div>
      <div class="quick-actions" id="initial-actions">
        <button class="quick-pill" data-query="Track order ORD-1001">Track ORD-1001</button>
        <button class="quick-pill" data-query="Where do you deliver?">Delivery areas</button>
        <button class="quick-pill" data-query="How long does delivery take?">Delivery times</button>
        <button class="quick-pill" data-query="What is your return policy?">Return policy</button>
      </div>
    </div>
    <div class="widget-footer">
      <div class="input-row">
        <input type="text" class="chat-input" placeholder="Type your message..." />
        <button class="send-btn">Send</button>
      </div>
      <div class="voice-controls">
        <button class="voice-toggle-btn" type="button" aria-pressed="false">Enable voice</button>
        <select class="voice-language" aria-label="Speech recognition language">
          <option value="bn-BD" selected>বাংলা</option>
          <option value="en-US">English</option>
        </select>
        <button class="mic-btn" type="button" disabled>Start speaking</button>
        <button class="stop-speaking-btn" type="button" disabled>Stop speaking</button>
      </div>
      <div class="voice-status" role="status" aria-live="polite">Voice mode is off. Text chat is available.</div>
      <div class="human-handoff-action" id="handoff-link">Need a human representative? Click here.</div>
      <button class="video-call-btn" type="button">Video call with an agent</button>
    </div>
  `;

  shadow.appendChild(launcher);
  shadow.appendChild(windowEl);

  // Interaction Logic
  const messagesContainer = windowEl.querySelector('#messages-container');
  const chatInput = windowEl.querySelector('.chat-input');
  const sendBtn = windowEl.querySelector('.send-btn');
  const closeBtn = windowEl.querySelector('.widget-close-btn');
  const handoffLink = windowEl.querySelector('#handoff-link');
  const voiceToggleBtn = windowEl.querySelector('.voice-toggle-btn');
  const voiceLanguage = windowEl.querySelector('.voice-language');
  // Bangla voice by default; a site can override with data-voice-lang="en-US".
  voiceLanguage.value = currentScript?.getAttribute('data-voice-lang') || 'bn-BD';
  const micBtn = windowEl.querySelector('.mic-btn');
  const stopSpeakingBtn = windowEl.querySelector('.stop-speaking-btn');
  const voiceStatus = windowEl.querySelector('.voice-status');
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const speechSynthesis = window.speechSynthesis;
  let voiceEnabled = false;
  // data-auto-voice="true": opening the chat turns voice on, speaks the greeting, then listens.
  // After every spoken reply it listens again, so the visitor can just talk.
  const AUTO_VOICE = currentScript?.getAttribute('data-auto-voice') === 'true';
  const ttsCache = new Map();
  let voiceGreeting = '';
  let greeted = false;
  function prefetchTts(text) {
    if (!text || ttsCache.has(text)) return;
    ttsCache.set(text, fetch(`${API_URL}/api/v1/tts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text })
    }).then((r) => (r.ok ? r.blob() : null)).catch(() => null));
  }
  function autoListen() {
    if (AUTO_VOICE && voiceEnabled && windowEl.classList.contains('open') && !messagePending) {
      setTimeout(() => startListening(), 350);
    }
  }
  function greetByVoice() {
    // Every open: voice on, Bangla, and the mic listening ("Start speaking" active).
    if (!voiceEnabled) toggleVoiceMode();
    voiceLanguage.value = 'bn-BD';
    if (greeted) { autoListen(); return; }
    greeted = true;
    const text = voiceGreeting || 'আসসালামু আলাইকুম! আপনি কী জানতে চান বলুন, আমি উত্তর দেব।';
    const el = appendMessage('assistant', text);
    // If the greeting cannot be played, still start listening.
    speakReply(text, 'bn-BD', el).then(() => {
      if (!['speaking', 'synthesizing', 'listening'].includes(voiceState)) autoListen();
    });
  }
  let voiceState = 'idle';
  let recognitionSession = null;
  let recognitionSequence = 0;
  let speechSequence = 0;
  let messagePending = false;
  let currentAudio = null;
  let currentAudioUrl = null;
  const liveBanner = windowEl.querySelector('.live-banner');
  const POLL_INTERVAL_MS = 3000;
  const LAST_SEEN_KEY = `cs_assistant_last_seen_${ASSISTANT_ID}`;
  const CSAT_KEY = `cs_assistant_csat_${ASSISTANT_ID}`;
  const LIVE_KEY = `cs_assistant_live_${ASSISTANT_ID}`;
  let chatMode = 'ai';
  let activeTicketId = null;
  let lastSeenId = Number(localStorage.getItem(LAST_SEEN_KEY) || 0);
  let pollTimer = null;
  let pollInFlight = false;

  function setLastSeen(id) {
    if (typeof id === 'number' && id > lastSeenId) {
      lastSeenId = id;
      localStorage.setItem(LAST_SEEN_KEY, String(id));
    }
  }

  function updateBanner(mode, agentName) {
    if (!liveBanner) return;
    if (mode === 'human') {
      liveBanner.textContent = `You are chatting with ${agentName || 'a support agent'}. The AI assistant is paused.`;
      liveBanner.className = 'live-banner human show';
    } else if (mode === 'waiting') {
      liveBanner.textContent = 'Connecting you to a support agent. You can keep chatting with the AI meanwhile.';
      liveBanner.className = 'live-banner show';
    } else {
      liveBanner.textContent = '';
      liveBanner.className = 'live-banner';
    }
  }

  function setChatMode(mode, ticketId, agentName) {
    chatMode = mode;
    if (ticketId) activeTicketId = ticketId;
    updateBanner(mode, agentName);
    if (mode === 'ai') {
      localStorage.removeItem(LIVE_KEY);
      stopPolling();
    } else {
      localStorage.setItem(LIVE_KEY, '1');
      startPolling();
    }
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(pollUpdates, POLL_INTERVAL_MS);
  }

  function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  }

  function showCsatPrompt(ticketId) {
    if (!ticketId || localStorage.getItem(CSAT_KEY) === ticketId) return;
    localStorage.setItem(CSAT_KEY, ticketId);
    const box = document.createElement('div');
    box.className = 'csat';
    const label = document.createElement('span');
    label.textContent = 'How was your support experience?';
    box.appendChild(label);
    [['Good', 1], ['Not good', -1]].forEach(([text, rating]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.addEventListener('click', async () => {
        box.textContent = 'Thank you for your feedback.';
        try {
          await fetch(`${API_URL}/api/v1/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sessionId, rating, ticket_id: ticketId })
          });
        } catch (error) { /* feedback is best effort */ }
      });
      box.appendChild(btn);
    });
    messagesContainer.appendChild(box);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  async function pollUpdates() {
    if (pollInFlight) return;
    pollInFlight = true;
    try {
      const response = await fetch(`${API_URL}/api/v1/sessions/${encodeURIComponent(sessionId)}/updates?after=${lastSeenId}`);
      if (!response.ok) return;
      const data = await response.json();
      (data.messages || []).forEach((m) => {
        if (m.id <= lastSeenId) return;
        const bubble = appendMessage(m.role === 'agent' ? 'agent' : 'system', m.content);
        if (m.role === 'agent' && m.author) {
          const author = document.createElement('span');
          author.className = 'author';
          author.textContent = m.author;
          bubble.insertBefore(author, bubble.firstChild);
        }
        if (m.role === 'agent') speakReply(m.content, 'en-US', bubble);
        setLastSeen(m.id);
      });
      if (data.csat_requested) showCsatPrompt(data.ticket_id);
      handleVideoState(data.video);
      setChatMode(data.mode, data.ticket_id, data.agent);
    } catch (error) {
      /* network hiccup: try again on the next tick */
    } finally {
      pollInFlight = false;
    }
  }

  // ------------------------------------------------------------ video calls
  // The call opens in its own window (/meet) so camera and screen sharing work on any host page.
  const videoBtn = windowEl.querySelector('.video-call-btn');
  let videoInviteShown = null;

  function openMeet(fragment) {
    const win = window.open(`${API_URL}/meet#${fragment}`, 'cs_video_call', 'width=1100,height=760');
    if (!win) appendMessage('system', 'Your browser blocked the video window. Allow pop-ups for this site and try again.');
  }

  function handleVideoState(video) {
    if (!video || video.origin !== 'agent' || videoInviteShown === video.room_id) return;
    videoInviteShown = video.room_id;
    const box = document.createElement('div');
    box.className = 'video-invite';
    const label = document.createElement('span');
    label.textContent = `${video.created_by || 'A support agent'} is inviting you to a video call.`;
    const accept = document.createElement('button');
    accept.type = 'button';
    accept.textContent = 'Join video call';
    accept.addEventListener('click', () => {
      openMeet(`mode=join&session=${encodeURIComponent(sessionId)}&room=${encodeURIComponent(video.room_id)}`);
    });
    box.appendChild(label);
    box.appendChild(accept);
    messagesContainer.appendChild(box);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  fetch(`${API_URL}/api/v1/widget/config?assistant_id=${encodeURIComponent(ASSISTANT_ID)}`).then((r) => (r.ok ? r.json() : null)).then((cfg) => {
    const el = shadow.getElementById('welcome-message');
    if (cfg && cfg.welcome_message && el) el.textContent = cfg.welcome_message;
    const tt = shadow.getElementById('bot-title');
    if (cfg && cfg.bot_name && tt) tt.textContent = cfg.bot_name;
    if (AUTO_VOICE && cfg && cfg.voice_greeting) {
      voiceGreeting = cfg.voice_greeting;
      prefetchTts(voiceGreeting); // ready before the visitor opens the chat
    }
  }).catch(() => { /* keep the built-in greeting */ });

  fetch(`${API_URL}/api/v1/video/config`).then((r) => (r.ok ? r.json() : null)).then((cfg) => {
    if (cfg && cfg.enabled) videoBtn.classList.add('show');
  }).catch(() => { /* video stays hidden */ });

  videoBtn.addEventListener('click', () => {
    openMeet(`mode=request&session=${encodeURIComponent(sessionId)}`);
    setChatMode('waiting', null, null);
  });

  function setVoiceState(state, message) {
    voiceState = state;
    voiceStatus.textContent = message;
    micBtn.textContent = state === 'listening' ? 'Stop listening' : 'Start speaking';
    micBtn.disabled = !voiceEnabled || !SpeechRecognition || ['processing', 'synthesizing'].includes(state) || messagePending;
    stopSpeakingBtn.disabled = state !== 'speaking';
  }

  function stopSpeaking() {
    speechSequence += 1;
    if (speechSynthesis) speechSynthesis.cancel();
    if (currentAudio) currentAudio.pause();
    if (voiceEnabled && voiceState === 'speaking') {
      setVoiceState('idle', 'Speech stopped. You can continue by text or voice.');
    }
  }

  function stopListening() {
    if (!recognitionSession) return;
    recognitionSession.cancelled = true;
    const recognition = recognitionSession.recognition;
    recognitionSession = null;
    recognition.abort();
  }

  function toggleWidget() {
    windowEl.classList.toggle('open');
    if (windowEl.classList.contains('open')) {
      chatInput.focus();
      if (AUTO_VOICE) greetByVoice();
    } else {
      stopListening();
      stopSpeaking();
      if (voiceEnabled) setVoiceState('idle', 'Voice is paused while the chat is closed.');
    }
  }

  launcher.addEventListener('click', toggleWidget);
  closeBtn.addEventListener('click', toggleWidget);

  function addAnswerRating(messageId) {
    // Thumbs on an AI answer feed the quality review queue in the agent console.
    const row = document.createElement('div');
    row.className = 'answer-rating';
    const label = document.createElement('span');
    label.textContent = 'Was this helpful?';
    row.appendChild(label);
    [['\uD83D\uDC4D', 1, 'Helpful'], ['\uD83D\uDC4E', -1, 'Not helpful']].forEach(([icon, rating, title]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = icon;
      btn.title = title;
      btn.setAttribute('aria-label', title);
      btn.addEventListener('click', async () => {
        row.replaceChildren(document.createTextNode(rating > 0 ? 'Thanks!' : 'Thanks, we will use this to improve.'));
        try {
          await fetch(`${API_URL}/api/v1/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sessionId, message_index: messageId, rating })
          });
        } catch (error) { /* feedback is best effort */ }
      });
      row.appendChild(btn);
    });
    messagesContainer.appendChild(row);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function appendMessage(role, text, sources, actions) {
    const msg = document.createElement('div');
    msg.className = `message ${role}`;
    msg.textContent = text;
    messagesContainer.appendChild(msg);

    if (actions && actions.length > 0) {
      const actionsContainer = document.createElement('div');
      actionsContainer.className = 'quick-actions';
      actions.forEach(actionText => {
        const btn = document.createElement('button');
        btn.className = 'quick-pill';
        btn.textContent = actionText;
        btn.addEventListener('click', () => {
          chatInput.value = actionText;
          sendMessage();
        });
        actionsContainer.appendChild(btn);
      });
      messagesContainer.appendChild(actionsContainer);
    }

    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    return msg;
  }

  let backupVoiceNoticeShown = false;
  async function speakBanglaReply(text, sequence, messageElement) {
    // Show a live counter while the voice is generated (and while waiting in line if the model is busy).
    const started = Date.now();
    let busy = false;
    const tick = () => {
      if (sequence !== speechSequence || !voiceEnabled || voiceState !== 'synthesizing') return;
      const s = Math.floor((Date.now() - started) / 1000);
      voiceStatus.textContent = busy
        ? `অপেক্ষা করুন, আমি প্রসেস করছি... অন্য উত্তর শেষ হচ্ছে (${s} সেকেন্ড)`
        : s >= 8
          ? `অপেক্ষা করুন, আমি প্রসেস করছি... Gemini ভয়েস ধীর, ব্যাকআপ ভয়েস চলছে (${s} সেকেন্ড)`
          : `অপেক্ষা করুন, আমি প্রসেস করছি... (${s} সেকেন্ড)`;
    };
    const timer = setInterval(tick, 1000);
    tick();
    try {
      let audioBlob = ttsCache.has(text) ? await ttsCache.get(text) : null;
      if (!audioBlob) {
        ttsCache.delete(text);
        for (let attempt = 0; ; attempt += 1) {
          const response = await fetch(`${API_URL}/api/v1/tts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
          });
          if (sequence !== speechSequence || !voiceEnabled) return;
          if (response.ok) {
            audioBlob = await response.blob();
            if (response.headers.get('X-TTS-Engine') === 'local' && !backupVoiceNoticeShown) {
              backupVoiceNoticeShown = true;
              appendMessage('system', '⚠️ Gemini ভয়েস এখন কাজ করছে না, তাই ব্যাকআপ ভয়েস ব্যবহার হচ্ছে (উত্তর পেতে প্রায় ৩০ সেকেন্ড লাগবে)। Gemini voice is unavailable, using the slower backup voice.');
            }
            break;
          }
          // Model busy (429) or gateway timeout while queued: keep waiting and retry, up to ~5 minutes.
          if ((response.status === 429 || response.status === 502 || response.status === 504) && Date.now() - started < 300000) {
            busy = true; tick();
            await new Promise(r => setTimeout(r, 4000));
            if (sequence !== speechSequence || !voiceEnabled) return;
            continue;
          }
          if (response.status === 429) throw new Error('The Bangla voice service is busy. Please try again shortly.');
          throw new Error(`The local Bangla TTS service returned HTTP ${response.status}.`);
        }
      }
      clearInterval(timer);
      if (sequence !== speechSequence || !voiceEnabled) return;
      if (!window.Audio || !window.URL || !window.URL.createObjectURL) {
        throw new Error('Audio playback is not supported in this browser.');
      }

      if (currentAudio) {
        currentAudio.pause();
        currentAudio.remove();
      }
      if (currentAudioUrl) window.URL.revokeObjectURL(currentAudioUrl);

      currentAudioUrl = window.URL.createObjectURL(audioBlob);
      currentAudio = new window.Audio(currentAudioUrl);
      currentAudio.controls = true;
      currentAudio.setAttribute('aria-label', 'Bangla speech reply');
      currentAudio.onplay = () => {
        if (sequence === speechSequence && voiceEnabled) {
          setVoiceState('speaking', 'Speaking reply. Start speaking to interrupt.');
        }
      };
      currentAudio.onended = () => {
        if (sequence === speechSequence && voiceEnabled) {
          setVoiceState('idle', 'Voice reply finished.');
          autoListen();
        }
      };
      currentAudio.onerror = () => {
        if (sequence === speechSequence && voiceEnabled) {
          setVoiceState('error', 'Bangla audio playback failed. The text reply is still available.');
        }
      };
      messageElement.appendChild(currentAudio);
      const playRequest = currentAudio.play();
      if (playRequest && typeof playRequest.catch === 'function') {
        playRequest.catch(() => {
          if (sequence === speechSequence && voiceEnabled) {
            setVoiceState('error', 'Tap anywhere to hear the reply.');
            // Browsers block sound until the visitor interacts once; play on the first tap/key.
            const audio = currentAudio;
            const resume = () => {
              document.removeEventListener('pointerdown', resume, true);
              document.removeEventListener('keydown', resume, true);
              if (audio === currentAudio && sequence === speechSequence) audio.play().catch(() => {});
            };
            document.addEventListener('pointerdown', resume, true);
            document.addEventListener('keydown', resume, true);
          }
        });
      }
    } catch (error) {
      clearInterval(timer);
      if (sequence === speechSequence && voiceEnabled) {
        // Server voice unavailable: fall back to the browser's own Bangla voice if the device has one.
        if (browserBanglaFallback(text, sequence)) return;
        const detail = error instanceof Error ? ` ${error.message}` : '';
        setVoiceState('error', `Bangla voice generation failed.${detail} The text reply is still available.`);
      }
    } finally {
      clearInterval(timer);
    }
  }

  function browserBanglaFallback(text, sequence) {
    if (!speechSynthesis || !window.SpeechSynthesisUtterance) return false;
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('bn'));
    if (!voice) return false;
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.onstart = () => {
      if (sequence === speechSequence && voiceEnabled) setVoiceState('speaking', 'Speaking reply. Start speaking to interrupt.');
    };
    utterance.onend = () => {
      if (sequence === speechSequence && voiceEnabled) { setVoiceState('idle', 'Voice reply finished.'); autoListen(); }
    };
    utterance.onerror = () => {
      if (sequence === speechSequence && voiceEnabled) setVoiceState('error', 'Speech playback failed. The text reply is still available.');
    };
    try { speechSynthesis.cancel(); speechSynthesis.speak(utterance); return true; } catch (e) { return false; }
  }

  async function speakReply(text, responseLanguage, messageElement) {
    if (!voiceEnabled || !text) return;
    stopSpeaking();
    const sequence = ++speechSequence;
    if (responseLanguage === 'bn-BD') {
      setVoiceState('synthesizing', 'Generating Bangla voice locally. This may take a while on CPU.');
      await speakBanglaReply(text, sequence, messageElement);
      return;
    }
    if (!speechSynthesis || !window.SpeechSynthesisUtterance) return;

    const utterance = new window.SpeechSynthesisUtterance(text);
    const banglishReply = responseLanguage === 'banglish';
    utterance.lang = banglishReply ? 'bn-BD' : 'en-US';

    if (banglishReply) {
      const banglaVoice = speechSynthesis.getVoices().find(voice =>
        voice.lang && voice.lang.toLowerCase().startsWith('bn')
      );
      if (!banglaVoice) {
        setVoiceState('error', 'No Bangla speech voice is available in this browser. Install a Bengali text-to-speech voice in your device settings, then reload.');
        return;
      }
      utterance.voice = banglaVoice;
    }

    utterance.onstart = () => {
      if (sequence === speechSequence && voiceEnabled) setVoiceState('speaking', 'Speaking reply. Start speaking to interrupt.');
    };
    utterance.onend = () => {
      if (sequence === speechSequence && voiceEnabled) {
        setVoiceState('idle', 'Voice reply finished.');
        autoListen();
      }
    };
    utterance.onerror = () => {
      if (sequence === speechSequence && voiceEnabled) setVoiceState('error', 'Speech playback failed. You can continue by text.');
    };
    try {
      speechSynthesis.speak(utterance);
    } catch (error) {
      if (sequence === speechSequence && voiceEnabled) {
        setVoiceState('error', 'Speech playback could not start. You can continue by text.');
      }
    }
  }

  async function sendMessage(textOverride, fromVoice) {
    const text = (typeof textOverride === 'string' ? textOverride : chatInput.value).trim();
    if (!text || messagePending) return;

    if (!fromVoice) stopListening();
    messagePending = true;
    stopSpeaking();
    appendMessage('user', text);
    if (typeof textOverride !== 'string' || fromVoice) chatInput.value = '';
    sendBtn.disabled = true;
    if (voiceEnabled) {
      setVoiceState('processing', fromVoice ? 'Sending your recognized message...' : 'Waiting for the support reply...');
    }

    // Loading indicator
    const loadingMsg = document.createElement('div');
    loadingMsg.className = 'message assistant';
    loadingMsg.textContent = 'Thinking...';
    messagesContainer.appendChild(loadingMsg);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    try {
      const response = await fetch(`${API_URL}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assistant_id: ASSISTANT_ID,
          session_id: sessionId,
          message: text,
          response_language: 'auto',
          context: {
            current_url: window.location.href
          }
        })
      });

      loadingMsg.remove();

      if (response.ok) {
        const data = await response.json();
        if (data.mode === 'human') {
          // A live agent owns the chat. No AI reply, the agent's answer arrives by polling.
          chatInput.placeholder = 'Type your message to the agent...';
          setChatMode('human', data.handoff_ticket_id);
          pollUpdates();
          return;
        }
        const assistantMessage = appendMessage('assistant', data.reply, data.sources, data.suggested_actions);
        if (data.message_id && data.mode !== 'waiting') addAnswerRating(data.message_id);
        if (data.mode === 'waiting') setChatMode('waiting', data.handoff_ticket_id);
        chatInput.placeholder = data.awaiting_verification
          ? 'Enter the mobile number used for this order...'
          : 'Type your message...';
        speakReply(data.reply, data.response_language, assistantMessage);
      } else if (response.status === 429) {
        appendMessage('assistant', 'You are sending messages too quickly. Please wait a moment and try again.');
      } else {
        appendMessage('assistant', 'Sorry, I encountered an issue processing your request. Please try again.');
      }
    } catch (err) {
      loadingMsg.remove();
      appendMessage('assistant', 'Connection error: Unable to reach support service. Please check your internet connection.');
    } finally {
      messagePending = false;
      sendBtn.disabled = false;
      if (voiceEnabled && voiceState === 'processing') setVoiceState('idle', 'Ready for your next message.');
      chatInput.focus();
    }
  }

  function recognitionErrorMessage(error) {
    if (error === 'not-allowed' || error === 'service-not-allowed') {
      return 'Microphone access was denied. Allow microphone access in your browser settings, or continue by text.';
    }
    if (error === 'no-speech') return 'No speech was detected. Try again or type your message.';
    if (error === 'audio-capture') return 'No microphone was found. Connect a microphone or continue by text.';
    if (error === 'network') return 'Speech recognition needs a network connection. You can type your message instead.';
    return 'Speech recognition failed. Try again or type your message.';
  }

  function startListening() {
    if (!SpeechRecognition || !voiceEnabled || messagePending || recognitionSession) return;
    stopSpeaking();
    const recognition = new SpeechRecognition();
    const session = {
      id: ++recognitionSequence,
      recognition,
      transcript: '',
      partialTranscript: '',
      failed: false,
      cancelled: false,
      submitted: false
    };
    recognitionSession = session;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = voiceLanguage.value || document.documentElement.lang || 'en-US';
    recognition.onresult = (event) => {
      if (recognitionSession !== session) return;
      const finalParts = [];
      const interimParts = [];
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) finalParts.push(result[0].transcript);
        else interimParts.push(result[0].transcript);
      }
      session.transcript = finalParts.join(' ').trim();
      const visibleTranscript = [session.transcript, interimParts.join(' ').trim()].filter(Boolean).join(' ');
      session.partialTranscript = visibleTranscript;
      if (visibleTranscript) {
        voiceStatus.textContent = `Listening: ${visibleTranscript}`;
      }
    };
    recognition.onerror = (event) => {
      if (recognitionSession !== session) return;
      recognitionSession = null;
      session.failed = true;
      if (session.partialTranscript) chatInput.value = session.partialTranscript;
      setVoiceState('error', recognitionErrorMessage(event.error));
    };
    recognition.onend = () => {
      if (recognitionSession !== session) return;
      recognitionSession = null;
      if (session.cancelled || !voiceEnabled || session.failed || session.submitted) return;
      const transcript = session.transcript.trim();
      if (!transcript) {
        if (session.partialTranscript) chatInput.value = session.partialTranscript;
        setVoiceState('error', 'No speech was recognized. Try again or type your message.');
        return;
      }
      session.submitted = true;
      chatInput.value = transcript;
      setVoiceState('processing', 'Sending your recognized message...');
      sendMessage(transcript, true);
    };

    setVoiceState('listening', 'Listening. Speak now, or tap Stop listening.');
    try {
      recognition.start();
    } catch (error) {
      recognitionSession = null;
      setVoiceState('error', 'Could not start speech recognition. Try again or type your message.');
    }
  }

  function toggleVoiceMode() {
    voiceEnabled = !voiceEnabled;
    voiceToggleBtn.textContent = voiceEnabled ? 'Disable voice' : 'Enable voice';
    voiceToggleBtn.setAttribute('aria-pressed', String(voiceEnabled));
    if (!voiceEnabled) {
      stopListening();
      stopSpeaking();
      setVoiceState('idle', 'Voice mode is off. Text chat is available.');
    } else if (!SpeechRecognition) {
      setVoiceState('error', 'Speech recognition is not supported in this browser. You can still use text chat.');
    } else if (!speechSynthesis || !window.SpeechSynthesisUtterance) {
      setVoiceState('idle', 'Voice input and local Bangla speech output are available. English speech depends on browser support.');
    } else {
      setVoiceState('idle', 'Voice mode is on. Tap Start speaking when you are ready.');
    }
  }

  sendBtn.addEventListener('click', sendMessage);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      sendMessage();
    }
  });
  voiceToggleBtn.addEventListener('click', toggleVoiceMode);
  micBtn.addEventListener('click', () => {
    if (recognitionSession) {
      setVoiceState('processing', 'Finishing speech recognition...');
      recognitionSession.recognition.stop();
    } else {
      startListening();
    }
  });
  stopSpeakingBtn.addEventListener('click', stopSpeaking);

  // Wire initial pills
  shadow.querySelectorAll('#initial-actions .quick-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      chatInput.value = btn.getAttribute('data-query');
      sendMessage();
    });
  });

  setVoiceState('idle', 'Voice mode is off. Text chat is available.');

  // Human handoff direct trigger
  // Resume a live or pending handoff after a page navigation.
  if (localStorage.getItem(LIVE_KEY)) pollUpdates();

  // data-auto-open="true": the chat window opens by itself when the page loads (once per visit;
  // if the visitor closes it, it stays closed until the next visit).
  if (currentScript?.getAttribute('data-auto-open') === 'true' && !sessionStorage.getItem('cs_auto_closed')) {
    setTimeout(() => { if (!windowEl.classList.contains('open')) toggleWidget(); }, 1200);
  }
  closeBtn.addEventListener('click', () => sessionStorage.setItem('cs_auto_closed', '1'));
  handoffLink.addEventListener('click', async () => {
    chatInput.value = 'I would like to speak with a human support agent.';
    sendMessage();
  });

})();
