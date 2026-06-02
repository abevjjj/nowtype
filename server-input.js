const http = require('http');
const { WebSocketServer } = require('ws');
const { parse } = require('url');

const PORT = process.env.PORT || 3030;

// rooms: Map<roomName, { text: string, clients: Set<ws> }>
const rooms = new Map();

function getRoom(name) {
  if (!rooms.has(name)) {
    rooms.set(name, { text: '', clients: new Set() });
  }
  return rooms.get(name);
}

function broadcast(room, msg, exclude = null) {
  const data = JSON.stringify(msg);
  for (const client of room.clients) {
    if (client !== exclude && client.readyState === 1) {
      client.send(data);
    }
  }
}

// ─── HTML ────────────────────────────────────────────────────────────────────
const HTML = `<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title id="tab-title">SyncBoard</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0e0e0f;
    --surface: #161618;
    --border: #2a2a2e;
    --accent: #00e5a0;
    --accent-dim: rgba(0,229,160,0.12);
    --text: #e8e8ec;
    --muted: #6b6b72;
    --danger: #ff4d6a;
    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
    --sans: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }

  html, body {
    height: 100%;
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    font-weight: 300;
  }

  body {
    display: flex;
    flex-direction: column;
    min-height: 100dvh;
  }

  /* ── Header ── */
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 20px;
    height: 52px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
    gap: 12px;
  }

  .logo {
    font-family: var(--mono);
    font-size: 13px;
    color: var(--accent);
    letter-spacing: 0.05em;
    white-space: nowrap;
  }

  .room-badge {
    font-family: var(--mono);
    font-size: 12px;
    color: var(--muted);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 3px 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 180px;
    flex-shrink: 1;
  }

  .status-row {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-shrink: 0;
  }

  .online-badge {
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: var(--mono);
    font-size: 12px;
    color: var(--muted);
  }

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--muted);
    transition: background 0.3s;
  }
  .dot.connected { background: var(--accent); box-shadow: 0 0 6px var(--accent); }
  .dot.error { background: var(--danger); }

  .conn-label {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted);
    transition: color 0.3s;
  }
  .conn-label.connected { color: var(--accent); }
  .conn-label.error { color: var(--danger); }

  /* ── Editor area ── */
  main {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 20px;
    gap: 10px;
    min-height: 0;
  }

  .editor-wrap {
    flex: 1;
    position: relative;
    border: 1px solid var(--border);
    border-radius: 8px;
    overflow: hidden;
    transition: border-color 0.2s;
    display: flex;
    flex-direction: column;
  }
  .editor-wrap:focus-within { border-color: var(--accent); }

  textarea {
    flex: 1;
    width: 100%;
    min-height: 200px;
    resize: none;
    background: var(--surface);
    color: var(--text);
    font-family: var(--mono);
    font-size: 15px;
    line-height: 1.7;
    padding: 18px 20px;
    border: none;
    outline: none;
    letter-spacing: 0.01em;
  }
  textarea::placeholder { color: var(--muted); }

  .char-count {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted);
    padding: 6px 14px;
    background: var(--surface);
    border-top: 1px solid var(--border);
    text-align: right;
    flex-shrink: 0;
  }

  /* ── Footer hint ── */
  footer {
    padding: 10px 20px;
    text-align: center;
    font-size: 12px;
    color: var(--muted);
    border-top: 1px solid var(--border);
    flex-shrink: 0;
    font-family: var(--mono);
  }

  /* ── Sync flash ── */
  @keyframes flash {
    0%   { background: var(--accent-dim); }
    100% { background: var(--surface); }
  }
  .editor-wrap.synced { animation: flash 0.5s ease-out; }

  /* ── Home page ── */
  .home {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 32px;
    padding: 40px 20px;
  }

  .home h1 {
    font-family: var(--mono);
    font-size: clamp(24px, 6vw, 40px);
    color: var(--accent);
    letter-spacing: -0.02em;
  }

  .home p {
    font-size: 14px;
    color: var(--muted);
    text-align: center;
    max-width: 320px;
    line-height: 1.7;
  }

  .room-form {
    display: flex;
    gap: 10px;
    width: 100%;
    max-width: 380px;
  }

  .room-input {
    flex: 1;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    color: var(--text);
    font-family: var(--mono);
    font-size: 14px;
    padding: 10px 14px;
    outline: none;
    transition: border-color 0.2s;
  }
  .room-input:focus { border-color: var(--accent); }
  .room-input::placeholder { color: var(--muted); }

  .go-btn {
    background: var(--accent);
    color: #0a1a12;
    border: none;
    border-radius: 6px;
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 500;
    padding: 10px 20px;
    cursor: pointer;
    transition: opacity 0.15s;
    white-space: nowrap;
  }
  .go-btn:hover { opacity: 0.85; }

  .examples {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
  }

  .ex-chip {
    font-family: var(--mono);
    font-size: 12px;
    color: var(--muted);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 4px 12px;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
    background: none;
  }
  .ex-chip:hover { border-color: var(--accent); color: var(--accent); }

  @media (max-width: 480px) {
    header { padding: 0 14px; }
    .room-badge { max-width: 100px; }
    main { padding: 14px; }
    textarea { font-size: 14px; padding: 14px; }
  }
</style>
</head>
<body>

<header>
  <span class="logo">SYNC<span style="color:var(--muted)">BOARD</span></span>
  <span class="room-badge" id="room-label">—</span>
  <div class="status-row">
    <div class="online-badge">
      <div class="dot" id="dot"></div>
      <span id="online-count">0</span>在线
    </div>
    <span class="conn-label" id="conn-label">离线</span>
  </div>
</header>

<div id="app"></div>

<footer id="footer" style="display:none">
  所有设备实时同步 · 刷新后内容清空 · 分享此 URL 邀请他人
</footer>

<script>
const path = location.pathname;
const roomMatch = path.match(/^\\/room\\/([^\\/]+)$/);
const roomName = roomMatch ? decodeURIComponent(roomMatch[1]) : null;

const app = document.getElementById('app');
const dot = document.getElementById('dot');
const connLabel = document.getElementById('conn-label');
const onlineCount = document.getElementById('online-count');
const roomLabel = document.getElementById('room-label');

if (!roomName) {
  renderHome();
} else {
  renderEditor();
}

function renderHome() {
  document.title = 'SyncBoard';
  app.innerHTML = \`
    <div class="home">
      <h1>SYNCBOARD</h1>
      <p>输入房间名，所有打开同一链接的设备实时共享文字</p>
      <div class="room-form">
        <input class="room-input" id="ri" placeholder="房间名（字母/数字/中文）" maxlength="40" autocomplete="off">
        <button class="go-btn" id="go-btn">进入</button>
      </div>
      <div class="examples">
        <button class="ex-chip">会议室</button>
        <button class="ex-chip">draft</button>
        <button class="ex-chip">team-a</button>
        <button class="ex-chip">黑板</button>
      </div>
    </div>
  \`;

  const ri = document.getElementById('ri');
  const goBtn = document.getElementById('go-btn');

  function go() {
    const v = ri.value.trim();
    if (v) location.href = '/room/' + encodeURIComponent(v);
  }

  goBtn.addEventListener('click', go);
  ri.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });

  document.querySelectorAll('.ex-chip').forEach(c => {
    c.addEventListener('click', () => { ri.value = c.textContent; ri.focus(); });
  });
}

function renderEditor() {
  document.title = '#' + roomName + ' — SyncBoard';
  document.getElementById('tab-title').textContent = '#' + roomName + ' · SyncBoard';
  document.getElementById('room-label').textContent = '#' + roomName;
  document.getElementById('footer').style.display = '';

  app.style.cssText = 'flex:1;display:flex;flex-direction:column;min-height:0;';
  app.innerHTML = \`
    <main>
      <div class="editor-wrap" id="wrap">
        <textarea id="ta" placeholder="在这里输入文字，所有设备实时同步…" spellcheck="false"></textarea>
        <div class="char-count"><span id="chars">0</span> 字</div>
      </div>
    </main>
  \`;

  const ta = document.getElementById('ta');
  const wrap = document.getElementById('wrap');
  const charsEl = document.getElementById('chars');

  let ws, reconnectTimer;
  let isRemoteUpdate = false;

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(\`\${proto}://\${location.host}/ws/\${encodeURIComponent(roomName)}\`);

    ws.onopen = () => {
      dot.className = 'dot connected';
      connLabel.textContent = '已连接';
      connLabel.className = 'conn-label connected';
    };

    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data);

      if (msg.type === 'init') {
        isRemoteUpdate = true;
        ta.value = msg.text;
        charsEl.textContent = msg.text.length;
        isRemoteUpdate = false;
      }

      if (msg.type === 'text') {
        const sel = { start: ta.selectionStart, end: ta.selectionEnd };
        const oldLen = ta.value.length;
        isRemoteUpdate = true;
        ta.value = msg.text;
        isRemoteUpdate = false;
        charsEl.textContent = msg.text.length;
        // restore cursor roughly
        const delta = msg.text.length - oldLen;
        if (document.activeElement !== ta) {
          // flash only when not focused
          wrap.classList.remove('synced');
          void wrap.offsetWidth;
          wrap.classList.add('synced');
        } else {
          ta.setSelectionRange(
            Math.max(0, sel.start + (sel.start >= msg.cursorHint ? delta : 0)),
            Math.max(0, sel.end   + (sel.end   >= msg.cursorHint ? delta : 0))
          );
        }
      }

      if (msg.type === 'online') {
        onlineCount.textContent = msg.count;
      }
    };

    ws.onclose = () => {
      dot.className = 'dot error';
      connLabel.textContent = '已断开';
      connLabel.className = 'conn-label error';
      onlineCount.textContent = '—';
      reconnectTimer = setTimeout(connect, 2500);
    };

    ws.onerror = () => ws.close();
  }

  ta.addEventListener('input', () => {
    if (isRemoteUpdate) return;
    const text = ta.value;
    charsEl.textContent = text.length;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'text', text, cursorHint: ta.selectionStart }));
    }
  });

  connect();
}
</script>
</body>
</html>`;

// ─── HTTP server ──────────────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const { pathname } = parse(req.url);

  // redirect bare /room/name/ → /room/name
  if (/^\/room\/[^/]+\/$/.test(pathname)) {
    res.writeHead(301, { Location: pathname.slice(0, -1) });
    return res.end();
  }

  // serve app for / and /room/*
  if (pathname === '/' || /^\/room\/[^/]+$/.test(pathname)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(HTML);
  }

  res.writeHead(404);
  res.end('Not found');
});

// ─── WebSocket server ─────────────────────────────────────────────────────────
const wss = new WebSocketServer({ server });

  wss.on('connection', (ws, req) => {
    const { pathname } = parse(req.url);
    const m = pathname.match(/^\/ws\/(.+)$/);
    if (!m) return ws.close();

    let roomName;
    try {
      roomName = decodeURIComponent(m[1]);
    } catch {
      return ws.close();
    }
    const room = getRoom(roomName);
  room.clients.add(ws);

  // send current state to newcomer
  ws.send(JSON.stringify({ type: 'init', text: room.text }));

  // broadcast updated online count
  const sendOnline = () => {
    const msg = JSON.stringify({ type: 'online', count: room.clients.size });
    for (const c of room.clients) {
      if (c.readyState === 1) c.send(msg);
    }
  };
  sendOnline();

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'text' && typeof msg.text === 'string') {
      // limit to 100k chars
      room.text = msg.text.slice(0, 100000);
      broadcast(room, { type: 'text', text: room.text, cursorHint: msg.cursorHint ?? 0 }, ws);
    }
  });

  ws.on('close', () => {
    room.clients.delete(ws);
    sendOnline();
    // clean up empty rooms
    if (room.clients.size === 0) rooms.delete(roomName);
  });

  ws.on('error', () => ws.close());
});

server.listen(PORT, () => {
  console.log(`SyncBoard running → http://localhost:${PORT}`);
  console.log(`Create a room  → http://localhost:${PORT}/room/yourroom`);
});
