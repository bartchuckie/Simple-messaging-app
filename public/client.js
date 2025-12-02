// client.js (robust version)

// compute ws url
const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
const wsUrl = `${wsProtocol}//${location.host}`;
let socket = null;

// UI elements (grab, but be defensive)
const messagesEl = document.getElementById('messages');
const form = document.getElementById('chatForm');
const nameInput = document.getElementById('name');
const msgInput = document.getElementById('msg');
let sendBtn = document.getElementById('sendBtn');

// status element: if not present, create one and append to .header or body
let statusEl = document.getElementById('status');
if (!statusEl) {
  statusEl = document.createElement('span');
  statusEl.id = 'status';
  statusEl.style.cssText = 'float:right;font-size:13px;color:#666';
  // try attach to header if exists, otherwise append to body
  const header = document.querySelector('.header');
  if (header) header.appendChild(statusEl);
  else document.body.insertBefore(statusEl, document.body.firstChild);
}

// helper: escape HTML safely
function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// safe addMessage (won't crash if messagesEl missing)
function addMessage(name, text) {
  const safeName = escapeHtml(name);
  const safeText = escapeHtml(text);
  if (!messagesEl) {
    // fallback: log to console
    console.log(`[${safeName}] ${safeText}`);
    return;
  }
  const el = document.createElement('div');
  el.className = 'message';
  el.innerHTML = `<div class="meta">${safeName} • ${new Date().toLocaleTimeString()}</div>
                  <div class="text">${safeText}</div>`;
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// send queue for messages while connecting
const sendQueue = [];

// create socket and wire events
function connect() {
  try {
    socket = new WebSocket(wsUrl);
  } catch (e) {
    console.error('WebSocket constructor failed:', e);
    statusEl.textContent = 'WebSocket error';
    return;
  }

  // UI: disable send if button exists
  if (sendBtn) sendBtn.disabled = true;
  if (msgInput) msgInput.disabled = true;
  if (statusEl) statusEl.textContent = 'Connecting…';

  socket.addEventListener('open', () => {
    if (statusEl) statusEl.textContent = 'Connected';
    addMessage('System', 'Connected to chat');
    if (sendBtn) sendBtn.disabled = false;
    if (msgInput) msgInput.disabled = false;
    if (msgInput) msgInput.focus();

    // flush queued messages
    while (sendQueue.length > 0) {
      const payload = sendQueue.shift();
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(payload);
      } else {
        // re-queue and break out
        sendQueue.unshift(payload);
        break;
      }
    }
  });

  // ...existing code...
  socket.addEventListener('message', async (ev) => {
    try {
      let raw;
      if (typeof ev.data === 'string') {
        raw = ev.data;
      } else if (ev.data instanceof Blob) {
        raw = await ev.data.text(); // convert Blob -> string
      } else if (ev.data instanceof ArrayBuffer) {
        raw = new TextDecoder().decode(ev.data); // ArrayBuffer -> string
      } else {
        raw = String(ev.data);
      }

      const data = JSON.parse(raw);
      addMessage(data.name, data.text);
    } catch (err) {
      // fallback: show the raw text (or blob info) if JSON parse fails
      const display = (typeof ev.data === 'string') ? ev.data
                      : (ev.data instanceof Blob) ? `[Blob: ${ev.data.type || 'unknown'}]`
                      : (ev.data instanceof ArrayBuffer) ? '[ArrayBuffer]' 
                      : String(ev.data);
      addMessage('Unknown', display);
    }
  });
// ...existing code...

  socket.addEventListener('close', () => {
    if (statusEl) statusEl.textContent = 'Disconnected';
    addMessage('System', 'Disconnected — reconnecting in 2s...');
    if (sendBtn) sendBtn.disabled = true;
    if (msgInput) msgInput.disabled = true;
    setTimeout(connect, 2000);
  });

  socket.addEventListener('error', (err) => {
    console.error('WebSocket error:', err);
  });
}

// initial connect
connect();

// handle form submit safely (defensive checks)
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = (nameInput && nameInput.value.trim()) || 'Anonymous';
    const text = (msgInput && msgInput.value.trim()) || '';
    if (!text) return;
    const payload = JSON.stringify({ name, text });

    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(payload);
    } else if (socket && socket.readyState === WebSocket.CONNECTING) {
      sendQueue.push(payload);
      addMessage('System', 'Message queued — will send when connected.');
    } else {
      sendQueue.push(payload);
      addMessage('System', 'Currently disconnected. Message queued; reconnecting...');
      if (!socket || socket.readyState === WebSocket.CLOSED) connect();
    }

    if (msgInput) {
      msgInput.value = '';
      msgInput.focus();
    }
  });
} else {
  console.warn('No form element found with id="chatForm". Message sending disabled.');
}
